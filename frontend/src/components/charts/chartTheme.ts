/**
 * Reads the design tokens (CSS variables) at render time and turns them into ECharts defaults,
 * so charts follow the active light / dark theme without any hardcoded colours.
 */

export interface ChartTokens {
  series: string[]
  text: string
  textMuted: string
  grid: string
  axis: string
  surface: string
  neutral: string
  border: string
  sequential: string[]
  divergingNeg: string
  divergingMid: string
  divergingPos: string
  good: string
  warning: string
  serious: string
  critical: string
  accent: string
  fontSans: string
  fontMono: string
  fontWeightBold: number
  /** Chart font sizes in px */
  font: { xs: number; sm: number; md: number; display: number }
  /** Mark geometry (dataviz spec: thin marks, 4px rounded data ends, 2px lines, >= 8px markers) */
  marks: ChartMarks
}

type Radius = [number, number, number, number]
export interface ChartMarks {
  lineWidth: number
  ruleWidth: number
  ringWidth: number
  symbolSize: number
  dotSize: number
  dotSizeDense: number
  barRadius: number
  barRadiusV: Radius
  barRadiusH: Radius
  barRadiusHNeg: Radius
  barWidth: string
  barMaxWidth: number
  bar: { xs: number; sm: number; md: number; lg: number; xl: number; max: number }
  barGap: string
  barGapTight: string
  gaugeWidth: number
  gaugePointerWidth: number
  gaugeAnchor: number
  gaugeAnchorRing: number
  gaugeTick: number
  gaugeLabelDistance: number
  labelWidth: number
  legendSwatch: number
  legendGap: number
  colorbarLength: number
}

function readMarks(n: (name: string) => number, v: (name: string) => string): ChartMarks {
  const r = n('--chart-bar-radius')
  return {
    lineWidth: n('--chart-line-width'),
    ruleWidth: n('--chart-rule-width'),
    ringWidth: n('--chart-ring-width'),
    symbolSize: n('--chart-symbol-size'),
    dotSize: n('--chart-dot-size'),
    dotSizeDense: n('--chart-dot-size-dense'),
    barRadius: r,
    barRadiusV: [r, r, 0, 0],
    barRadiusH: [0, r, r, 0],
    barRadiusHNeg: [r, 0, 0, r],
    barWidth: v('--chart-bar-width'),
    barMaxWidth: n('--chart-bar-max'),
    bar: {
      xs: n('--chart-bar-xs'),
      sm: n('--chart-bar-sm'),
      md: n('--chart-bar-md'),
      lg: n('--chart-bar-lg'),
      xl: n('--chart-bar-xl'),
      max: n('--chart-bar-max'),
    },
    barGap: v('--chart-bar-gap'),
    barGapTight: v('--chart-bar-gap-tight'),
    gaugeWidth: n('--chart-gauge-width'),
    gaugePointerWidth: n('--chart-gauge-pointer-width'),
    gaugeAnchor: n('--chart-gauge-anchor'),
    gaugeAnchorRing: n('--chart-gauge-anchor-ring'),
    gaugeTick: n('--chart-gauge-tick'),
    gaugeLabelDistance: n('--chart-gauge-label-distance'),
    labelWidth: n('--chart-label-width'),
    legendSwatch: n('--chart-legend-swatch'),
    legendGap: n('--chart-legend-gap'),
    colorbarLength: n('--chart-colorbar-length'),
  }
}

export function readChartTokens(): ChartTokens {
  const style = getComputedStyle(document.documentElement)
  const v = (name: string) => style.getPropertyValue(name).trim()
  const n = (name: string) => Number.parseFloat(v(name))
  return {
    series: Array.from({ length: 8 }, (_, i) => v(`--chart-${i + 1}`)),
    text: v('--chart-text'),
    textMuted: v('--chart-text-muted'),
    grid: v('--chart-grid'),
    axis: v('--chart-axis'),
    surface: v('--chart-surface'),
    neutral: v('--chart-neutral'),
    border: v('--border-strong'),
    sequential: Array.from({ length: 7 }, (_, i) => v(`--seq-${i + 1}`)),
    divergingNeg: v('--div-neg'),
    divergingMid: v('--div-mid'),
    divergingPos: v('--div-pos'),
    good: v('--status-good'),
    warning: v('--status-warning'),
    serious: v('--status-serious'),
    critical: v('--status-critical'),
    accent: v('--accent'),
    fontSans: v('--font-sans'),
    fontMono: v('--font-mono'),
    fontWeightBold: n('--chart-font-weight-bold'),
    font: { xs: n('--chart-font-xs'), sm: n('--chart-font-sm'), md: n('--chart-font-md'), display: n('--chart-font-display') },
    marks: readMarks(n, v),
  }
}

/** ECharts theme registered per light / dark mode: typography, recessive axes and grid, tooltip chrome. */
export function buildEchartsTheme(t: ChartTokens) {
  const axisCommon = {
    axisLine: { lineStyle: { color: t.axis } },
    axisTick: { show: false },
    axisLabel: { color: t.textMuted, fontSize: t.font.sm, fontFamily: t.fontSans },
    splitLine: { lineStyle: { color: t.grid, width: t.marks.ruleWidth } },
    nameTextStyle: { color: t.textMuted, fontSize: t.font.sm, fontFamily: t.fontSans },
  }
  return {
    color: t.series,
    backgroundColor: 'transparent',
    textStyle: { fontFamily: t.fontSans, color: t.text },
    animationDuration: 500,
    animationEasing: 'cubicOut',
    grid: { left: 8, right: 16, top: 28, bottom: 8, outerBoundsMode: 'same', outerBoundsContain: 'all' },
    legend: {
      top: 0,
      left: 0,
      icon: 'roundRect',
      itemWidth: t.marks.legendSwatch,
      itemHeight: t.marks.legendSwatch,
      itemGap: t.marks.legendGap,
      textStyle: { color: t.textMuted, fontSize: t.font.md, fontFamily: t.fontSans },
      inactiveColor: t.neutral,
    },
    tooltip: {
      backgroundColor: t.surface,
      borderColor: t.border,
      borderWidth: t.marks.ruleWidth,
      padding: [8, 12],
      textStyle: { color: t.text, fontSize: t.font.md, fontFamily: t.fontSans },
      extraCssText: 'border-radius:var(--radius-sm);box-shadow:var(--shadow-md);',
      axisPointer: { lineStyle: { color: t.axis }, crossStyle: { color: t.axis } },
    },
    categoryAxis: axisCommon,
    valueAxis: { ...axisCommon, axisLine: { show: false } },
    logAxis: { ...axisCommon, axisLine: { show: false } },
  }
}
