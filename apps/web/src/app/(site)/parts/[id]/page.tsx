// Copyright (c) 2026 Janat Yasser. All rights reserved.
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { PartGlyph } from "@/components/parts/part-glyph";
import { SIGNAL_COLOR, signalClass } from "@/components/hardware/pin-style";
import { publicParts } from "@/server/services/public-catalog";

async function find(id: string) {
  return (await publicParts()).find((p) => p.id === id);
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  return { title: (await find((await params).id))?.name ?? "Part" };
}

const hex = (n: number) => `0x${n.toString(16).toUpperCase()}`;

export default async function PartPage({ params }: { params: Promise<{ id: string }> }) {
  const p = await find((await params).id);
  if (!p) notFound();
  const supply = p.pins.filter((x) => x.type === "power_in" && x.voltage).map((x) => `${x.name}: ${x.voltage!.min}–${x.voltage!.max} V`);
  const specs: [string, string][] = [
    ["Category", p.category.replace("_", " ")],
    ["Interfaces", p.interfaces.join(", ") || "—"],
    ["Supply", supply.join(" · ") || "—"],
    ["Typical current", p.electrical.typicalCurrentMa ? `${p.electrical.typicalCurrentMa} mA` : "—"],
    ...(p.electrical.logicLevelV ? ([["Logic level", `${p.electrical.logicLevelV} V`]] as [string, string][]) : []),
    ...(p.i2c ? ([["I²C address", `${hex(p.i2c.defaultAddress)} (default)`]] as [string, string][]) : []),
    ...(p.motor ? ([["Rated voltage", `${p.motor.ratedVoltage.min}–${p.motor.ratedVoltage.max} V`], ["Stall current", `${p.motor.stallCurrentMa} mA`]] as [string, string][]) : []),
    ...(p.power?.kind === "battery" ? ([["Voltage", `${p.power.nominalV} V nominal, ${p.power.fullV} V full`], ["Capacity", `${p.power.capacityMah} mAh`]] as [string, string][]) : []),
    ...(p.sensor ? ([["Measures", p.sensor.channels.map((c) => `${c.label} (${c.unit})`).join(", ")]] as [string, string][]) : []),
  ];
  return (
    <div className="site pb-28">
      <Link href="/parts" className="mt-8 inline-flex items-center gap-1.5 text-[14px] text-muted hover:text-fg"><ArrowLeft className="size-4" /> Parts library</Link>
      <div className="mt-8 grid gap-12 lg:grid-cols-[360px_1fr]">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <div className="grid aspect-square place-items-center rounded-3xl bg-panel"><PartGlyph def={p} size={250} /></div>
          <Link href="/signup" className="btn-ink mt-4 w-full">Use it in a robot</Link>
          {p.datasheetUrl && (
            <a href={p.datasheetUrl} target="_blank" rel="noreferrer" className="btn-line mt-2 w-full">Datasheet <ExternalLink className="size-3.5" /></a>
          )}
        </div>
        <div className="min-w-0">
          <h1 className="display text-[clamp(34px,4.6vw,64px)]">{p.name}</h1>
          <p className="mt-5 max-w-[62ch] text-[17px] leading-relaxed text-muted">{p.description}</p>
          <dl className="mt-10 grid gap-x-10 sm:grid-cols-2">
            {[["Maker", p.manufacturer] as [string, string], ...specs].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-6 border-t border-border py-3 text-[15px]"><dt className="text-muted">{k}</dt><dd className="text-right">{v}</dd></div>
            ))}
          </dl>
          <h2 className="display mt-14 text-[30px]">{p.pins.length} pins</h2>
          <div className="mt-4 overflow-x-auto rounded-2xl bg-panel">
            <table className="w-full text-[13px]">
              <thead className="bg-panel-2 text-left text-[12.5px] text-muted">
                <tr className="border-b border-border"><th className="py-3 pl-5 pr-4">Pin</th><th className="py-2">Type</th><th className="py-2 pr-4">Can do / notes</th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {p.pins.map((pin) => (
                  <tr key={pin.name}>
                    <td className="whitespace-nowrap py-2.5 pl-5 pr-4 font-mono">
                      <span className="mr-2 inline-block size-2.5 rounded-full align-middle" style={{ background: SIGNAL_COLOR[signalClass(pin.type)] }} />
                      {pin.label ?? pin.name}
                    </td>
                    <td className="whitespace-nowrap py-2 pr-4 text-muted">{pin.type.replace("_", " ")}</td>
                    <td className="py-2 pr-4 text-muted">
                      {[
                        pin.functions?.map((f) => f.fn).filter((f, i, a) => a.indexOf(f) === i).join(", "),
                        pin.voltage ? `${pin.voltage.min}–${pin.voltage.max} V` : "",
                        pin.outputVoltage ? `${pin.outputVoltage} V out` : "",
                        pin.flags?.length ? `⚠ ${pin.flags.join(", ")}` : "",
                        pin.notes ?? "",
                      ].filter(Boolean).join(" · ")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
