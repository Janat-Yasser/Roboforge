// Copyright (c) 2026 Janat Yasser. All rights reserved.
import { fmtOhms } from "@/lib/calc";

const LINE = "var(--rf-border-strong)";
const round = (n: number, digits = 1) => Number(n.toFixed(digits));
const amps = (ma: number) => `${round(ma / 1000, 2)} A`;
/** A round step that divides `span` into at most `max` parts. */
function stepFor(span: number, max: number) {
  const base = 10 ** Math.floor(Math.log10(span / max));
  return [1, 2, 5, 10].map((k) => k * base).find((s) => span / s <= max)!;
}
const ticks = (span: number, max: number) => {
  const step = stepFor(span, max);
  return Array.from({ length: Math.floor(span / step + 1e-9) }, (_, i) => round((i + 1) * step, 6));
};
const Text = ({ x, y, children, anchor = "middle", size = 14, fill = "var(--rf-muted)" }: { x: number; y: number; children: React.ReactNode; anchor?: "start" | "middle" | "end"; size?: number; fill?: string }) => (
  <text x={x} y={y} textAnchor={anchor} fontSize={size} fill={fill}>{children}</text>
);

/** A battery with the running time marked along the charge, and the part that stays in. */
export function BatteryDrawing({ hours, usable, wide }: { hours: number; usable: number; wide?: boolean }) {
  const W = wide ? 900 : 460;
  const H = wide ? 120 : 130;
  const inner = W - 26;
  const used = inner * usable;
  const minutes = hours < 1.5;
  const span = minutes ? hours * 60 : hours;
  return (
    <svg viewBox={`0 0 ${W} ${H + 32}`} className="w-full">
      <rect x="1.5" y="1.5" width={inner} height={H} rx="16" fill="var(--rf-raised)" stroke={LINE} strokeWidth="2" />
      <rect x={inner + 5} y={H / 2 - 18} width="12" height="36" rx="4" fill={LINE} />
      <rect x="9" y="9" width={Math.max(0, used - 15)} height={H - 15} rx="10" fill="var(--rf-hot)" />
      {ticks(span, wide ? 9 : 5).map((t) => {
        const x = 9 + (t / span) * (used - 15);
        return <g key={t}>{x < used - 12 && <path d={`M${x} 9V${H - 6}`} stroke="var(--rf-panel-2)" strokeWidth="2" />}<Text x={x} y={H + 24}>{t} {minutes ? "min" : "h"}</Text></g>;
      })}
      {usable <= 0.86 && <Text x={(used + inner) / 2} y={H / 2 + 6}>stays in</Text>}
    </svg>
  );
}

/** How far the robot gets in one second, with the wheel drawn to the same scale. */
export function SpeedDrawing({ metres, wheelMm }: { metres: number; wheelMm: number }) {
  const span = Math.max(0.5, metres * 1.15, (wheelMm / 1000) * 2.5);
  const k = 440 / span;
  const r = (wheelMm / 2000) * k;
  const x0 = Math.max(10, r);
  const far = Math.min(450, x0 + metres * k);
  const floor = 178;
  const wheel = (x: number, ghost?: boolean) => (
    <g opacity={ghost ? 0.35 : 1}>
      <circle cx={x} cy={floor - r} r={r} fill={ghost ? "none" : "var(--rf-fg)"} stroke="var(--rf-fg)" strokeWidth="2" />
      <circle cx={x} cy={floor - r} r={r * 0.35} fill={ghost ? "none" : "var(--rf-panel-2)"} stroke="var(--rf-fg)" strokeWidth="1.5" />
    </g>
  );
  return (
    <svg viewBox="0 0 470 215" className="w-full">
      <path d={`M0 ${floor}H470`} stroke={LINE} strokeWidth="2" />
      {ticks(span, 5).filter((t) => x0 + t * k < 450).map((t) => <g key={t}><path d={`M${x0 + t * k} ${floor}v8`} stroke={LINE} strokeWidth="2" /><Text x={x0 + t * k} y={floor + 27}>{t} m</Text></g>)}
      <path d={`M${x0} ${floor}H${far}`} stroke="var(--rf-hot)" strokeWidth="6" />
      {wheel(x0, true)}
      {wheel(far)}
      <Text x={(x0 + far) / 2} y={floor - 14}>one second</Text>
    </svg>
  );
}

