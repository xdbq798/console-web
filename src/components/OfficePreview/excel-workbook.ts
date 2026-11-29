import ExcelJS, {
  type Cell,
  type CellValue,
  type Font,
  type Workbook,
  type Worksheet
} from 'exceljs';
import JSZip from 'jszip';
import echarts from '@/utils/echarts';
import {
  cellText,
  cellScalar,
  columnName,
  parseRange,
  safeLink
} from './excel-value';
import { chartOption, type ChartResolver } from './office-chart';
import {
  child,
  descendants,
  readXml,
  relationshipId,
  relationships,
  text
} from './ooxml';
import './excel-workbook.css';

interface Drawing {
  xml?: Document;
  image?: string;
  row: number;
  column: number;
  rowOffset: number;
  columnOffset: number;
  width: number;
  height: number;
  endRow?: number;
  endColumn?: number;
}
interface SheetParts {
  numbers: Map<string, number>;
  drawings: Drawing[];
}
export interface ExcelLabels {
  cellValue: string;
  selectCell: string;
  unsupportedChart: string;
}

async function sheetParts(zip: JSZip, path: string): Promise<SheetParts> {
  const numbers = new Map<string, number>();
  const drawings: Drawing[] = [];
  const xml = await readXml(zip, path);
  if (!xml) return { numbers, drawings };
  for (const cell of descendants(xml, 'c')) {
    const value = text(cell, 'v');
    if (
      (!cell.hasAttribute('t') || cell.getAttribute('t') === 'n') &&
      value !== ''
    )
      numbers.set(cell.getAttribute('r') || '', Number(value));
  }
  const sheetRels = await relationships(zip, path);
  for (const drawing of descendants(xml, 'drawing')) {
    const part = sheetRels.get(relationshipId(drawing));
    if (!part) continue;
    const drawingXml = await readXml(zip, part.path);
    if (!drawingXml) continue;
    const drawingRels = await relationships(zip, part.path);
    for (const anchor of Array.from(drawingXml.documentElement.children)) {
      const from = child(anchor, 'from');
      const to = child(anchor, 'to');
      const ext = child(anchor, 'ext');
      const position = child(anchor, 'pos');
      const item: Drawing = {
        row: Number(text(from, 'row')),
        column: Number(text(from, 'col')),
        rowOffset:
          Number(text(from, 'rowOff') || position?.getAttribute('y')) / 9525 ||
          0,
        columnOffset:
          Number(text(from, 'colOff') || position?.getAttribute('x')) / 9525 ||
          0,
        width: Number(ext?.getAttribute('cx')) / 9525 || 600,
        height: Number(ext?.getAttribute('cy')) / 9525 || 320,
        endRow: to ? Number(text(to, 'row')) : undefined,
        endColumn: to ? Number(text(to, 'col')) : undefined
      };
      const chart = descendants(anchor, 'chart')[0];
      if (chart) {
        const chartPart = drawingRels.get(relationshipId(chart));
        if (chartPart) item.xml = await readXml(zip, chartPart.path);
      }
      const image = descendants(anchor, 'blip')[0];
      if (image) {
        const id =
          image.getAttributeNS(
            'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
            'embed'
          ) || '';
        const imagePart = drawingRels.get(id);
        const entry = imagePart && zip.file(imagePart.path);
        if (entry) {
          const extension = entry.name.split('.').pop()?.toLowerCase();
          const mime =
            extension === 'svg'
              ? 'image/svg+xml'
              : extension === 'jpg'
                ? 'image/jpeg'
                : `image/${extension}`;
          item.image = `data:${mime};base64,${await entry.async('base64')}`;
        }
      }
      if (item.xml || item.image) drawings.push(item);
    }
  }
  return { numbers, drawings };
}

function resolver(workbook: Workbook): ChartResolver {
  return formula => {
    const match = /^(?:'((?:[^']|'')+)'|([^!]+))!(.+)$/.exec(formula);
    if (!match) return [];
    const sheet = workbook.getWorksheet(
      (match[1] || match[2]).replace(/''/g, "'")
    );
    const range = parseRange(match[3]);
    if (!sheet || !range) return [];
    const result: ReturnType<ChartResolver> = [];
    for (let row = range.top; row <= range.bottom; row++)
      for (let col = range.left; col <= range.right; col++) {
        const value = cellScalar(sheet.getCell(row, col));
        result.push(value instanceof Date ? value.toISOString() : value);
      }
    return result;
  };
}

