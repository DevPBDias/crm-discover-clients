interface RadarScores {
  website: number; // 0..30
  seo: number; // 0..10
  mobile: number; // 0..10
  contact: number; // 0..10
  social: number; // 0..10
  market: number; // 0..10
}

export function OpportunityRadarChart({ scores }: { scores: RadarScores }) {
  const dimensions = [
    { label: 'Website', value: (scores.website / 30) * 100 },
    { label: 'SEO', value: (scores.seo / 10) * 100 },
    { label: 'Mobile', value: (scores.mobile / 10) * 100 },
    { label: 'Contato', value: (scores.contact / 10) * 100 },
    { label: 'Social', value: (scores.social / 10) * 100 },
    { label: 'Mercado', value: (scores.market / 10) * 100 },
  ];

  const cx = 140;
  const cy = 120;
  const maxR = 80;
  const count = dimensions.length;

  function pointAt(index: number, pct: number): [number, number] {
    const angle = (Math.PI * 2 * index) / count - Math.PI / 2;
    const r = (Math.min(100, Math.max(0, pct)) / 100) * maxR;
    return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
  }

  const polygonPoints = dimensions
    .map((d, i) => pointAt(i, d.value).join(','))
    .join(' ');

  return (
    <svg
      viewBox="0 0 280 240"
      className="w-full max-w-[280px] mx-auto"
      role="img"
      aria-label="Gráfico radar das 6 dimensões de oportunidade"
    >
      {[25, 50, 75, 100].map((ring) => {
        const ringPts = dimensions
          .map((_, i) => pointAt(i, ring).join(','))
          .join(' ');
        return (
          <polygon
            key={ring}
            points={ringPts}
            fill="none"
            stroke="currentColor"
            className="text-border"
            strokeWidth={1}
          />
        );
      })}

      {dimensions.map((d, i) => {
        const [x2, y2] = pointAt(i, 100);
        const [lx, ly] = pointAt(i, 122);
        return (
          <g key={d.label}>
            <line
              x1={cx}
              y1={cy}
              x2={x2}
              y2={y2}
              stroke="currentColor"
              className="text-border"
              strokeWidth={1}
            />
            <text
              x={lx}
              y={ly}
              textAnchor="middle"
              dominantBaseline="middle"
              className="fill-muted-foreground text-[10px] font-medium"
            >
              {d.label}
            </text>
          </g>
        );
      })}

      <polygon
        points={polygonPoints}
        fill="var(--color-primary)"
        fillOpacity={0.22}
        stroke="var(--color-primary)"
        strokeWidth={2}
      />

      {dimensions.map((d, i) => {
        const [px, py] = pointAt(i, d.value);
        return (
          <circle
            key={d.label}
            cx={px}
            cy={py}
            r={3.5}
            fill="var(--color-primary)"
          />
        );
      })}
    </svg>
  );
}
