<p align="center">
  <a href="https://janat-yasser.github.io/Roboforge/demo/simulate/">
  <picture>
    <source media="(max-width: 640px)" srcset="docs/pictures/hero-phone.svg">
    <img src="docs/pictures/hero.svg" width="880" alt="Crash it here first. A yellow test track seen from above, with black and yellow striped walls. The big black words are the obstacle. A small round robot drives a full lap around them, measuring the way ahead with a red beam. One lap: 12.4 metres, 4 bumps. RoboForge: design a robot, test it on screen, and get its code.">
  </picture>
  </a>
</p>

<p align="center">
  <a href="https://github.com/Janat-Yasser/Roboforge/actions/workflows/ci.yml"><img src="https://github.com/Janat-Yasser/Roboforge/actions/workflows/ci.yml/badge.svg" alt="Tests"></a>
  <a href="https://github.com/Janat-Yasser/Roboforge/actions/workflows/pages.yml"><img src="https://github.com/Janat-Yasser/Roboforge/actions/workflows/pages.yml/badge.svg" alt="Live demo"></a>
</p>

<p align="center">
  <a href="https://janat-yasser.github.io/Roboforge/demo/simulate/"><b>Drive it in your browser</b></a> &nbsp;&nbsp;
  <a href="#crash-it-here-first">The simulator</a> &nbsp;&nbsp;
  <a href="#keep-the-smoke-in">The checks</a> &nbsp;&nbsp;
  <a href="#one-robot-55-files">The code</a> &nbsp;&nbsp;
  <a href="#run-it-yourself">Run it yourself</a>
</p>

RoboForge is a workshop for robots. You describe a robot once: its parts, its wiring and what it should do. RoboForge checks the wiring, lets you drive the robot on screen, and then writes the whole project for it, with firmware, ROS 2 packages, wiring sheets and tests.

