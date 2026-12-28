# spec

What a robot is: its parts, wires and behavior, in one document. Everything else starts from it.

- `schema.ts`: the robot itself, checked with zod
- `component.ts`: what a part in the library looks like
- `behavior.ts`: the behavior blocks and their connections
- `commands.ts`: the only way to change a robot, for the editors and the AI alike
- `yaml.ts`: to and from `robot.yaml`
- `diagnostics.ts`: the shape of an error or a warning

Uses no other module, and should stay that way.

Test it with `pnpm test packages/spec`.
