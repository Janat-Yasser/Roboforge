# worker

Takes builds from the queue and runs them: check, generate, test, compile, pack.

- `index.ts`: waits for work
- `pipeline.ts`: the steps of a build
- `sandbox.ts`: runs a step in Docker, without network
- `reporter.ts`: writes the log you see on the page
- `finish.ts`: saves the result

Without Docker, the steps that run code are skipped, and the build says so. They never run on your own machine.

Start it with `pnpm worker`, and make the sandbox images with `pnpm sandbox:build`. Uses `spec`, `codegen` and `db`. Test it with `pnpm test apps/worker`.
