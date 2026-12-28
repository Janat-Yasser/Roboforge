# ir

Reads a robot and works out everything that follows from it. IR means intermediate representation: the form that sits between the description and the code.

- `hardware/`: which pin goes where, buses, addresses and the power supply
- `behavior/`: turns the blocks into steps a controller can run
- `autowire.ts`: finds free pins that fit
- `sim/`: the simulator (`world.ts`), the behavior running in it (`runtime.ts`) and the challenges (`challenges.ts`)
- `templates.ts`: the example robots

Pins and addresses are worked out here, never stored. The simulator gives the same robot the same result every time.

Uses `spec`. Test it with `pnpm test packages/ir`.
