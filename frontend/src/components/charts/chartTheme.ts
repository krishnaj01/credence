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
}

export function readChartTokens(): ChartTokens {
  const style = getComputedStyle(document.documentElement)
  const v = (name: string) => style.getPropertyValue(name).trim()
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
  }
}

/** ECharts theme registered per light / dark mode: typography, recessive axes and grid, tooltip chrome. */
export function buildEchartsTheme(t: ChartTokens) {
  const axisCommon = {
    axisLine: { lineStyle: { color: t.axis } },
    axisTick: { show: false },
    axisLabel: { color: t.textMuted, fontSize: 11, fontFamily: t.fontSans },
    splitLine: { lineStyle: { color: t.grid, width: 1 } },
    nameTextStyle: { color: t.textMuted, fontSize: 11, fontFamily: t.fontSans },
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
      itemWidth: 10,
      itemHeight: 10,
      itemGap: 14,
      textStyle: { color: t.textMuted, fontSize: 12, fontFamily: t.fontSans },
      inactiveColor: t.neutral,
    },
    tooltip: {
      backgroundColor: t.surface,
      borderColor: t.border,
      borderWidth: 1,
      padding: [8, 12],
      textStyle: { color: t.text, fontSize: 12, fontFamily: t.fontSans },
      extraCssText: 'border-radius:10px;box-shadow:var(--shadow-md);',
      axisPointer: { lineStyle: { color: t.axis }, crossStyle: { color: t.axis } },
    },
    categoryAxis: axisCommon,
    valueAxis: { ...axisCommon, axisLine: { show: false } },
    logAxis: { ...axisCommon, axisLine: { show: false } },
  }
}
