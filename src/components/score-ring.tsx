export function ScoreRing({
  value,
  label,
  size = 92,
  tone = "navy",
}: {
  value: number;
  label: string;
  size?: number;
  tone?: "navy" | "on" | "risk" | "off";
}) {
  const stroke = 8;
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const offset = circ - (Math.max(0, Math.min(100, value)) / 100) * circ;
  const color = tone === "on" ? "#176b40" : tone === "risk" ? "#7a4e0d" : tone === "off" ? "#8f332c" : "#1b3048";
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label}>
      <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#e7e0d2" strokeWidth={stroke} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke={color}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={circ}
        strokeDashoffset={offset}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      <text
        x="50%"
        y="52%"
        textAnchor="middle"
        fill="#1b2430"
        fontSize={size > 70 ? 26 : 16}
        fontFamily="var(--font-display), Georgia, serif"
      >
        {value}
      </text>
    </svg>
  );
}
