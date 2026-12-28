// Copyright (c) 2026 Janat Yasser. All rights reserved.
"use client";
import { useId, useState } from "react";
import clsx from "clsx";
import type { ComponentDefinition } from "@roboforge/spec";
import { divider, driverFit, fmtOhms, ledResistor, runtimeHours, wheelSpeed, type Fit } from "@/lib/calc";
import { builtinCatalog } from "@/lib/demo";
import { BatteryDrawing, DividerDrawing, DriverDrawing, LedDrawing, SpeedDrawing } from "./drawings";

const parts = builtinCatalog().all().sort((a, b) => a.name.localeCompare(b.name));
const batteries = parts.filter((p) => p.power?.kind === "battery");
const motors = parts.filter((p) => p.motor?.kind === "dc");
const drivers = parts.filter((p) => p.driverChannels?.length);

function Num({ label, unit, value, onChange }: { label: string; unit: string; value: string; onChange: (v: string) => void }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[14px] text-muted">{label}</label>
      <div className="relative">
        <input id={id} type="number" inputMode="decimal" min={0} step="any" className="input !rounded-xl !py-2.5 !pr-14 !text-[16px]" value={value} onChange={(e) => onChange(e.target.value)} />
        <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[14px] text-faint">{unit}</span>
      </div>
    </div>
  );
}

function Pick({ label, options, value, onChange }: { label: string; options: ComponentDefinition[]; value: string; onChange: (id: string) => void }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[14px] text-muted">{label}</label>
      <select id={id} className="input !rounded-xl !py-2.5 !text-[16px]" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
    </div>
  );
}

function Calc({ id, title, text, inputs, result, note, tone, children }: { id: string; title: string; text: string; inputs: React.ReactNode; result: string | undefined; note?: string; tone?: "ok" | "warn" | "err"; children?: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="grid scroll-mt-24 overflow-hidden rounded-3xl bg-panel lg:grid-cols-[1fr_1.35fr]">
      <div className="p-6 sm:p-9">
        <h2 id={`${id}-title`} className="display text-[34px]">{title}</h2>
        <p className="mt-3 max-w-[46ch] text-[16px] leading-relaxed text-muted">{text}</p>
        <div className="mt-8 grid gap-5 sm:grid-cols-2">{inputs}</div>
      </div>
      <div className="flex flex-col justify-between gap-8 bg-panel-2 p-6 sm:p-9">
        <div className="flex min-h-[190px] flex-1 items-center" aria-hidden="true">{result && children}</div>
        <div aria-live="polite">
          <div className={clsx("text-[clamp(44px,5vw,72px)] font-[350] leading-none tracking-[-0.035em]", tone === "ok" && "text-ok", tone === "warn" && "text-warn", tone === "err" && "text-err", !result && "text-faint")}>{result ?? "—"}</div>
          <p className="mt-3 max-w-[60ch] text-[15px] leading-relaxed text-muted">{result ? note : "Check the numbers: this combination has no answer."}</p>
        </div>
      </div>
    </section>
  );
}

function Runtime() {
  const [battery, setBattery] = useState("lipo-2s-2200");
  const [load, setLoad] = useState("450");
  const [usable, setUsable] = useState("80");
  const p = batteries.find((b) => b.id === battery)?.power;
  const h = p?.kind === "battery" ? runtimeHours(p.capacityMah, Number(load), Number(usable) / 100) : undefined;
  return (
    <Calc
      id="battery"
      title="How long will it run?"
      text="Capacity divided by current. Lithium packs should not be drained completely, so part of the capacity stays in."
      inputs={<><Pick label="Battery" options={batteries} value={battery} onChange={setBattery} /><Num label="Average current" unit="mA" value={load} onChange={setLoad} /><Num label="Capacity you use" unit="%" value={usable} onChange={setUsable} /></>}
      result={h === undefined ? undefined : h >= 1 ? `${h.toFixed(1)} hours` : `${Math.round(h * 60)} minutes`}
      note="Motors decide this. Going uphill or over carpet can take several times the current of driving on a flat floor."
    >
      {h !== undefined && <BatteryDrawing hours={h} usable={Number(usable) / 100} />}
    </Calc>
  );
}

function Speed() {
  const [motor, setMotor] = useState("dc-gearmotor-12v");
  const [wheel, setWheel] = useState("70");
  const rpm = motors.find((m) => m.id === motor)?.motor?.noLoadRpm;
  const v = rpm ? wheelSpeed(rpm, Number(wheel)) : undefined;
  return (
    <Calc
      id="speed"
      title="How fast will it go?"
      text="One turn of the wheel moves the robot one circumference. Bigger wheels are faster, and weaker."
      inputs={<><Pick label="Motor" options={motors.filter((m) => m.motor?.noLoadRpm)} value={motor} onChange={setMotor} /><Num label="Wheel diameter" unit="mm" value={wheel} onChange={setWheel} /></>}
      result={v ? `${v.toFixed(2)} m/s` : undefined}
      note={v ? `${(v * 3.6).toFixed(1)} km/h, from ${rpm} rpm without load at full voltage. Expect less once the motor carries the robot.` : undefined}
    >
      {v && <SpeedDrawing metres={v} wheelMm={Number(wheel)} />}
    </Calc>
  );
}

