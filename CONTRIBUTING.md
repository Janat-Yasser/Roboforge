# Where things live

One folder per module, one branch per change.

## The modules

| Module | What it does | Uses |
|---|---|---|
| [spec](packages/spec/README.md) | The description of a robot, and the commands that change it | nothing |
| [catalog](packages/catalog/README.md) | The library of real parts | spec |
| [ir](packages/ir/README.md) | Works out pins, buses, power and behavior. Also the simulator | spec |
| [validation](packages/validation/README.md) | The checks that keep the smoke in | spec, ir |
| [codegen](packages/codegen/README.md) | Writes the firmware, ROS 2 packages and docs | spec, ir, validation |
| [assistant](packages/assistant/README.md) | The AI that proposes changes | spec, ir, codegen |
| [db](packages/db/README.md) | Tables, migrations and stored files | spec, catalog |
| [web](apps/web/README.md) | The site, the editors and the API | the packages above |
| [worker](apps/worker/README.md) | Builds and tests projects in a sandbox | spec, codegen, db |
| [local-db](apps/local-db/README.md) | A database for development | nothing |

Outside the modules: `infra/` has the Docker images, `e2e/` clicks through the whole product, `docs/` has the README's pictures, and `test/` keeps the modules apart.

## The rules

- A module only uses modules it lists in its `package.json`, and only through their `src/index.ts`.
- Nothing goes in a circle. If two modules need the same thing, it belongs below both.
- In the web app, a feature is one folder in `src/features/`. Shared code never depends on a feature.
- Every module has a README.

`test/modules.test.ts` checks all of this.

## Branches

`main` always works. Every change gets its own branch, named after the module or web feature it is about:

```
simulator/challenges
codegen/stm32-timers
validation/battery-rules
```

One branch does one thing, goes into `main` through one pull request, and is deleted after that.

Modules don't get permanent branches. They import each other, so a branch with only `codegen` in it could not be built or tested. If a change needs two modules, it is still one branch, named after the one it is mostly about.

## Before you open a pull request

```bash
pnpm test                 # everything
pnpm test packages/ir     # or one module
pnpm typecheck
pnpm build
```
