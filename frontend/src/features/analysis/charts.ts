import type { ChartTokens } from '@/components/charts/chartTheme'
import { pct, sequentialSteps, tooltipRow, tooltipTitle } from '@/components/charts/helpers'
import { featureName } from '@/lib/format'
import type { Analysis, Matrix } from '@/types/results'

/** Overlaid density histograms (repaid vs default) for one numeric feature. */
export function distributionOption(t: ChartTokens, a: Analysis, feature: string) {
  const d = a.distributions[feature]
  const centers = d.edges.slice(0, -1).map((e, i) => (e + d.edges[i + 1]) / 2)
  const label = (v: number) => (d.log10 ? `$${Math.round(10 ** v).toLocaleString()}` : v.toFixed(v < 1 ? 2 : 0))
  const series = [
    { name: 'Repaid', data: d.repaid, color: t.series[0] },
    { name: 'Default', data: d.default, color: t.series[1] },
  ]
  return {
    legend: { data: series.map((s) => s.name) },
    grid: { left: 8, right: 16, top: 40, bottom: 8, outerBoundsMode: 'same', outerBoundsContain: 'all' },
    tooltip: {
      trigger: 'axis',
      formatter: (ps: { seriesName: string; value: [number, number]; color: string }[]) =>
        tooltipTitle(`${featureName(feature)} ≈ ${label(ps[0].value[0])}`) +
        ps.map((p) => tooltipRow(p.color, p.seriesName, p.value[1].toFixed(4))).join(''),
    },
    xAxis: { type: 'value', min: d.edges[0], max: d.edges[d.edges.length - 1], axisLabel: { formatter: label } },
    yAxis: { type: 'value', name: 'Density', nameLocation: 'middle', nameGap: 52, axisLabel: { formatter: (v: number) => v.toPrecision(2) } },
    series: series.map((s) => ({
      name: s.name,
      type: 'line',
      step: 'middle',
      showSymbol: false,
      lineStyle: { width: t.marks.lineWidth, color: s.color },
      itemStyle: { color: s.color },
      areaStyle: { color: s.color, opacity: 0.12 },
      data: centers.map((c, i) => [c, s.data[i]]),
    })),
  }
}

/** Default rate per bin / category, with the overall rate as a reference line. */
export function rateBarsOption(t: ChartTokens, labels: string[], rates: number[], counts: number[], overall: number, highlight?: (label: string) => boolean) {
  return {
    grid: { left: 8, right: 16, top: 24, bottom: 8, outerBoundsMode: 'same', outerBoundsContain: 'all' },
    tooltip: {
      trigger: 'item',
      formatter: (p: { dataIndex: number }) =>
        tooltipTitle(labels[p.dataIndex]) +
        tooltipRow(t.series[0], 'Default rate', pct(rates[p.dataIndex], 1)) +
        tooltipRow(t.neutral, 'Applicants', counts[p.dataIndex].toLocaleString()),
    },
    xAxis: { type: 'category', data: labels, axisLabel: { interval: 0, rotate: labels.some((l) => l.length > 8) ? 35 : 0, fontSize: t.font.xs } },
    yAxis: { type: 'value', min: 0, max: 1, axisLabel: { formatter: (v: number) => pct(v) } },
    series: [
      {
        type: 'bar',
        barMaxWidth: t.marks.barMaxWidth,
        data: rates.map((r, i) => ({
          value: r,
          itemStyle: { color: highlight?.(labels[i]) ? t.neutral : t.series[0], borderRadius: t.marks.barRadiusV },
        })),
        markLine: {
          silent: true,
          symbol: 'none',
          lineStyle: { color: t.text, type: 'dashed', width: t.marks.ruleWidth, opacity: 0.6 },
          label: { formatter: `overall ${pct(overall, 1)}`, color: t.textMuted, fontSize: t.font.xs, position: 'insideEndTop' },
          data: [{ yAxis: overall }],
        },
      },
    ],
  }
}

/** Heatmap with a sequential (0 → 1) or diverging (−1 → 1) colour scale and values in each cell. */
export function heatmapOption(
  t: ChartTokens,
  rows: string[],
  cols: string[],
  values: Matrix,
  opts: { diverging?: boolean; format?: (v: number) => string; counts?: Matrix; xName?: string } = {},
) {
  const format = opts.format ?? ((v: number) => pct(v, 0))
  const data = rows.flatMap((_, i) => cols.map((_, j) => [j, i, values[i][j] ?? '-']))
  return {
    grid: { left: 8, right: 8, top: 8, bottom: 56, outerBoundsMode: 'same', outerBoundsContain: 'all' },
    tooltip: {
      formatter: (p: { value: [number, number, number | string] }) => {
        const [j, i, v] = p.value
        const n = opts.counts?.[i]?.[j]
        return (
          tooltipTitle(`${rows[i]} × ${cols[j]}`) +
          tooltipRow(t.series[0], 'Value', typeof v === 'number' ? format(v) : 'no data') +
          (n != null ? tooltipRow(t.neutral, 'Applicants', n.toLocaleString()) : '')
        )
      },
    },
    xAxis: { type: 'category', data: cols, name: opts.xName, nameLocation: 'middle', nameGap: 28, splitArea: { show: false }, axisLabel: { fontSize: t.font.xs, interval: 0 } },
    yAxis: { type: 'category', data: rows, axisLabel: { fontSize: t.font.xs } },
    visualMap: {
      min: opts.diverging ? -1 : 0,
      max: 1,
      calculable: false,
      orient: 'horizontal',
      left: 'center',
      bottom: 0,
      itemWidth: t.marks.legendSwatch,
      itemHeight: t.marks.colorbarLength,
      textStyle: { color: t.textMuted, fontSize: t.font.xs },
      inRange: { color: opts.diverging ? [t.divergingNeg, t.divergingMid, t.divergingPos] : t.sequential },
      formatter: (v: number) => (opts.diverging ? v.toFixed(1) : pct(v)),
    },
    series: [
      {
        type: 'heatmap',
        data,
        itemStyle: { borderColor: t.surface, borderWidth: t.marks.ringWidth, borderRadius: t.marks.barRadius },
        label: {
          show: true,
          fontSize: t.font.xs,
          color: t.text,
          formatter: (p: { value: [number, number, number | string] }) => (typeof p.value[2] === 'number' ? format(p.value[2]) : ''),
        },
        emphasis: { itemStyle: { borderColor: t.text, borderWidth: t.marks.ruleWidth } },
      },
    ],
  }
}

/** Horizontal bars, sorted, coloured by an ordinal ramp or a single series hue. */
export function hBarsOption(t: ChartTokens, labels: string[], values: number[], fmt: (v: number) => string, colors?: string[]) {
  return {
    grid: { left: 8, right: 56, top: 8, bottom: 8, outerBoundsMode: 'same', outerBoundsContain: 'all' },
    tooltip: { trigger: 'item', formatter: (p: { name: string; value: number }) => `<b>${p.name}</b><br/>${fmt(p.value)}` },
    xAxis: { type: 'value', axisLabel: { formatter: fmt } },
    yAxis: { type: 'category', data: labels, axisLabel: { fontSize: t.font.sm } },
    series: [
      {
        type: 'bar',
        barMaxWidth: t.marks.bar.md,
        data: values.map((v, i) => ({ value: v, itemStyle: { color: colors?.[i] ?? t.series[0], borderRadius: t.marks.barRadiusH } })),
        label: { show: true, position: 'right', color: t.textMuted, fontSize: t.font.xs, formatter: (p: { value: number }) => fmt(p.value) },
      },
    ],
  }
}

export { sequentialSteps }
