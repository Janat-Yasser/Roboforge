# web

The site, the editors and the API, in Next.js.

| Folder in `src/` | What goes there |
|---|---|
| `app/` | Pages and API routes. Thin: they put features together |
| `features/` | One folder per feature, with its components and logic |
| `components/` | Pieces any feature can use: buttons, header, theme |
| `lib/` | Shared code without a face: the project store, API calls |
| `server/` | Only runs on the server: accounts, projects, builds |

## Features

**The workspace**

| Feature | What it is |
|---|---|
| `ide` | The frame around every editor: navigation, checks bar, assistant |
| `hardware` | The canvas for parts and wires, and the parts list |
| `power` | The power budget |
| `behavior` | The block editor |
| `simulator` | Driving the robot on screen |
| `code` | Reading and editing the generated code |

**The site**

| Feature | What it is |
|---|---|
| `landing` | The front page |
| `robots` | The example robots |
| `challenges` | Jobs for a robot in the simulator, and your best results |
| `parts` | The parts library and comparing parts |
| `calculators` | Small sums, such as battery life |
| `checks` | Wiring mistakes, and what RoboForge says about them |
| `courses` | The course, with its lessons in `content/` |
| `learn` | The tutorials |
| `auth` | Signing up and logging in |

**Used by both**

| Feature | What it is |
|---|---|
| `robot3d` | The robot in 3D |
| `studio` | The stage the robot stands on, with its facts |
| `illustrations` | The moving drawings |

Inside a feature, import with `./`. From anywhere else, use `@/features/<name>/<file>`.

Test it with `pnpm test apps/web`.
