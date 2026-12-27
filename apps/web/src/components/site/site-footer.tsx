// Copyright (c) 2026 Janat Yasser. All rights reserved.
import Link from "next/link";
import { Logo, Wordmark } from "../ui/logo";

const COLS = [
  { title: "Product", links: [["How it works", "/#how"], ["Example robots", "/robots"], ["Challenges", "/challenges"], ["Parts library", "/parts"], ["Compare parts", "/parts/compare"], ["What it checks", "/checks"], ["Try the demo", "/demo/hardware"], ["Sign up free", "/signup"]] },
  { title: "Learn", links: [["Robotics & coding course", "/courses"], ["Your first robot", "/learn/first-robot"], ["Wiring & validation", "/learn/wiring"], ["Programming behavior", "/learn/behavior"], ["Code & export", "/learn/code"], ["Calculators", "/tools"]] },
  { title: "Boards", links: [["ESP32", "/parts/esp32-devkitc"], ["Arduino Uno", "/parts/arduino-uno-r3"], ["STM32 Nucleo", "/parts/stm32-nucleo-f446re"], ["ROS 2", "/learn/code"]] },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-bg-soft">
      <div className="site pt-20">
        <Link href="/demo/overview" className="display group block w-fit text-[clamp(40px,7.4vw,108px)] transition-colors hover:text-hot">Go on, plug something in.</Link>
        <div className="mt-16 grid gap-10 border-t border-border py-12 sm:grid-cols-2 lg:grid-cols-[1.6fr_repeat(3,1fr)]">
          <div>
            <span className="flex items-center gap-2.5"><Logo size={26} /><Wordmark /></span>
            <p className="mt-4 max-w-xs text-[15px] leading-relaxed text-muted">Design, wire and program a robot in the browser, then take home code that runs on the real one.</p>
          </div>
          {COLS.map((c) => (
            <div key={c.title}>
              <div className="mb-3 text-[14px] text-faint">{c.title}</div>
              <ul className="space-y-2 text-[15px]">
                {c.links.map(([l, h]) => <li key={l}><Link href={h!} className="hover:text-hot">{l}</Link></li>)}
              </ul>
            </div>
          ))}
        </div>
        <p className="border-t border-border py-6 text-[13px] text-faint">© 2026 Janat Yasser. Some course photos are from Unsplash and credited where they appear.</p>
      </div>
    </footer>
  );
}
