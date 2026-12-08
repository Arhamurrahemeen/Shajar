import { QUARTERS, THRESHOLD, isAlive } from "@/lib/ledger";

// 96x28 trend; y maps 0..0.6 greenness onto the box, dashed line = alive threshold.
export function Sparkline({ values = QUARTERS.map(([, v]) => v) }: { values?: number[] }) {
  const x = (i: number) => 4 + (i * 88) / (values.length - 1);
  const y = (v: number) => 26 - (v / 0.6) * 24;
  const last = values.length - 1;
  return (
    <svg width="96" height="28" viewBox="0 0 96 28" role="img"
      aria-label={"Greenness by quarter: " + values.map((v, i) => `Q${i + 1} ${v.toFixed(2)}`).join(", ")}>
      <line x1="0" y1={y(THRESHOLD)} x2="96" y2={y(THRESHOLD)} stroke="#b9c2bb" strokeDasharray="3 3" />
      <polyline points={values.map((v, i) => `${x(i)},${y(v)}`).join(" ")} fill="none" stroke="#5e7a68"
        strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(0)} cy={y(values[0])} r="2.5" fill="#1d6b44" />
      <circle cx={x(last)} cy={y(values[last])} r="3.5" fill={isAlive(values[last]) ? "#1d6b44" : "#d97706"} stroke="#fff" strokeWidth="1.5" />
    </svg>
  );
}