function color(value: Partial<ExcelJS.Color> | undefined, theme: string[]) {
  if (value?.argb) return `#${value.argb.slice(-6)}`;
  if (value?.theme !== undefined) return theme[value.theme];
  return undefined;
}

function fontStyle(
  node: HTMLElement,
  font: Partial<Font> | undefined,
  theme: string[]
) {
  if (!font) return;
  if (font.name)
    node.style.fontFamily = `${JSON.stringify(font.name)}, sans-serif`;
  if (font.size) node.style.fontSize = `${font.size}pt`;
  if (font.bold) node.style.fontWeight = 'bold';
  if (font.italic) node.style.fontStyle = 'italic';
  const decorations = [
    font.underline && font.underline !== 'none' ? 'underline' : '',
    font.strike ? 'line-through' : ''
  ].filter(Boolean);
  if (decorations.length) node.style.textDecoration = decorations.join(' ');
  const foreground = color(font.color, theme);
  if (foreground) node.style.color = foreground;
}

function richText(value: CellValue): ExcelJS.RichText[] | undefined {
  if (!value || typeof value !== 'object') return undefined;
  if ('richText' in value) return value.richText;
  if ('hyperlink' in value) return richText(value.text);
  return undefined;
}

function paintCell(
  node: HTMLTableCellElement,
  cell: Cell,
  displayed: string,
  theme: string[]
) {
  fontStyle(node, cell.font, theme);
  const alignment = cell.alignment;
  if (
    alignment?.horizontal &&
    ['left', 'center', 'right', 'justify'].includes(alignment.horizontal)
  )
    node.style.textAlign = alignment.horizontal;
  else if (typeof cellScalar(cell) === 'number') node.style.textAlign = 'right';
  if (alignment?.vertical)
    node.style.verticalAlign =
      alignment.vertical === 'middle'
        ? 'middle'
        : alignment.vertical === 'bottom'
          ? 'bottom'
          : 'top';
  if (alignment?.indent)
    node.style.paddingLeft = `${alignment.indent * 12 + 6}px`;
  if (cell.fill?.type === 'pattern' && cell.fill.pattern !== 'none') {
    const background = color(cell.fill.fgColor, theme);
    if (background) node.style.backgroundColor = background;
  }
  for (const side of ['top', 'bottom', 'left', 'right'] as const) {
    const border = cell.border?.[side];
    if (!border?.style) continue;
    const style = border.style.includes('dash')
      ? 'dashed'
      : border.style === 'dotted'
        ? 'dotted'
        : border.style === 'double'
          ? 'double'
          : 'solid';
    const width =
      border.style === 'double' || border.style === 'thick'
        ? 3
        : border.style.startsWith('medium')
          ? 2
          : 1;
    node.style.setProperty(
      `border-${side}`,
      `${width}px ${style} ${color(border.color, theme) || '#64748b'}`
    );
  }
  const content = document.createElement('div');
  content.className = 'excel-cell-content';
  const value = cell.value;
  const href =
    value && typeof value === 'object' && 'hyperlink' in value
      ? safeLink(value.hyperlink)
      : undefined;
  const target = href
    ? document.createElement('a')
    : document.createElement('span');
  if (target instanceof HTMLAnchorElement) {
    target.href = href!;
    target.target = '_blank';
    target.rel = 'noopener noreferrer';
  }
  const runs = richText(value);
  if (runs) {
    for (const run of runs) {
      const span = document.createElement('span');
      span.textContent = run.text;
      fontStyle(span, run.font, theme);
      target.append(span);
    }
  } else target.textContent = displayed;
  content.append(target);
  node.append(content);
  const note =
    typeof cell.note === 'string'
      ? cell.note
      : cell.note?.texts?.map(run => run.text).join('');
  node.title = [displayed, cell.formula ? `=${cell.formula}` : '', note]
    .filter(Boolean)
    .join('\n');
  if (note) node.classList.add('excel-cell-comment');
}