The [live demo](https://janat-yasser.github.io/Roboforge/demo/) has a small rover ready to take apart. It needs no install and no account, and it saves nothing.

## Crash it here first

[![The rover in the simulator: it drives across a room until its sensor finds the wall, turns away, and stops when the emergency stop is pressed](docs/img/simulator.gif)](https://janat-yasser.github.io/Roboforge/demo/simulate/)

Your robot drives through a room before you've bought a single part. The simulator follows the same rules as the firmware it will get later. Sensors measure from where you mounted them, bumpers close when they touch something, and the emergency stop is a button you can hit. Drag a box in its way and see what it does.

The lap at the top of this page was driven in this simulator, with the words as the obstacle. The rover bumped into something four times, because its one sensor only looks straight ahead. That's cheaper to find out here.

## Keep the smoke in

<p align="center">
  <picture>
    <source media="(max-width: 640px)" srcset="docs/pictures/smoke-phone.svg">
    <img src="docs/pictures/smoke.svg" width="880" alt="Keep the smoke in. A distance sensor gets its power from a 5 volt supply, and a puff of smoke rises from the controller pin it talks to. RoboForge says: front_tof.SDA drives 5 V into mcu.GPIO21, which tolerates 3.6 V. Power front_tof.VIN from 3.3 V or add a level shifter. Then the wire moves over to 3.3 volts, the smoke is gone, and there are no errors.">
  </picture>
</p>

Engineers joke that electronics run on smoke, because once it gets out they stop working. While you wire, more than 40 checks look for the ways to let it out: too much voltage on a pin, two parts on one address, a missing ground, a battery that can't keep up. The message in the picture is what RoboForge really says about that wire.

The library has 38 real parts to pick from. You can draw every wire yourself, or press **Auto-wire** and let it find free pins that fit.

| The wiring, with its pin table and power budget | What the robot does, as blocks |
|---|---|
| ![The wiring canvas: controller, motor driver, sensor and battery, with every pin in a table and the load on each supply](docs/img/wiring.png) | ![The behavior of the rover as blocks: read the sensor, compare the distance, then turn away or drive on](docs/img/behavior.png) |

## One robot, 55 files

<p align="center">
  <picture>
    <source media="(max-width: 640px)" srcset="docs/pictures/files-phone.svg">
    <img src="docs/pictures/files.svg" width="880" alt="One robot. 55 files. The files made for the demo rover, drawn as the parts of a model kit still in their plastic frames. Firmware: 22 files, C++ for the ESP32, with its own tests. ROS 2: 18 files, three packages, with tests and a robot model. The rest: 15 files, wiring, pins, parts list, Docker, CI. Together 3,712 lines. One part is white: robot.yaml, the description all the others are made from.">
  </picture>
</p>

This is everything you get for the demo rover, and it's yours to keep: a normal project, ready for Git, that builds without RoboForge. The firmware can target ESP32, Arduino or STM32. When you change the robot, the files are written again, but the parts you wrote yourself stay.

## What it can't do

- **It doesn't flash the board.** You get the code, and you upload it with PlatformIO.
- **The simulator is flat and simple.** Wheels don't slip, LiDAR is cut down to two values, and tilt always reads 0.
- **Not every part has firmware.** LiDAR, for example, only works on the ROS 2 side.
- **ROS 2 and the firmware don't talk to each other yet.** A micro-ROS bridge is planned.

## Run it yourself

The demo has the editors, the checks, the simulator and the generated code. Accounts, saved projects, builds and the AI assistant need the full app: Node 22+, pnpm 10, and Docker if you want builds to run the tests.

```bash
pnpm install
pnpm db:local         # a database without installing one; leave it running
pnpm db:setup         # in a second terminal: tables and the parts library
pnpm dev              # http://localhost:3000
```

<details>
<summary><b>Other databases, the build worker, Windows</b></summary>

<br>

| Option | Command | Notes |
|---|---|---|
| Embedded (no install) | `pnpm db:local` — leave it running | PGlite: real Postgres compiled to WebAssembly, data in `.data/pglite`. Single developer. |
| Docker | `pnpm db:up` | Postgres 16 container |
| Native PostgreSQL | create role/db `roboforge` / `roboforge` | e.g. `psql -U postgres -c "CREATE USER roboforge WITH PASSWORD 'roboforge' CREATEDB;"` then `psql -U postgres -c "CREATE DATABASE roboforge OWNER roboforge;"` |

All options listen on `localhost:5432`, which is the default `DATABASE_URL`
(`postgresql://roboforge:roboforge@localhost:5432/roboforge`).

```bash
pnpm install
pnpm db:setup         # migrations + component library (run once, and again after pulling new parts or migrations)
pnpm dev              # http://localhost:3000
pnpm worker           # optional, third terminal: build worker
pnpm sandbox:build    # optional, needs Docker: sandbox image so builds run the generated tests
```

Without Docker, the worker still validates, generates and packages builds. The steps that test and compile are reported as *skipped*, and never run on your own machine.

**Windows PowerShell 5** doesn't accept `&&`, so run commands one per line. Set variables with `$env:DATABASE_URL = "..."` and `$env:ANTHROPIC_API_KEY = "..."`.

Or run everything with `docker compose up` (Postgres, web and worker; see the notes in `docker-compose.yml`).

</details>

## Under the hood

```
Robot Specification (robot.yaml)  →  Robot IR  →  Validation  →  Code generators  →  Tests / Docs / Export
        ▲         ▲         ▲                                         ESP32 · AVR · STM32 · ROS 2
 Hardware · Wiring · Behavior editors · YAML · AI assistant   (all through the same typed commands)
```

Every editor, and the AI assistant too, changes the robot through the same set of commands. That's why every change can be undone, checked and drawn the same way. **[ARCHITECTURE.md](ARCHITECTURE.md)** has the whole design, and **[CONTRIBUTING.md](CONTRIBUTING.md)** shows which folder does what.

<details>
<summary><b>Everything that works, step by step</b></summary>

<br>

The whole path is tested through the real interface by `e2e/v1-flow.mjs`.

1. Create a project (blank or from the *differential-drive obstacle avoider* template).
2. Add an ESP32, two DC motors, a TB6612FNG driver, a VL53L0X distance sensor, battery, buck, e-stop.
   The library has 38 real parts: ESP32, Arduino Uno / Nano / Mega, STM32 Nucleo and Raspberry Pi 4;
   TT, N20, 25 mm and hub motors; TB6612FNG, L298N and CAN BLDC drivers; ToF, ultrasonic (incl.
   waterproof and 3.3 V types), IR, IMU and LiDAR sensors; servos; LiPo and Li-ion packs; buck and LDO
   regulators; e-stop, bumper and touch inputs.
3. Wire pins on the canvas (drag pin → pin) or use **Auto-wire** (compatible supply, free capable pins,
   shared I²C bus, free driver channel; avoids flash/strapping/console pins).
4. Live validation: 40+ checks across electrical, power, pins, buses, hardware, software, safety and
   configuration — e.g. *"range_sensor.SDA drives 5 V into mcu.GPIO21, which tolerates 3.6 V"*, duplicate
   I²C addresses / CAN ids, pin conflicts, missing ground, regulator dropout, power budget,
   *"Motor controller … requires 20 V–28 V"*.
5. Build behavior in the node editor (events, sensors, actuators, condition, wait, sequence, parallel,
   variables, states, user functions, e-stop). It compiles to a non-blocking fiber state machine.
6. **Simulate** → run the behavior on a top-down 2D rover before building it. It uses the same runtime
   rules as the generated firmware (fibers, non-blocking waits, states, e-stop latch). Distance sensors
   are ray-cast from their mount pose, bumpers close on contact, the e-stop is a button. Drag boxes into
   its path, change the arena, run at 1–4×, and watch variables, motor commands and active nodes live
   (covered by `packages/ir/test/sim.test.ts`).
7. **Generate** → inspect in Monaco (generated files read-only, `ROBOFORGE:USER` regions preserved, orphaned user code moved to `recovered/`,
   *take ownership* to eject a file). Project-wide search, build errors as editor markers.
8. **Build** → a worker validates, materializes and runs the generated firmware unit tests and ROS 2
   behavior tests inside a network-less, read-only, unprivileged container; artifacts are downloadable.
9. **Export** → a zip of the complete repository.

There are four example robots to start from or to open in the demo (`/robots`). A project also has a **Power** page
(battery life under load, what hangs on each supply) and a **Parts list** with a CSV download. Projects can be
duplicated with their code, and moved between accounts as a single `robot.yaml`. Outside a project there are a part
comparison (`/parts/compare`), challenges for the simulator (`/challenges`), calculators (`/tools`) and a list of all validation rules (`/checks`).

Every change is a numbered revision, with history and restore. The AI assistant is optional (`ANTHROPIC_API_KEY`). It edits the robot only through typed tools, and returns a proposal you apply or throw away.

</details>

<details>
<summary><b>Which parts have firmware</b></summary>

<br>

- DC motors on an H-bridge, CAN BLDC motors (ESP32 TWAI, ODrive CANSimple framing) and hobby servos
- VL53L0X, HC-SR04, Sharp IR, MPU-6050 and BNO08x sensors, and switches
- Compiling needs the `roboforge/sandbox-pio` image, which has the toolchains and driver libraries in it. Build it with `WITH_PIO=1 pnpm sandbox:build` (about 10 GB on disk). Without it, that step is reported as *skipped*.
- In the simulator, motors answer with a short delay, and your own functions always succeed.

</details>

<details>
<summary><b>Tests</b></summary>

<br>

```bash
pnpm test        # unit/integration tests: commands, IR, simulator, validation rules, code generation,
                 # merge/ownership, assistant tool loop, build pipeline, and
                 # random behavior graphs run through simulator, C++ and Python to prove they agree.
                 # When g++ (and Unity via UNITY_SRC) / pytest are present, generated firmware is
                 # compiled with -Wall -Wextra -Werror and its tests run; generated Python tests run too.
pnpm typecheck
pnpm e2e         # full UI flow against a running server (Playwright)
```

</details>

<details>
<summary><b>Repository</b></summary>

<br>

| Path | What |
|---|---|
| `packages/spec` | Robot Specification + component-definition schemas (zod), commands, YAML |
| `packages/catalog` | Built-in component library (38 parts) |
| `packages/ir` | Spec → IR: nets, pin assignments, buses, power tree, motor bindings; behavior compiler; auto-wiring; templates; 2D simulator (`src/sim`) |
| `packages/validation` | Rule registry and rule sets |
| `packages/codegen` | Target plugins (project, firmware, ROS 2), ownership-aware merge, export |
| `packages/assistant` | AI agent over spec commands (proposal mode) |
| `packages/db` | Drizzle schema, migrations, seed, object storage |
| `apps/web` | Next.js IDE + API |
| `apps/worker` | Build worker + Docker sandbox |
| `infra/sandbox` | Sandbox images |
| `e2e` | End-to-end UI flow |

The static demo is built by `apps/web/scripts/build-static.mjs`. The pictures on this page are drawn by `docs/draw/draw.mjs`, from a lap, a file list and an error message that `docs/draw/data/run.ts` gets out of RoboForge itself.

</details>

<details>
<summary><b>Security</b></summary>

<br>

- Passwords: scrypt. Sessions: random tokens, stored hashed, httpOnly cookies.
- Every project, file and build route is scoped to the signed-in user.
- Rate limits (in-memory, per instance): sign-in 10 / 15 min per IP and 5 failures per email, sign-up 5 / hour per IP, AI assistant 30 / hour per user (`ASSISTANT_HOURLY_LIMIT`), builds 60 / hour per user (`BUILD_HOURLY_LIMIT`). Behind more than one reverse proxy, set `TRUSTED_PROXY_HOPS`.
- Builds run in a container with no network, a read-only root, all capabilities dropped, a non-root user, and CPU, memory, PID and time limits.

</details>

© 2026 Janat Yasser. All rights reserved. See [LICENSE](LICENSE).
