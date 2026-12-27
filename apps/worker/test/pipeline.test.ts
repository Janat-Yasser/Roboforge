import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { createFromTemplate } from "@roboforge/ir";
import { generateProject } from "@roboforge/codegen";
import { PIO_SCRIPT, runBuild, type BuildReporter } from "../src/pipeline";
import type { Sandbox, SandboxRunOptions } from "../src/sandbox";
import { catalog } from "../../../packages/ir/test/helpers";

class FakeSandbox implements Sandbox {
  runs: SandboxRunOptions[] = [];
  constructor(private readonly available: boolean, private readonly exitCode = 0) {}
  unavailableReason() {
    return this.available ? null : "no container runtime";
  }
  async run(o: SandboxRunOptions) {
    this.runs.push(o);
    o.onLine("ok", "stdout");
    return { exitCode: this.exitCode, timedOut: false };
  }
}

function recorder() {
  const steps: Record<string, string> = {};
  const lines: string[] = [];
  const r: BuildReporter = {
    log: (l) => void lines.push(l),
    step: async (name, status) => void (steps[name] = status),
  };
  return { r, steps, lines };
}

const spec = createFromTemplate("obstacle-avoider", catalog, "bot", "Bot");
const files = generateProject(spec, catalog).files.map((f) => ({ path: f.path, content: f.content }));
const deps = (sandbox: Sandbox) => ({ catalog, sandbox, nativeImage: "native", pioImage: "pio", pioNetwork: "none" as const, timeoutMs: 1000 });

describe("build pipeline", () => {
  it("runs tests only inside the sandbox and packages an artifact", async () => {
    const sb = new FakeSandbox(true);
    const { r, steps } = recorder();
    const out = await runBuild({ buildId: "b", spec, files }, deps(sb), r);
    expect(out.ok).toBe(true);
    expect(out.artifact!.byteLength).toBeGreaterThan(0);
    expect(sb.runs.map((x) => x.image)).toEqual(["native", "native", "pio"]);
    expect(sb.runs.every((x) => x.network === "none")).toBe(true);
    expect(steps["firmware: native unit tests"]).toBe("passed");
    expect(steps["ros2: behavior tests"]).toBe("passed");
  });

  it("skips (never runs on the host) when no sandbox is available", async () => {
    const sb = new FakeSandbox(false);
    const { r, steps } = recorder();
    const out = await runBuild({ buildId: "b", spec, files }, deps(sb), r);
    expect(sb.runs).toHaveLength(0);
    expect(steps["firmware: native unit tests"]).toBe("skipped");
    expect(out.ok).toBe(true);
  });

  it("fails on test failures and on unsafe paths", async () => {
    const { r } = recorder();
    expect((await runBuild({ buildId: "b", spec, files }, deps(new FakeSandbox(true, 1)), r)).ok).toBe(false);
    const evil = await runBuild({ buildId: "b", spec, files: [...files, { path: "../../etc/x", content: "" }] }, deps(new FakeSandbox(true)), recorder().r);
    expect(evil.ok).toBe(false);
    expect(evil.error).toMatch(/outside the workspace/);
  });
});

// The image's toolchains are read-only and there is no network, which PlatformIO cannot cope with by
// itself. A stand-in `pio` checks what the script hands to the real one.
it.skipIf(process.platform === "win32")("cross-compiles with a writable PlatformIO home and the image's own toolchains and libraries", () => {
  const root = mkdtempSync(join(tmpdir(), "pio-"));
  try {
    const put = (path: string, text: string, mode?: number) => {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), text, { mode });
    };
    put("home/.platformio/packages/toolchain/gcc", "");
    put("home/seed/.pio/libdeps/uno/Servo/Servo.h", "");
    put("work/firmware/platformio.ini", "");
    put("bin/pio", `#!/bin/sh
set -e
touch "$PLATFORMIO_CORE_DIR/platforms.lock"
test -f "$PLATFORMIO_CORE_DIR/packages/toolchain/gcc"
test -f .pio/libdeps/uno/Servo/Servo.h
touch platformio.ini
echo "pio $*"
`, 0o755);
    mkdirSync(join(root, "tmp"));
    const script = PIO_SCRIPT.replaceAll(/(?<![\w"$}])\/(tmp|work)\b/g, `${root}/$1`);
    const out = execFileSync("sh", ["-c", script], {
      encoding: "utf8",
      env: { PATH: `${root}/bin:${process.env.PATH}`, PLATFORMIO_CORE_DIR: `${root}/home/.platformio` },
    });
    expect(out).toBe("pio run -j 1\n"); // one per core would run out of memory
    expect(existsSync(join(root, "home/.platformio/platforms.lock"))).toBe(false);
    expect(existsSync(join(root, "work/firmware/.pio"))).toBe(false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
