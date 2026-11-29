'use client';

/** Sala di cinema: parete, tende che si aprono, mantovana e sedili con il pubblico. Usa unita' di contenitore (cqw/cqh). */
export default function Hall({ open }: { open: boolean }) {
  const row = (y: number, fill: string, n: number, off: number) => {
    const w = 100 / n;
    return Array.from({ length: n }, (_, i) => {
      const x = i * w + off;
      return (
        <g key={`${y}-${i}`}>
          <path d={`M${x + 0.4} 24 V${y + 2} q0 -2 2 -2 h${w - 4.8} q2 0 2 2 V24z`} fill={fill} />
          <path d={`M${x + 0.4} ${y + 2} q0 -2 2 -2 h${w - 4.8} q2 0 2 2`} fill="none" stroke="rgba(255,190,120,.16)" strokeWidth=".25" />
        </g>
      );
    });
  };
  const head = (cx: number, cy: number, r: number) => (
    <g key={`${cx}-${cy}`}>
      <ellipse cx={cx} cy={cy} rx={r} ry={r * 1.25} fill="#020101" />
      <path d={`M${cx - r * 2.6} 24 q0 -${r * 2.4} ${r * 2.6} -${r * 2.4} q${r * 2.6} 0 ${r * 2.6} ${r * 2.4}z`} fill="#020101" />
      <path d={`M${cx - r * 0.9} ${cy - r * 1.1} q${r * 0.9} -${r * 0.45} ${r * 1.8} 0`} fill="none" stroke="rgba(255,200,140,.3)" strokeWidth=".3" />
    </g>
  );
  return (
    <div className="hall" data-open={open} aria-hidden="true">
      <div className="hall-wall" />
      <div className="curtain l" />
      <div className="curtain r" />
      <div className="valance" />
      <div className="hall-spill" />
      <svg className="hall-seats" viewBox="0 0 100 24" preserveAspectRatio="none">
        {row(9, '#0d0605', 11, 0)}
        {row(13, '#070302', 8, 2)}
        {head(30, 12.5, 2.2)}
        {head(66, 14, 2.6)}
        {head(82, 15.5, 1.9)}
      </svg>
    </div>
  );
}
