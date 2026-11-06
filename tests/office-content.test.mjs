import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import { JSDOM } from 'jsdom';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const dom = new JSDOM();
const previous = new Map();
for (const key of ['DOMParser', 'XMLSerializer']) {
  previous.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
  Object.defineProperty(globalThis, key, {
    configurable: true,
    value: dom.window[key]
  });
}
after(async () => {
  dom.window.close();
  for (const [key, descriptor] of previous) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else delete globalThis[key];
  }
});
const modules = new Map();
async function moduleUrl(url) {
  if (modules.has(url.href)) return modules.get(url.href);
  let { outputText } = ts.transpileModule(await readFile(url, 'utf8'), {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext
    }
  });
  for (const match of outputText.matchAll(/from\s+['"]([^'"]+)['"]/g)) {
    const specifier = match[1];
    const resolved = specifier.startsWith('.')
      ? await moduleUrl(new URL(`${specifier}.ts`, url))
      : import.meta.resolve(specifier);
    outputText = outputText.replace(match[0], `from '${resolved}'`);
  }
  const result = `data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`;
  modules.set(url.href, result);
  return result;
}
const load = async name =>
  import(
    await moduleUrl(
      new URL(`../src/components/OfficePreview/${name}.ts`, import.meta.url)
    )
  );
const { cellText, safeLink } = await load('excel-value');
const { preparePpt } = await load('ppt-file');
const { chartOption } = await load('office-chart');
const { readXml, relationships } = await load('ooxml');
const xml = source =>
  new DOMParser().parseFromString(source, 'application/xml');
const worksheet = () => new ExcelJS.Workbook().addWorksheet('测试');

test('富文本超链接保留完整显示文字和查询参数，独立保留跳转地址', () => {
  const cell = worksheet().getCell('A1');
  cell.value = {
    text: {
      richText: [
        { text: 'https://example.com/docs?' },
        { text: '_fid=ABCDEFG' }
      ]
    },
    hyperlink: 'https://example.com/docs'
  };
  assert.equal(cellText(cell, false), 'https://example.com/docs?_fid=ABCDEFG');
  assert.equal(safeLink(cell.value.hyperlink), 'https://example.com/docs');
  assert.equal(safeLink('javascript:alert(1)'), undefined);
});

test('错误值、布尔值、前导零、多行和超长文本不转换为对象字符串', () => {
  const sheet = worksheet();
  const cases = [
    [{ error: '#DIV/0!' }, '#DIV/0!'],
    [true, 'TRUE'],
    [false, 'FALSE'],
    [{ richText: [{ text: '0000123456' }] }, '0000123456'],
    [
      { richText: [{ text: '第一行\n第二行\n第三行' }] },
      '第一行\n第二行\n第三行'
    ],
    [
      { richText: [{ text: '＜＞＆ α β γ 🚀\n' + '预览长文本'.repeat(200) }] },
      '＜＞＆ α β γ 🚀\n' + '预览长文本'.repeat(200)
    ]
  ];
  for (const [input, expected] of cases) {
    const cell = sheet.getCell('A1');
    cell.value = input;
    assert.equal(cellText(cell, false), expected);
  }
});

test('使用原始日期序列正确处理 1900/1904 日期系统和时分秒', () => {
  const cell = worksheet().getCell('A1');
  cell.value = new Date('1899-12-31T00:00:00Z');
  cell.numFmt = 'yyyy-mm-dd';
  assert.equal(cellText(cell, false, 1), '1900-01-01');
  cell.value = new Date('1904-01-01T00:00:00Z');
  assert.equal(cellText(cell, true, 0), '1904-01-01');
  cell.value = new Date('2026-11-06T23:59:59Z');
  cell.numFmt = 'yyyy-mm-dd hh:mm:ss';
  assert.equal(cellText(cell, false), '2026-11-06 23:59:59');
});

test('公式保留零、FALSE、错误缓存；缺少缓存时显示原公式', () => {
  const cell = worksheet().getCell('A1');
  for (const [result, expected] of [
    [0, '0'],
    [false, 'FALSE'],
    [{ error: '#N/A' }, '#N/A']
  ]) {
    cell.value = { formula: 'A2', result };
    assert.equal(cellText(cell, false), expected);
  }
  cell.value = { formula: 'SUM(A2:A3)' };
  assert.equal(cellText(cell, false), '=SUM(A2:A3)');
  cell.value = 0.125;
  cell.numFmt = '0.0%';
  assert.equal(cellText(cell, false), '12.5%');
});

