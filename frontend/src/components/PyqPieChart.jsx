/** Clean SVG Pie Chart & Data Table renderer for PYQ visual questions (2022–2026). */
export default function PyqPieChart({ chartData }) {
  if (!chartData || typeof chartData !== 'object') {
    return null;
  }

  if (chartData.type === 'table' && Array.isArray(chartData.rows) && chartData.rows.length > 0) {
    const headers = Array.isArray(chartData.headers) ? chartData.headers : [];
    return (
      <div className="my-4 rounded-2xl border border-line bg-paper p-4">
        {chartData.title && <p className="mb-3 text-center text-sm font-extrabold text-ink">{chartData.title}</p>}
        <div className="overflow-x-auto rounded-xl border border-line bg-white">
          <table className="w-full min-w-[360px] border-collapse text-left text-xs sm:text-sm">
            {headers.length > 0 && (
              <thead>
                <tr className="border-b border-line bg-ink text-white">
                  {headers.map((h, i) => (
                    <th
                      key={`${h}-${i}`}
                      scope="col"
                      className={
                        i === 1 && headers.length > 3
                          ? 'px-3 py-2.5 font-extrabold whitespace-nowrap'
                          : 'px-3 py-2.5 text-center font-extrabold whitespace-nowrap first:text-left'
                      }
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
            )}
            <tbody className="divide-y divide-line">
              {chartData.rows.map((row, rIdx) => (
                <tr key={rIdx} className={rIdx % 2 === 1 ? 'bg-paper/50' : 'bg-white'}>
                  {row.map((cell, cIdx) => (
                    <td
                      key={`${rIdx}-${cIdx}`}
                      className={
                        cIdx === 0 || (cIdx === 1 && headers.length > 3)
                          ? 'px-3 py-2 font-bold text-ink whitespace-nowrap'
                          : 'px-3 py-2 text-center font-semibold text-ink-soft whitespace-nowrap'
                      }
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {chartData.note && (
          <p className="mt-2.5 text-center text-[11px] font-semibold text-ink-muted">{chartData.note}</p>
        )}
      </div>
    );
  }

  if (chartData.type !== 'pie' || !Array.isArray(chartData.items) || chartData.items.length === 0) {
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
