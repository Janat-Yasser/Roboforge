# catalog

The real parts you can build with: pins, voltages, currents and the settings each one has.

- `controllers.ts`, `sensors.ts`, `actuators.ts`, `power.ts`: the parts
- `types.ts`: shortcuts for writing one

**To add a part**, describe it in the file it fits, then run `pnpm db:seed` so existing databases get it. If the firmware should drive it, `codegen` needs a driver too.

Uses `spec`. Its parts are tested through `codegen`: `pnpm test packages/codegen`.
