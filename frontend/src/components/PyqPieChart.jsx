/** Clean SVG Pie Chart for PYQ visual questions (e.g., 2025 Q.39 School Annual Day). */
export default function PyqPieChart({ chartData }) {
  if (!chartData || chartData.type !== 'pie' || !Array.isArray(chartData.items) || chartData.items.length === 0) {
    return null;
  }

  const total =
    chartData.total || chartData.items.reduce((acc, item) => acc + (Number(item.value) || 0), 0) || 100;
  const cx = 110;
  const cy = 110;
  const r = 92;

  const slices = chartData.items.reduce(
    (acc, item) => {
      const val = Number(item.value) || 0;
      const angle = (val / total) * Math.PI * 2;
      const startAngle = acc.cursor;
      const startX = cx + r * Math.cos(startAngle);
      const startY = cy + r * Math.sin(startAngle);
      const endAngle = startAngle + angle;
      const endX = cx + r * Math.cos(endAngle);
      const endY = cy + r * Math.sin(endAngle);
      const midAngle = startAngle + angle / 2;
      const labelX = cx + r * 0.62 * Math.cos(midAngle);
      const labelY = cy + r * 0.62 * Math.sin(midAngle);
      const largeArc = angle > Math.PI ? 1 : 0;
      const d = `M ${cx} ${cy} L ${startX.toFixed(2)} ${startY.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${endX.toFixed(2)} ${endY.toFixed(2)} Z`;
      acc.list.push({ ...item, val, d, labelX, labelY });
      acc.cursor = endAngle;
      return acc;
    },
    { cursor: -Math.PI / 2, list: [] },
  ).list;

  return (
    <div className="my-4 rounded-2xl border border-line bg-paper p-4">
      {chartData.title && <p className="mb-3 text-center text-sm font-extrabold text-ink">{chartData.title}</p>}
      <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-center sm:gap-8">
        <svg
          viewBox="0 0 220 220"
          className="h-52 w-52 shrink-0"
          role="img"
          aria-label={chartData.title || 'Pie chart'}
        >
          {slices.map((s) => (
            <g key={s.label}>
              <path d={s.d} fill={s.color || '#4f46e5'} stroke="#ffffff" strokeWidth="2" />
              <text
                x={s.labelX}
                y={s.labelY}
                textAnchor="middle"
                dominantBaseline="middle"
                fill="#ffffff"
                fontSize="12"
                fontWeight="800"
              >
                {s.val}
              </text>
            </g>
          ))}
        </svg>

        <div className="grid w-full max-w-[240px] grid-cols-1 gap-2">
          {slices.map((s) => (
            <div
              key={s.label}
              className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white px-3 py-1.5 text-sm"
            >
              <span className="flex items-center gap-2 font-semibold text-ink">
                <span
                  className="inline-block h-3 w-3 shrink-0 rounded-full"
                  style={{ backgroundColor: s.color || '#4f46e5' }}
                />
                {s.label}
              </span>
              <span className="font-extrabold text-ink-soft">{s.val}</span>
            </div>
          ))}
          <div className="flex items-center justify-between border-t border-line pt-1.5 text-xs font-bold text-ink-muted">
            <span>Total</span>
            <span>{total}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
