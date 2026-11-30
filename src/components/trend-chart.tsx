import type { TrendPoint } from "@/lib/types";

export function TrendChart({ points }: { points: TrendPoint[] }) {
  const width = 640;
  const height = 176;
  const pad = { l: 32, r: 10, t: 14, b: 26 };
  const innerW = width - pad.l - pad.r;
  const innerH = height - pad.t - pad.b;
  const step = points.length <= 1 ? 0 : innerW / (points.length - 1);
  const coords = points.map((point, index) => ({
    x: pad.l + step * index,
    y: pad.t + innerH - (point.overallScore / 100) * innerH,
    point,
  }));
  const line = coords.map((coord, index) => `${index === 0 ? "M" : "L"}${coord.x.toFixed(1)},${coord.y.toFixed(1)}`).join(" ");
  const last = coords[coords.length - 1];
  const first = coords[0];
  const area = `${line} L${last.x.toFixed(1)},${pad.t + innerH} L${first.x.toFixed(1)},${pad.t + innerH} Z`;
  const delta = last.point.overallScore - first.point.overallScore;
  const movement = delta === 0 ? "Flat across 14 days" : delta < 0 ? `Down ${Math.abs(delta)} points across 14 days` : `Up ${delta} points across 14 days`;

  return (
    <section className="rounded-card border border-line bg-surface p-4 shadow-card md:p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-2xl">Health over 14 days</h2>
        <p className="text-sm text-muted">{movement}</p>
      </div>
      <p className="mt-1 text-sm text-muted">Each day is rebuilt from task dates. The line is the average health score.</p>
      <svg viewBox={`0 0 ${width} ${height}`} className="mt-3 w-full" role="img" aria-labelledby="trend-title trend-desc">
        <title id="trend-title">Health score over 14 days</title>
        <desc id="trend-desc">{movement}. Latest score {last.point.overallScore}.</desc>
        {[0, 50, 100].map((tick) => {
          const y = pad.t + innerH - (tick / 100) * innerH;
          return (
            <g key={tick}>
              <line x1={pad.l} x2={width - pad.r} y1={y} y2={y} stroke="#e7e0d2" />
              <text x={0} y={y + 4} fill="#4e5966" fontSize="11">
                {tick}
              </text>
            </g>
          );
        })}
        <path d={area} fill="#1b3048" opacity="0.08" />
        <path d={line} fill="none" stroke="#1b3048" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {coords.map((coord) => (
          <circle key={coord.point.asOf} cx={coord.x} cy={coord.y} r="3.2" fill="#fffdf9" stroke="#1b3048" strokeWidth="2" />
        ))}
        <text x={first.x} y={height - 6} fill="#4e5966" fontSize="11">
          {first.point.label}
        </text>
        <text x={last.x} y={height - 6} fill="#4e5966" fontSize="11" textAnchor="end">
          {last.point.label}
        </text>
      </svg>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-muted">Daily numbers</summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="text-muted">
                <th className="py-1 pr-3 font-medium">Day</th>
                <th className="py-1 pr-3 font-medium">Score</th>
                <th className="py-1 pr-3 font-medium">On track</th>
                <th className="py-1 pr-3 font-medium">At risk</th>
                <th className="py-1 font-medium">Off track</th>
              </tr>
            </thead>
            <tbody>
              {points.map((point) => (
                <tr key={point.asOf} className="border-t border-line">
                  <td className="py-1 pr-3">{point.label}</td>
                  <td className="py-1 pr-3">{point.overallScore}</td>
                  <td className="py-1 pr-3">{point.onTrack}</td>
                  <td className="py-1 pr-3">{point.atRisk}</td>
                  <td className="py-1">{point.offTrack}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
