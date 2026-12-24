// Copyright (c) 2026 Janat Yasser. All rights reserved.
import type { BuildStep } from "@roboforge/db";
import type { BuildReporter } from "./pipeline";

export interface LogLine {
  stream: string;
  line: string;
}

export interface ReporterSink {
  writeLogs(lines: LogLine[]): Promise<void>;
  writeSteps(steps: BuildStep[]): Promise<void>;
}

const MAX_LINE = 4000;
const BATCH = 200;

/**
 * Buffers build logs and writes them in order. A failed write (project deleted mid-build, database
 * restart) is reported but never crashes the worker, and output from user code is capped so a test
 * that prints forever cannot fill the database.
 */
export function createReporter(initial: BuildStep[], sink: ReporterSink, maxLines = 10_000): BuildReporter & { flush(): Promise<void> } {
  const steps = initial.map((s) => ({ ...s }));
  let pending: LogLine[] = [];
  let timer: NodeJS.Timeout | null = null;
  let writes: Promise<void> = Promise.resolve();
  let count = 0;

  const enqueue = (write: () => Promise<void>) => {
    writes = writes.then(write).catch((e) => console.error("[worker] could not save build progress:", (e as Error).message));
    return writes;
  };
  const flush = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    while (pending.length) {
      const batch = pending.slice(0, BATCH);
      pending = pending.slice(BATCH);
      enqueue(() => sink.writeLogs(batch));
    }
    return writes;
  };
  return {
    log(line, stream = "stdout") {
      if (stream !== "system" && ++count > maxLines) {
        if (count > maxLines + 1) return;
        line = `output truncated after ${maxLines} lines`;
        stream = "system";
      }
      // Postgres text cannot hold NUL characters.
      pending.push({ stream, line: line.replaceAll("\0", "\ufffd").slice(0, MAX_LINE) });
      if (pending.length >= BATCH) void flush();
      else timer ??= setTimeout(() => void flush(), 250);
    },
    async step(name, status, detail) {
      const s = steps.find((x) => x.name === name);
      if (s) {
        s.status = status;
        if (detail) s.detail = detail;
        else delete s.detail;
      }
      flush();
      const snapshot = structuredClone(steps);
      await enqueue(() => sink.writeSteps(snapshot));
    },
    flush,
  };
}
