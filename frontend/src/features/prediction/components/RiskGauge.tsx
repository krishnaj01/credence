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
                width: 14,
                color: [
                  [threshold, t.good],
                  [0.5, t.serious],
                  [1, t.critical],
                ],
              },
            },
            progress: { show: false },
            pointer: { length: '58%', width: 5, offsetCenter: [0, 0], itemStyle: { color: t.text } },
            anchor: { show: true, size: 12, itemStyle: { color: t.surface, borderColor: t.text, borderWidth: 3 } },
            axisTick: { distance: -14, length: 5, lineStyle: { color: t.surface, width: 1 } },
            splitLine: { distance: -14, length: 14, lineStyle: { color: t.surface, width: 2 } },
            axisLabel: { distance: 20, color: t.textMuted, fontSize: 10, formatter: (v: number) => `${Math.round(v * 100)}%` },
            title: { show: false },
            detail: {
              valueAnimation: true,
              offsetCenter: [0, '34%'],
              fontSize: 30,
              fontWeight: 700,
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
