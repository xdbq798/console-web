import type { EChartsOption, SeriesOption } from 'echarts';
import { child, children, descendants, text } from './ooxml';

type ChartValue = string | number | boolean | null;
export type ChartResolver = (formula: string) => ChartValue[];

function values(
  node: Element | undefined,
  resolve: ChartResolver
): ChartValue[] {
  if (!node) return [];
  const formula = text(node, 'f');
  if (formula) {
    const result = resolve(formula);
    if (result.length) return result;
  }
  const points = descendants(node, 'pt');
  const result: ChartValue[] = [];
  for (const point of points) {
    const value = text(point, 'v');
    result[Number(point.getAttribute('idx'))] = value;
  }
  return Array.from(result, value => value ?? null);
}

export function chartOption(
  xml: Document,
  resolve: ChartResolver
): EChartsOption | undefined {
  const chart = descendants(xml, 'chart')[0];
  const plot = chart && child(chart, 'plotArea');
  if (!plot) return undefined;
  const plots = Array.from(plot.children).filter(node =>
    node.localName.endsWith('Chart')
  );
  if (!plots.length) return undefined;
  let categories: ChartValue[] = [];
  const series: SeriesOption[] = [];
  let horizontal = false;
  let circular = false;
  let scatter = false;
  for (const group of plots) {
    const kind = group.localName;
    const type =
      kind === 'barChart' || kind === 'bar3DChart'
        ? 'bar'
        : ['pieChart', 'pie3DChart', 'doughnutChart'].includes(kind)
          ? 'pie'
          : kind === 'scatterChart'
            ? 'scatter'
            : ['lineChart', 'line3DChart', 'areaChart', 'area3DChart'].includes(
                  kind
                )
              ? 'line'
              : undefined;
    if (!type) continue;
    circular ||= type === 'pie';
    scatter ||= type === 'scatter';
    horizontal ||= child(group, 'barDir')?.getAttribute('val') === 'bar';
    const grouping = child(group, 'grouping')?.getAttribute('val');
    const stacked = grouping === 'stacked' || grouping === 'percentStacked';
    for (const item of children(group, 'ser')) {
      const tx = child(item, 'tx');
      const name =
        values(tx, resolve).join('') ||
        text(tx, 'v') ||
        `Series ${series.length + 1}`;
      const cats = values(child(item, 'cat'), resolve);
      if (cats.length > categories.length) categories = cats;
      const numbers = values(
        child(item, 'val') || child(item, 'yVal'),
        resolve
      ).map(value => (value === null || value === '' ? null : Number(value)));
      const color = text(child(item, 'spPr'), 'srgbClr');
      const common = {
        name,
        type,
        itemStyle: color ? { color: `#${color}` } : undefined
      };
      if (type === 'pie') {
        series.push({
          ...common,
          type,
          radius: kind === 'doughnutChart' ? ['40%', '65%'] : '65%',
          center: ['50%', '57%'],
          label: { formatter: '{b}: {d}%' },
          data: numbers.map((value, index) => ({
            name: String(cats[index] ?? index + 1),
            value: value ?? 0
          }))
        });
      } else if (type === 'scatter') {
        const x = values(child(item, 'xVal'), resolve);
        series.push({
          ...common,
          type,
          data: numbers.map((value, index) => [Number(x[index]), value])
        });
      } else {
        series.push({
          ...common,
          type,
          data: numbers,
          stack: stacked ? kind : undefined,
          ...(type === 'line'
            ? {
                areaStyle: kind.startsWith('area') ? {} : undefined,
                smooth: child(item, 'smooth')?.getAttribute('val') === '1',
                symbolSize: 5
              }
            : {})
        });
      }
    }
  }
  if (!series.length) return undefined;
  const title = child(chart, 'title');
  const titleText = title
    ? descendants(title, 't')
        .map(node => node.textContent)
        .join('') || values(title, resolve).join('')
    : '';
  const option: EChartsOption = {
    animation: false,
    color: ['#4472c4', '#ed7d31', '#a5a5a5', '#ffc000', '#5b9bd5', '#70ad47'],
    title: {
      text: titleText,
      left: 'center',
      top: 8,
      textStyle: { fontSize: 14 }
    },
    legend: { top: titleText ? 34 : 8, type: 'scroll' },
    tooltip: {
      trigger: circular || scatter ? 'item' : 'axis',
      renderMode: 'richText'
    },
    series
  };
  if (!circular) {
    const category = {
      type: 'category' as const,
      data: categories.map(value => String(value ?? '')),
      axisLabel: { hideOverlap: true }
    };
    const numeric = { type: 'value' as const };
    option.grid = {
      left: 55,
      right: 24,
      top: titleText ? 72 : 48,
      bottom: 40,
      containLabel: true
    };
    option.xAxis = horizontal || scatter ? numeric : category;
    option.yAxis = horizontal ? category : numeric;
  }
  return option;
}
