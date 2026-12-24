// Copyright (c) 2026 Janat Yasser. All rights reserved.
import { rule, type RuleFinding } from "../engine";

/** Identifiers that would collide with C++/Python keywords or generated names. */
const RESERVED = new Set([
  "and", "or", "not", "if", "else", "for", "while", "do", "switch", "case", "default", "break", "continue", "return",
  "class", "struct", "union", "enum", "namespace", "template", "typename", "public", "private", "protected", "virtual",
  "static", "const", "volatile", "extern", "register", "auto", "int", "float", "double", "char", "bool", "void", "long",
  "short", "signed", "unsigned", "new", "delete", "this", "true", "false", "try", "catch", "throw", "operator", "friend",
  "inline", "goto", "sizeof", "typedef", "using", "asm", "def", "lambda", "pass", "import", "from", "as", "global",
  "nonlocal", "with", "yield", "assert", "del", "in", "is", "none", "self", "robot", "hw", "behavior", "setup", "loop",
  "main", "serial", "wire", "millis", "delay",
  // C++ (including alternative operator spellings)
  "alignas", "alignof", "and_eq", "bitand", "bitor", "compl", "concept", "const_cast", "consteval", "constexpr", "constinit",
  "co_await", "co_return", "co_yield", "decltype", "dynamic_cast", "explicit", "export", "mutable", "noexcept", "not_eq",
  "nullptr", "or_eq", "reinterpret_cast", "requires", "static_assert", "static_cast", "thread_local", "typeid", "wchar_t",
  "xor", "xor_eq",
  // Python
  "async", "await", "elif", "except", "finally", "raise",
]);

/** Fields every generated Robot struct already has. */
const ROBOT_FIELDS = new Set(["outputs", "log"]);

/** NONE is the runtime's own "no state yet"; the rest are Arduino macros that would rewrite the State enum. */
const RESERVED_STATES = new Set([
  "NONE", "HIGH", "LOW", "INPUT", "OUTPUT", "INPUT_PULLUP", "INPUT_PULLDOWN", "OUTPUT_OPEN_DRAIN", "ANALOG", "PULLUP", "PULLDOWN",
  "OPEN_DRAIN", "RISING", "FALLING", "CHANGE", "ONLOW", "ONHIGH", "DEFAULT", "EXTERNAL", "INTERNAL", "INTERNAL1V1", "INTERNAL2V56",
  "DISABLED", "LSBFIRST", "MSBFIRST", "SERIAL", "DISPLAY", "PI", "HALF_PI", "TWO_PI", "EULER", "DEC", "HEX", "OCT", "BIN",
  "F", "B0", "B1", "NULL", "EOF", "ARDUINO", "ESP32", "ESP_PLATFORM", "AVR",
]);