test('无数据缓存的图表从单元格引用读取标题、分类和数值', () => {
  const lookup = new Map([
    ["'测试 表'!$B$1", ['销量']],
    ["'测试 表'!$A$2:$A$4", ['华东', '华南', '华北']],
    ["'测试 表'!$B$2:$B$4", [120, 210, 0]]
  ]);
  for (const type of ['barChart', 'lineChart', 'areaChart', 'pieChart']) {
    const option = chartOption(
      xml(
        `<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart><c:plotArea><c:${type}><c:ser><c:tx><c:strRef><c:f>'测试 表'!$B$1</c:f></c:strRef></c:tx><c:cat><c:strRef><c:f>'测试 表'!$A$2:$A$4</c:f></c:strRef></c:cat><c:val><c:numRef><c:f>'测试 表'!$B$2:$B$4</c:f></c:numRef></c:val></c:ser></c:${type}></c:plotArea></c:chart></c:chartSpace>`
      ),
      formula => lookup.get(formula) || []
    );
    assert.equal(option.series[0].name, '销量');
    if (type === 'pieChart')
      assert.deepEqual(option.series[0].data, [
        { name: '华东', value: 120 },
        { name: '华南', value: 210 },
        { name: '华北', value: 0 }
      ]);
    else {
      assert.deepEqual(option.series[0].data, [120, 210, 0]);
      assert.deepEqual(option.xAxis.data, ['华东', '华南', '华北']);
    }
    if (type === 'areaChart') assert.deepEqual(option.series[0].areaStyle, {});
  }
});

test('图表没有可解析的引用时按 idx 读取缓存，保留数据空位', () => {
  const option = chartOption(
    xml(
      '<chartSpace><chart><plotArea><lineChart><ser><val><numRef><f>unknown</f><numCache><pt idx="2"><v>8</v></pt><pt idx="0"><v>5</v></pt></numCache></numRef></val></ser></lineChart></plotArea></chart></chartSpace>'
    ),
    () => []
  );
  assert.deepEqual(option.series[0].data, [5, null, 8]);
});

test('PPT 非固定资源目录规范化，关联关系、内容类型和原文件均保留', async () => {
  const zip = new JSZip();
  zip.file('ppt/slides/media/image1.png', 'image bytes');
  zip.file('ppt/slides/charts/chart1.xml', '<chartSpace/>');
  zip.file(
    'ppt/slides/_rels/slide1.xml.rels',
    '<Relationships><Relationship Id="image" Type="urn:test/image" Target="media/image1.png"/><Relationship Id="chart" Type="urn:test/chart" Target="charts/chart1.xml"/><Relationship Id="link" Type="urn:test/hyperlink" Target="https://example.com/?token=1" TargetMode="External"/></Relationships>'
  );
  zip.file(
    'ppt/slides/charts/_rels/chart1.xml.rels',
    '<Relationships><Relationship Id="image" Type="urn:test/image" Target="../media/image1.png"/></Relationships>'
  );
  zip.file(
    '[Content_Types].xml',
    '<Types><Override PartName="/ppt/slides/charts/chart1.xml" ContentType="chart"/></Types>'
  );
  const original = await zip.generateAsync({ type: 'arraybuffer' });
  const prepared = await preparePpt(original);
  const result = await JSZip.loadAsync(prepared);
  assert.equal(
    await result.file('ppt/media/image1.png').async('string'),
    'image bytes'
  );
  assert.equal(
    await result.file('ppt/charts/chart1.xml').async('string'),
    '<chartSpace/>'
  );
  const rels = await relationships(result, 'ppt/slides/slide1.xml');
  assert.equal(rels.get('image').path, 'ppt/media/image1.png');
  assert.equal(rels.get('chart').path, 'ppt/charts/chart1.xml');
  const chartRels = await relationships(result, 'ppt/charts/chart1.xml');
  assert.equal(chartRels.get('image').path, 'ppt/media/image1.png');
  assert.match(
    await result.file('ppt/slides/_rels/slide1.xml.rels').async('string'),
    /https:\/\/example.com\/\?token=1/
  );
  assert.equal(
    (await readXml(result, '[Content_Types].xml'))
      .getElementsByTagName('Override')[0]
      .getAttribute('PartName'),
    '/ppt/charts/chart1.xml'
  );
  assert.ok(
    (await JSZip.loadAsync(original)).file('ppt/slides/media/image1.png')
  );
  assert.equal(await preparePpt(prepared), prepared);
});
