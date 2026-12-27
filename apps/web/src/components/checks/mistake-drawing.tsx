// Copyright (c) 2026 Janat Yasser. All rights reserved.
import type { Mistake } from "@/lib/broken";

const RED = "var(--rf-err)";
const WIRE = "var(--rf-border-strong)";

function Board({ x, y, w = 110, h = 74, name, dim }: { x: number; y: number; w?: number; h?: number; name: string; dim?: boolean }) {
  return (
    <g opacity={dim ? 0.55 : 1}>
      <rect x={x} y={y} width={w} height={h} rx="9" fill="var(--rf-raised)" stroke="var(--rf-border-strong)" strokeWidth="1.5" />
      <text x={x + w / 2} y={y + h / 2 + 5} textAnchor="middle" fontSize="15" fill="var(--rf-fg)">{name}</text>
    </g>
  );
}

function Motor({ y, name }: { y: number; name: string }) {
  return (
    <g>
      <circle cx="400" cy={y} r="34" fill="var(--rf-raised)" stroke="var(--rf-border-strong)" strokeWidth="1.5" />
      <text x="400" y={y + 5} textAnchor="middle" fontSize="15" fill="var(--rf-fg)">{name}</text>
    </g>
  );
}

function Wire({ d, bad }: { d: string; bad?: boolean }) {
  return <path d={d} fill="none" stroke={bad ? RED : WIRE} strokeWidth={bad ? 4 : 2.5} strokeLinecap="round" strokeLinejoin="round" />;
}

function Note({ x, y, children, bad, anchor = "middle" }: { x: number; y: number; children: React.ReactNode; bad?: boolean; anchor?: "start" | "middle" | "end" }) {
  return <text x={x} y={y} textAnchor={anchor} fontSize={bad ? 22 : 14} fill={bad ? RED : "var(--rf-muted)"}>{children}</text>;
}

const DRAWINGS: Record<Mistake["code"], { label: string; art: React.ReactNode }> = {
  LOGIC_LEVEL_MISMATCH: {
    label: "The regulator feeds the sensor 5 volts, and the sensor passes them on to a controller pin that takes 3.6 volts",
    art: (
      <>
        <Wire bad d="M120 105H175" /><Wire bad d="M285 105H350" />
        <Board x={10} y={68} name="Regulator" /><Board x={175} y={68} name="Sensor" /><Board x={350} y={48} h={114} name="ESP32" />
        <Note bad x={148} y={92}>5 V</Note><Note bad x={317} y={92}>5 V</Note>
        <Note x={405} y={186}>takes 3.6 V</Note>
      </>
    ),
  },
  VOLTAGE_TOO_HIGH: {
    label: "The regulator sends 9 volts into a controller pin that takes 5.5 volts",
    art: (
      <>
        <Wire bad d="M150 105H320" />
        <Board x={30} y={68} w={120} name="Regulator" /><Board x={320} y={48} w={130} h={114} name="ESP32" />
        <Note bad x={235} y={90}>9 V</Note><Note x={385} y={186}>takes 5.5 V</Note>
      </>
    ),
  },
  I2C_ADDRESS_CONFLICT: {
    label: "Two motion sensors on the same two bus wires, both with the address 0x68",
    art: (
      <>
        <Wire d="M130 95H415M130 115H415" /><Wire d="M205 60V95M225 60V115M385 95V150M405 115V150" />
        {[[205, 95], [225, 115], [385, 95], [405, 115]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="4.5" fill={WIRE} />)}
        <Board x={20} y={48} h={114} name="ESP32" /><Board x={160} y={8} h={54} name="IMU A" /><Board x={340} y={148} h={54} name="IMU B" />
        <Note bad x={284} y={43} anchor="start">0x68</Note><Note bad x={326} y={183} anchor="end">0x68</Note>
      </>
    ),
  },
  MOTOR_UNBOUND: {
    label: "The right motor is wired to the motor driver, the wires of the left motor end in the air",
    art: (
      <>
        <Wire d="M175 134H368M175 150H368" /><Wire bad d="M368 47H300Q285 47 280 34M368 63H295Q278 63 270 76" />
        <Board x={35} y={48} w={140} h={114} name="Motor driver" /><Motor y={55} name="Left" /><Motor y={142} name="Right" />
        <Note x={262} y={60} anchor="end">nothing here</Note>
      </>
    ),
  },
  NO_ESTOP: {
    label: "Controller, motor driver and motor are connected, and there is an empty place where the stop button belongs",
    art: (
      <>
        <Wire d="M120 142H180M300 142H368" />
        <Board x={10} y={105} name="ESP32" /><Board x={180} y={105} w={120} name="Motor driver" /><Motor y={142} name="Motor" />
        <circle cx="65" cy="46" r="28" fill="none" stroke={RED} strokeWidth="3" strokeDasharray="7 7" />
        <path d="M65 78V102" stroke={RED} strokeWidth="3" strokeDasharray="5 6" />
        <Note bad x={106} y={53} anchor="start">no stop button</Note>
      </>
    ),
  },
};

/** The mistake as a small circuit; whatever is wrong is red. */
export function MistakeDrawing({ code }: { code: string }) {
  const d = DRAWINGS[code];
  return d ? <svg viewBox="0 0 470 210" className="mx-auto w-full max-w-[560px]" role="img" aria-label={d.label}>{d.art}</svg> : null;
}