/** What the motor asks for against what the driver gives, on one scale. */
export function DriverDrawing({ stallMa, continuousMa, peakMa }: { stallMa: number; continuousMa: number; peakMa: number }) {
  const k = 440 / Math.max(stallMa, peakMa);
  const color = stallMa > peakMa ? "var(--rf-err)" : stallMa > continuousMa ? "var(--rf-warn)" : "var(--rf-ok)";
  return (
    <svg viewBox="0 0 460 190" className="w-full">
      <Text x={4} y={20} anchor="start" size={15}>Blocked motor asks for {amps(stallMa)}</Text>
      <rect x="4" y="32" width={stallMa * k} height="40" rx="8" fill={color} />
      <Text x={4} y={112} anchor="start" size={15}>Driver gives {amps(continuousMa)} all day, {amps(peakMa)} briefly</Text>
      <rect x="4" y="124" width={peakMa * k} height="40" rx="8" fill="var(--rf-border)" />
      <rect x="4" y="124" width={continuousMa * k} height="40" rx="8" fill="var(--rf-module)" />
      <path d={`M${4 + stallMa * k} 32V180`} stroke={color} strokeWidth="2" strokeDasharray="5 5" />
    </svg>
  );
}

function Resistor({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx="5" fill="var(--rf-panel)" stroke="var(--rf-fg)" strokeWidth="2.5" />;
}
const Ground = ({ x, y }: { x: number; y: number }) => <path d={`M${x - 16} ${y}h32M${x - 10} ${y + 7}h20M${x - 4} ${y + 14}h8`} stroke="var(--rf-fg)" strokeWidth="2.5" />;

export function DividerDrawing({ vin, vout, r1, r2 }: { vin: number; vout: number; r1: number; r2: number }) {
  return (
    <svg viewBox="0 0 460 250" className="mx-auto w-full max-w-[520px]">
      <path d="M40 40H200V120M200 120V215" fill="none" stroke="var(--rf-fg)" strokeWidth="2.5" />
      <path d="M200 125H360" stroke="var(--rf-hot)" strokeWidth="4" />
      <Resistor x={200} y={80} w={24} h={52} /><Resistor x={200} y={172} w={24} h={52} />
      <circle cx="200" cy="125" r="6" fill="var(--rf-hot)" /><circle cx="40" cy="40" r="6" fill="var(--rf-fg)" />
      <Ground x={200} y={215} />
      <Text x={34} y={24} anchor="start" size={18} fill="var(--rf-fg)">{round(vin, 2)} V signal</Text>
      <Text x={224} y={86} anchor="start" size={16}>{fmtOhms(r1)}</Text>
      <Text x={224} y={178} anchor="start" size={18} fill="var(--rf-fg)">{fmtOhms(r2)}</Text>
      <rect x="360" y="85" width="90" height="80" rx="9" fill="var(--rf-raised)" stroke={LINE} strokeWidth="1.5" />
      <Text x={405} y={130} size={15} fill="var(--rf-fg)">Pin</Text>
      <Text x={292} y={114} size={18} fill="var(--rf-hot)">{vout.toFixed(2)} V</Text>
    </svg>
  );
}

export function LedDrawing({ supply, ohms, ma }: { supply: number; ohms: number; ma: number }) {
  const glow = Math.min(1, 0.25 + ma / 25);
  return (
    <svg viewBox="0 0 460 200" className="mx-auto w-full max-w-[520px]">
      <circle cx="318" cy="70" r="62" fill="var(--rf-hot)" opacity={glow * 0.22} /><circle cx="318" cy="70" r="40" fill="var(--rf-hot)" opacity={glow * 0.3} />
      <path d="M40 70H410V150" fill="none" stroke="var(--rf-fg)" strokeWidth="2.5" />
      <circle cx="40" cy="70" r="6" fill="var(--rf-fg)" />
      <Resistor x={175} y={70} w={70} h={26} />
      <path d="M303 50V90L335 70Z" fill="var(--rf-hot)" stroke="var(--rf-fg)" strokeWidth="2.5" strokeLinejoin="round" /><path d="M335 50V90" stroke="var(--rf-fg)" strokeWidth="2.5" />
      <Ground x={410} y={150} />
      <Text x={34} y={48} anchor="start" size={18} fill="var(--rf-fg)">{round(supply, 2)} V</Text>
      <Text x={175} y={42} size={18} fill="var(--rf-fg)">{fmtOhms(ohms)}</Text>
      <Text x={318} y={158} size={16}>{ma.toFixed(1)} mA</Text>
    </svg>
  );
}