const FIT: Record<Fit, { result: string; tone: "ok" | "warn" | "err"; note: string }> = {
  ok: { result: "It fits", tone: "ok", note: "The driver can feed this motor even when it is stalled." },
  "stall-limited": { result: "With care", tone: "warn", note: "Driving is fine. A blocked wheel draws more than the driver can deliver for long, so firmware should notice and stop." },
  "too-weak": { result: "Too weak", tone: "err", note: "A blocked wheel draws more than the driver's peak rating. Choose a stronger driver or a smaller motor." },
};

function Driver() {
  const [motor, setMotor] = useState("jga25-370-12v");
  const [driver, setDriver] = useState("tb6612fng-breakout");
  const m = motors.find((x) => x.id === motor)?.motor;
  const ch = drivers.find((x) => x.id === driver)?.driverChannels?.[0];
  const fit = m && ch ? driverFit(m.stallCurrentMa, ch.continuousCurrentMa, ch.peakCurrentMa) : undefined;
  const a = (ma: number) => `${Number((ma / 1000).toFixed(2))} A`;
  return (
    <Calc
      id="driver"
      title="Can this driver run that motor?"
      text="A motor draws the most when it cannot turn. That stall current is what the driver has to survive. This compares current only, not voltage."
      inputs={<><Pick label="Motor" options={motors} value={motor} onChange={setMotor} /><Pick label="Driver" options={drivers} value={driver} onChange={setDriver} /></>}
      result={fit && FIT[fit].result}
      tone={fit && FIT[fit].tone}
      note={fit && m && ch ? `${FIT[fit].note} Stall ${a(m.stallCurrentMa)}; driver ${a(ch.continuousCurrentMa)} continuous, ${a(ch.peakCurrentMa)} peak.` : undefined}
    >
      {m && ch && <DriverDrawing stallMa={m.stallCurrentMa} continuousMa={ch.continuousCurrentMa} peakMa={ch.peakCurrentMa} />}
    </Calc>
  );
}

function Divider() {
  const [vin, setVin] = useState("5");
  const [target, setTarget] = useState("3.3");
  const [r1, setR1] = useState("1000");
  const d = divider(Number(vin), Number(target), Number(r1));
  return (
    <Calc
      id="divider"
      title="5 volts into a 3.3 volt pin"
      text="Two resistors bring a signal down, such as the ECHO pin of an HC-SR04 on its way to an ESP32. For signals only, never to power a part."
      inputs={<><Num label="Signal" unit="V" value={vin} onChange={setVin} /><Num label="At most" unit="V" value={target} onChange={setTarget} /><Num label="Resistor from the signal to the pin" unit="Ω" value={r1} onChange={setR1} /></>}
      result={d && fmtOhms(d.r2)}
      note={d && `From the pin to ground. The pin then sees ${d.vout.toFixed(2)} V, and ${d.currentMa.toFixed(1)} mA flows while the signal is high.`}
    >
      {d && <DividerDrawing vin={Number(vin)} vout={d.vout} r1={Number(r1)} r2={d.r2} />}
    </Calc>
  );
}

function Led() {
  const [supply, setSupply] = useState("5");
  const [forward, setForward] = useState("2");
  const [ma, setMa] = useState("10");
  const r = ledResistor(Number(supply), Number(forward), Number(ma));
  return (
    <Calc
      id="led"
      title="A resistor for an LED"
      text="Without one, an LED takes all the current it can get. Red ones drop about 2 V, blue and white ones about 3 V."
      inputs={<><Num label="Supply" unit="V" value={supply} onChange={setSupply} /><Num label="LED voltage" unit="V" value={forward} onChange={setForward} /><Num label="Current" unit="mA" value={ma} onChange={setMa} /></>}
      result={r && fmtOhms(r.ohms)}
      note={r && `The next standard value up. The LED gets ${r.currentMa.toFixed(1)} mA, and the resistor turns ${Math.round(r.powerMw)} mW into heat${r.powerMw > 250 ? ", more than an ordinary quarter-watt resistor can take" : ""}.`}
    >
      {r && <LedDrawing supply={Number(supply)} ohms={r.ohms} ma={r.currentMa} />}
    </Calc>
  );
}

export function Calculators() {
  return (
    <div className="site grid gap-6">
      <Runtime />
      <Speed />
      <Driver />
      <Divider />
      <Led />
    </div>
  );
}