export const configurationRules = [
  rule({
    id: "config.values",
    category: "configuration",
    severity: "error",
    description: "Component configuration values must match their declared type and range.",
    evaluate: ({ ir }) => {
      const out: RuleFinding[] = [];
      for (const rc of ir.hardware.components) {
        for (const [key, value] of Object.entries(rc.instance.config)) {
          const field = rc.def.config.find((f) => f.key === key);
          if (!field) {
            out.push({ severity: "warning", code: "CONFIG_UNKNOWN_KEY", message: `${rc.instance.name}: unknown configuration key '${key}'.`, componentIds: [rc.instance.id] });
            continue;
          }
          const numeric = ["number", "integer", "hex"].includes(field.type);
          if (numeric && typeof value !== "number") {
            out.push({ code: "CONFIG_TYPE", message: `${rc.instance.name}.${key} must be a number.`, componentIds: [rc.instance.id] });
            continue;
          }
          if (field.type === "boolean" && typeof value !== "boolean") {
            out.push({ code: "CONFIG_TYPE", message: `${rc.instance.name}.${key} must be true or false.`, componentIds: [rc.instance.id] });
            continue;
          }
          if (typeof value === "number") {
            if (field.type === "integer" && !Number.isInteger(value)) out.push({ code: "CONFIG_TYPE", message: `${rc.instance.name}.${key} must be an integer.`, componentIds: [rc.instance.id] });
            if ((field.min !== undefined && value < field.min) || (field.max !== undefined && value > field.max)) {
              out.push({ code: "CONFIG_OUT_OF_RANGE", message: `${rc.instance.name}.${key} = ${value}${field.unit ?? ""} is outside ${field.min ?? "-∞"}–${field.max ?? "∞"}${field.unit ?? ""}.`, componentIds: [rc.instance.id] });
            }
          }
          if (field.type === "enum" && field.options && !field.options.includes(value as string | number)) {
            out.push({ code: "CONFIG_INVALID_OPTION", message: `${rc.instance.name}.${key} must be one of ${field.options.join(", ")}.`, componentIds: [rc.instance.id] });
          }
        }
      }
      return out;
    },
  }),

  rule({
    id: "config.identifiers",
    category: "configuration",
    severity: "error",
    description: "Component, variable and robot names must be usable as code identifiers.",
    evaluate: ({ ir }) => {
      const out: RuleFinding[] = [];
      for (const c of ir.spec.components) {
        if (RESERVED.has(c.name) || ROBOT_FIELDS.has(c.name)) out.push({ code: "RESERVED_IDENTIFIER", message: `Component name '${c.name}' is reserved in generated code. Rename it.`, componentIds: [c.id] });
      }
      for (const v of ir.spec.behavior.variables) {
        if (RESERVED.has(v.name)) out.push({ code: "RESERVED_IDENTIFIER", message: `Variable name '${v.name}' is reserved in generated code.` });
        if (ir.spec.components.some((c) => c.name === v.name)) out.push({ code: "NAME_COLLISION", message: `Variable '${v.name}' has the same name as a component.` });
      }
      for (const s of ir.spec.behavior.states) {
        if (RESERVED_STATES.has(s)) out.push({ code: "RESERVED_IDENTIFIER", message: `State name '${s}' is reserved in generated code. Rename it (for example ${s}_STATE).` });
      }
      for (const n of ir.spec.behavior.nodes) {
        if (n.kind === "function" && RESERVED.has(n.params.name)) {
          out.push({ code: "RESERVED_IDENTIFIER", message: `Function name '${n.params.name}' is reserved in generated code. Rename it.`, nodeIds: [n.id] });
        }
      }
      const robot = ir.spec.robot.name;
      if (RESERVED.has(robot)) out.push({ code: "RESERVED_IDENTIFIER", message: `Robot name '${robot}' is reserved.` });
      if (ir.spec.targets.ros2.enabled && !/^[a-z]/.test(robot)) {
        out.push({ code: "ROS_PACKAGE_NAME", message: `Robot name '${robot}' must start with a letter: it names the ROS 2 packages, and colcon rejects a leading underscore.` });
      }
      return out;
    },
  }),

  rule({
    id: "config.targets",
    category: "configuration",
    severity: "warning",
    description: "Enabled targets must make sense for the selected hardware.",
    evaluate: ({ ir }) => {
      const out: RuleFinding[] = [];
      const t = ir.spec.targets;
      const ctrl = ir.hardware.controller;
      if (!t.firmware.enabled && !t.ros2.enabled) out.push({ code: "NO_TARGETS", message: "No code-generation target is enabled." });
      if (t.firmware.enabled && ctrl?.def.controller?.platform === "linux") {
        out.push({
          severity: "info",
          code: "FIRMWARE_ON_LINUX",
          message: `${ctrl.instance.name} runs Linux; firmware generation is skipped. Enable ROS 2 for the host software.`,
          componentIds: [ctrl.instance.id],
        });
      }
      const drive = ir.spec.robot.drive;
      if (drive) {
        for (const id of [...drive.leftMotors, ...drive.rightMotors]) {
          const rc = ir.hardware.byId.get(id);
          if (!rc?.def.motor) out.push({ severity: "error", code: "DRIVE_NOT_A_MOTOR", message: `Drive configuration references '${rc?.instance.name ?? id}', which is not a motor.` });
        }
        for (const id of drive.leftMotors.filter((m) => drive.rightMotors.includes(m))) {
          out.push({ severity: "error", code: "DRIVE_MOTOR_BOTH_SIDES", message: `'${ir.hardware.byId.get(id)?.instance.name ?? id}' is set as both a left and a right motor.`, componentIds: [id] });
        }
      } else if (t.ros2.enabled && ir.hardware.components.filter((c) => c.def.motor).length >= 2) {
        out.push({ severity: "info", code: "DRIVE_UNDEFINED", message: "Define left/right motors on the Robot page to generate /cmd_vel handling and wheel joints." });
      }
      return out;
    },
  }),
];
