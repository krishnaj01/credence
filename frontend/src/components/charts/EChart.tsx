import { useEffect, useMemo, useRef } from 'react'
import { cn } from '@/lib/cn'
import { useThemeStore } from '@/stores/themeStore'
import { buildEchartsTheme, readChartTokens, type ChartTokens } from './chartTheme'
import { echarts, type ChartOption } from './echarts'

export type OptionBuilder = (tokens: ChartTokens) => ChartOption

interface EChartProps {
  /** Builds the option from the active theme's tokens; re-run when the theme or deps change. */
  option: OptionBuilder
  deps?: unknown[]
  height?: number | string
  className?: string
  ariaLabel: string
}

const registered = new Set<string>()

/**
 * Theme-aware ECharts wrapper. The chart is re-created when the theme changes (so the registered
 * light / dark theme applies) and resized with its container.
 */
export function EChart({ option, deps = [], height = 320, className, ariaLabel }: EChartProps) {
  const ref = useRef<HTMLDivElement>(null)
  const chartRef = useRef<echarts.ECharts | null>(null)
  const theme = useThemeStore((s) => s.resolved)

  // Tokens are read after <html data-theme> has been updated by the theme store
  // `theme` is intentional: tokens are re-read from the DOM after the theme switches
  // oxlint-disable-next-line react-hooks/exhaustive-deps
  const tokens = useMemo(() => readChartTokens(), [theme])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const themeName = `credence-${theme}`
    if (!registered.has(themeName)) {
      echarts.registerTheme(themeName, buildEchartsTheme(tokens))
      registered.add(themeName)
    }
    const chart = echarts.init(el, themeName, { renderer: 'canvas' })
    chartRef.current = chart
    const observer = new ResizeObserver(() => chart.resize())
    observer.observe(el)
    return () => {
      observer.disconnect()
      chart.dispose()
      chartRef.current = null
    }
  }, [theme, tokens])

  useEffect(() => {
    chartRef.current?.setOption(option(tokens), { notMerge: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme, tokens, ...deps])

  return (
    <div
      ref={ref}
      role="img"
      aria-label={ariaLabel}
      className={cn('w-full', className)}
      style={{ height: typeof height === 'number' ? `${height}px` : height }}
    />
  )
}