export async function renderWorkbook(
  data: ArrayBuffer,
  container: HTMLElement,
  labels: ExcelLabels
) {
  const workbook = new ExcelJS.Workbook();
  const zip = await JSZip.loadAsync(data);
  await workbook.xlsx.load(data);
  if (!workbook.worksheets.length) throw new Error('Empty workbook');
  const workbookXml = await readXml(zip, 'xl/workbook.xml');
  const workbookRels = await relationships(zip, 'xl/workbook.xml');
  const parts = new Map<string, SheetParts>();
  for (const sheet of workbookXml ? descendants(workbookXml, 'sheet') : []) {
    const part = workbookRels.get(relationshipId(sheet));
    if (part)
      parts.set(
        sheet.getAttribute('name') || '',
        await sheetParts(zip, part.path)
      );
  }
  const themeXml = await readXml(zip, 'xl/theme/theme1.xml');
  const scheme = themeXml && descendants(themeXml, 'clrScheme')[0];
  const theme = scheme
    ? Array.from(scheme.children).map(node => {
        const c = node.firstElementChild;
        return `#${c?.getAttribute('lastClr') || c?.getAttribute('val') || '000000'}`;
      })
    : [];
  // Excel 的主题索引顺序为 lt1, dk1, lt2, dk2。
  if (theme.length >= 4)
    [theme[0], theme[1], theme[2], theme[3]] = [
      theme[1],
      theme[0],
      theme[3],
      theme[2]
    ];
  const resolve = resolver(workbook);
  container.classList.add('excel-workbook');
  const detail = document.createElement('div');
  detail.className = 'excel-detail';
  const address = document.createElement('output');
  address.textContent = labels.selectCell;
  const value = document.createElement('textarea');
  value.readOnly = true;
  value.rows = 2;
  value.setAttribute('aria-label', labels.cellValue);
  detail.append(address, value);
  const viewport = document.createElement('div');
  viewport.className = 'excel-sheet-scroll';
  const tabs = document.createElement('div');
  tabs.className = 'excel-sheet-tabs';
  tabs.setAttribute('role', 'tablist');
  container.replaceChildren(detail, viewport, tabs);
  const charts: echarts.ECharts[] = [];
  let observer: ResizeObserver | undefined;
  let selected: HTMLElement | undefined;
  let generation = 0;

  async function showSheet(sheet: Worksheet) {
    const current = ++generation;
    observer?.disconnect();
    charts.splice(0).forEach(chart => chart.dispose());
    selected = undefined;
    address.textContent = labels.selectCell;
    value.value = '';
    for (const button of tabs.querySelectorAll('button'))
      button.setAttribute(
        'aria-selected',
        String(button.textContent === sheet.name)
      );
    const info = parts.get(sheet.name) || { numbers: new Map(), drawings: [] };
    const surface = document.createElement('div');
    surface.className = 'excel-sheet-surface';
    surface.dataset.sheet = sheet.name;
    const table = document.createElement('table');
    table.className = 'excel-sheet-table';
    table.setAttribute('aria-label', sheet.name);
    const rowCount = Math.max(
      1,
      sheet.rowCount,
      ...info.drawings.map(item =>
        Math.max(item.endRow || 0, item.row + Math.ceil(item.height / 24) + 2)
      )
    );
    const columnCount = Math.max(
      1,
      sheet.columnCount,
      ...info.drawings.map(item =>
        Math.max(item.endColumn || 0, item.column + 1)
      )
    );
    const widths = Array.from({ length: columnCount }, (_, index) =>
      sheet.getColumn(index + 1).hidden
        ? 0
        : Math.max(32, (sheet.getColumn(index + 1).width || 12) * 7 + 5)
    );
    const lefts = [44];
    widths.forEach(width => lefts.push(lefts[lefts.length - 1] + width));
    table.style.width = `${lefts.at(-1)}px`;
    const group = document.createElement('colgroup');
    for (const width of [44, ...widths]) {
      const col = document.createElement('col');
      col.style.width = `${width}px`;
      group.append(col);
    }
    table.append(group);
    const head = table.createTHead().insertRow();
    for (let col = 0; col <= columnCount; col++) {
      const th = document.createElement('th');
      th.textContent = col ? columnName(col) : '';
      head.append(th);
    }
    const merges = sheet.model.merges
      .map(parseRange)
      .filter(item => item !== undefined);
    const body = table.createTBody();
    for (let row = 1; row <= rowCount; row++) {
      const tr = body.insertRow();
      tr.dataset.row = String(row);
      const model = sheet.getRow(row);
      if (model.hidden) tr.style.display = 'none';
      tr.style.height = `${Math.max(24, ((model.height || 18) * 4) / 3)}px`;
      const heading = document.createElement('th');
      heading.textContent = String(row);
      tr.append(heading);
      for (let col = 1; col <= columnCount; col++) {
        const merge = merges.find(
          item =>
            row >= item.top &&
            row <= item.bottom &&
            col >= item.left &&
            col <= item.right
        );
        if (merge && (row !== merge.top || col !== merge.left)) continue;
        const td = tr.insertCell();
        if (widths[col - 1] === 0) td.style.display = 'none';
        if (merge) {
          td.colSpan = merge.right - merge.left + 1;
          td.rowSpan = merge.bottom - merge.top + 1;
        }
        const cell = sheet.getCell(row, col);
        const displayed = cellText(
          cell,
          workbook.properties.date1904,
          info.numbers.get(cell.address)
        );
        td.dataset.address = cell.address;
        td.tabIndex = 0;
        paintCell(td, cell, displayed, theme);
        const select = () => {
          selected?.classList.remove('excel-cell-selected');
          selected = td;
          td.classList.add('excel-cell-selected');
          address.textContent = cell.address;
          value.value = [displayed, cell.formula ? `=${cell.formula}` : '']
            .filter(Boolean)
            .join('\n');
        };
        td.addEventListener('click', select);
        td.addEventListener('focus', select);
      }
      if (row % 200 === 0) {
        await new Promise<void>(resolve => setTimeout(resolve, 0));
        if (current !== generation) return;
      }
    }
    surface.append(table);
    viewport.replaceChildren(surface);
    viewport.scrollTo(0, 0);
    const rows = Array.from(body.rows);
    const drawings = info.drawings.map(item => {
      const node = document.createElement(item.image ? 'img' : 'div');
      node.className = 'excel-drawing';
      if (node instanceof HTMLImageElement) {
        node.src = item.image!;
        node.alt = sheet.name;
      }
      surface.append(node);
      if (item.xml) {
        const option = chartOption(item.xml, resolve);
        if (option) {
          node.classList.add('excel-chart');
          node.style.width = `${item.width}px`;
          node.style.height = `${item.height}px`;
          const chart = echarts.init(node, undefined, { renderer: 'svg' });
          chart.setOption(option);
          charts.push(chart);
        } else node.textContent = labels.unsupportedChart;
      }
      return { item, node };
    });
    const place = () => {
      let width = lefts.at(-1)!;
      let height = table.offsetHeight;
      for (const { item, node } of drawings) {
        const left = (lefts[item.column] || 44) + item.columnOffset;
        const top =
          (rows[item.row]?.offsetTop || head.offsetHeight) + item.rowOffset;
        const w =
          item.endColumn !== undefined
            ? Math.max(80, (lefts[item.endColumn] || width) - left)
            : item.width;
        const h =
          item.endRow !== undefined
            ? Math.max(
                80,
                (rows[item.endRow]?.offsetTop || table.offsetHeight) - top
              )
            : item.height;
        Object.assign(node.style, {
          left: `${left}px`,
          top: `${top}px`,
          width: `${w}px`,
          height: `${h}px`
        });
        width = Math.max(width, left + w);
        height = Math.max(height, top + h);
      }
      surface.style.width = `${width}px`;
      surface.style.minHeight = `${height}px`;
      charts.forEach(chart => chart.resize());
    };
    place();
    observer = new ResizeObserver(place);
    observer.observe(table);
    for (const button of tabs.querySelectorAll('button'))
      button.disabled = false;
  }
  for (const sheet of workbook.worksheets) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = sheet.name;
    button.setAttribute('role', 'tab');
    button.onclick = () => {
      void showSheet(sheet);
    };
    tabs.append(button);
  }
  await showSheet(workbook.worksheets[0]);
  return () => {
    generation++;
    observer?.disconnect();
    charts.forEach(chart => chart.dispose());
    container.replaceChildren();
  };
}
