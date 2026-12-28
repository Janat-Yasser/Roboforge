# codegen

Writes the project: firmware, ROS 2 packages, tests, wiring sheets and the parts list.

- `pipeline.ts`: check the robot, then generate
- `registry.ts`: the list of targets
- `targets/firmware/`: C++ for ESP32, Arduino and STM32
- `targets/ros2/`: the ROS 2 packages
- `targets/common/`: what every project gets
- `merge.ts`: writes the files again without losing what you wrote yourself
- `export.ts`: the project as a zip

**To add a target**, implement `TargetGenerator` and register it in `registry.ts`.

Uses `spec`, `ir` and `validation`. Test it with `pnpm test packages/codegen`.
