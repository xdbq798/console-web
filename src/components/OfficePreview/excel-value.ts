import type { Cell, CellValue } from 'exceljs';
import SSF from 'ssf';

export function scalarValue(
  value: CellValue
): string | number | boolean | Date | null {
  if (value == null) return null;
  if (typeof value !== 'object' || value instanceof Date) return value;
  if ('richText' in value) return value.richText.map(run => run.text).join('');
  // ExcelJS 将带富文本的超链接 text 读为嵌套 richText 对象。
  if ('hyperlink' in value) return scalarValue(value.text);
  if ('error' in value) return value.error;
  if ('result' in value) return scalarValue(value.result);
  return null;
}

export function cellScalar(cell: Cell) {
  // cell.value 的公式对象会省略 0、FALSE、空字符串；result getter 保留原值。
  return scalarValue(cell.formula ? cell.result : cell.value);
}

export function cellText(cell: Cell, date1904: boolean, rawNumber?: number) {
  let value = cellScalar(cell);
  if (value === null) return cell.formula ? `=${cell.formula}` : '';
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';
  if (value instanceof Date) {
    // ExcelJS 的日期转换在 1900 年闰日之前有偏差，以文件中的序列值为准。
    value =
      rawNumber ?? value.getTime() / 86400000 + 25569 - (date1904 ? 1462 : 0);
  }
  if (typeof value === 'number') {
    try {
      return SSF.format(cell.numFmt || 'General', value, { date1904 });
    } catch {
      return String(value);
    }
  }
  return String(value);
}

export function safeLink(value: string) {
  try {
    const url = new URL(value);
    return ['http:', 'https:', 'mailto:'].includes(url.protocol)
      ? url.href
      : undefined;
  } catch {
    return undefined;
  }
}

export function columnName(column: number) {
  let name = '';
  while (column > 0) {
    name = String.fromCharCode(65 + ((column - 1) % 26)) + name;
    column = Math.floor((column - 1) / 26);
  }
  return name;
}

export function parseRange(value: string) {
  const match = /^\$?([A-Z]+)\$?(\d+)(?::\$?([A-Z]+)\$?(\d+))?$/i.exec(value);
  if (!match) return undefined;
  const col = (name: string) =>
    Array.from(name.toUpperCase()).reduce(
      (result, letter) => result * 26 + letter.charCodeAt(0) - 64,
      0
    );
  return {
    left: col(match[1]),
    top: Number(match[2]),
    right: col(match[3] || match[1]),
    bottom: Number(match[4] || match[2])
  };
}
