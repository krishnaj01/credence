import { EChart } from '@/components/charts/EChart'

/**
 * Semi-circular gauge for P(default). Arc colours are status colours: approve zone (below the threshold)
 * in good, then serious up to 50%, then critical.
 */
export function RiskGauge({ probability, threshold }: { probability: number; threshold: number }) {
  return (
    <EChart
      height={230}
      deps={[probability, threshold]}
      ariaLabel={`Gauge showing a predicted default probability of ${(probability * 100).toFixed(1)}% against a threshold of ${threshold}`}
      option={(t) => ({
        series: [
          {
            type: 'gauge',
            startAngle: 200,
            endAngle: -20,
            min: 0,
            max: 1,
            radius: '100%',
            center: ['50%', '68%'],
            splitNumber: 4,
            axisLine: {
              lineStyle: {
                width: t.marks.gaugeWidth,
                color: [
                  [threshold, t.good],
                  [0.5, t.serious],
                  [1, t.critical],
                ],
              },
            },
            progress: { show: false },
            pointer: { length: '58%', width: t.marks.gaugePointerWidth, offsetCenter: [0, 0], itemStyle: { color: t.text } },
            anchor: { show: true, size: t.marks.gaugeAnchor, itemStyle: { color: t.surface, borderColor: t.text, borderWidth: t.marks.gaugeAnchorRing } },
            axisTick: { distance: -t.marks.gaugeWidth, length: t.marks.gaugeTick, lineStyle: { color: t.surface, width: t.marks.ruleWidth } },
            splitLine: { distance: -t.marks.gaugeWidth, length: t.marks.gaugeWidth, lineStyle: { color: t.surface, width: t.marks.lineWidth } },
            axisLabel: { distance: t.marks.gaugeLabelDistance, color: t.textMuted, fontSize: t.font.xs, formatter: (v: number) => `${Math.round(v * 100)}%` },
            title: { show: false },
            detail: {
              valueAnimation: true,
              offsetCenter: [0, '34%'],
              fontSize: t.font.display,
              fontWeight: t.fontWeightBold,
              fontFamily: t.fontSans,
              color: t.text,
              formatter: (v: number) => `${(v * 100).toFixed(1)}%`,
            },
            data: [{ value: probability }],
            animationDurationUpdate: 400,
          },
        ],
      })}
    />
  )
}
