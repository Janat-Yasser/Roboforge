// Copyright (c) 2026 Janat Yasser. All rights reserved.
import {
  applyCommands,
  createEmptySpec,
  newId,
  type BehaviorNode,
  type Catalog,
  type Command,
  type RobotSpec,
} from "@roboforge/spec";
import { planAutoWire } from "./autowire";

export const TEMPLATE_IDS = ["blank", "obstacle-avoider", "bumper-bot", "pathfinder", "wall-follower"] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];

export const TEMPLATES: { id: TemplateId; title: string; description: string }[] = [
  { id: "blank", title: "Blank robot", description: "Empty specification." },
  {
    id: "obstacle-avoider",
    title: "Differential-drive obstacle avoider",
    description: "ESP32, TB6612FNG, two DC gearmotors, VL53L0X ToF, 2S LiPo + 5 V buck, e-stop, and an obstacle-avoidance behavior.",
  },
  {
    id: "bumper-bot",
    title: "Bumper bot",
    description: "Arduino Nano and two microswitch bumpers. Drives until it touches something, backs off and turns away from that side.",
  },
  {
    id: "pathfinder",
    title: "Three-way pathfinder",
    description: "ESP32 with ultrasonic sensors ahead, left and right. When the way is blocked, it turns to the side with more room.",
  },
  {
    id: "wall-follower",
    title: "Wall follower",
    description: "ESP32 with a laser sensor ahead and an ultrasonic one on the right. Keeps the wall beside it at about 18 cm.",
  },
];

interface Part {
  key: string;
  name: string;
  catalogId: string;
  x: number;
  y: number;
  config?: Record<string, number | string | boolean>;
  mount?: { x: number; y: number; z: number; yawDeg: number };
}

interface Recipe {
  parts: Part[];
  behavior(ids: Record<string, string>): Command[];
}

const deg = (x: number, y: number, z: number, yawDeg: number) => ({ x, y, z, yawDeg });

/** The drive base every template shares: battery, driver, two gearmotors and an e-stop. */
const base = (battery: string, controller: string, buck: boolean): Part[] => [
  { key: "battery", name: "battery", catalogId: battery, x: 40, y: 40 },
  ...(buck ? [{ key: "buck", name: "buck_5v", catalogId: "lm2596-buck", x: 40, y: 260, config: { outputVoltage: 5 } }] : []),
  { key: "mcu", name: "mcu", catalogId: controller, x: 420, y: 40 },
  { key: "driver", name: "motor_driver", catalogId: "tb6612fng-breakout", x: 860, y: 60 },
  { key: "left", name: "left_motor", catalogId: "dc-gearmotor-12v", x: 1220, y: 40, mount: deg(0, 0.09, 0.035, 0) },
  { key: "right", name: "right_motor", catalogId: "dc-gearmotor-12v", x: 1220, y: 260, mount: deg(0, -0.09, 0.035, 0) },
];
const estopPart: Part = { key: "estop", name: "estop", catalogId: "estop-button-nc", x: 40, y: 520 };

const RECIPES: Record<Exclude<TemplateId, "blank">, Recipe> = {
  "obstacle-avoider": {
    parts: [
      ...base("lipo-2s-2200", "esp32-devkitc", true),
      { key: "tof", name: "front_tof", catalogId: "vl53l0x-breakout", x: 860, y: 520, mount: deg(0.12, 0, 0.05, 0) },
      estopPart,
    ],
    behavior: (ids) => obstacleAvoidance(ids.tof!, ids.left!, ids.right!, ids.estop!),
  },
  "bumper-bot": {
    parts: [
      ...base("liion-2s-18650-2600", "arduino-nano", false),
      { key: "bumpLeft", name: "left_bumper", catalogId: "microswitch-bumper", x: 860, y: 520, mount: deg(0.12, 0.05, 0.03, 30) },
      { key: "bumpRight", name: "right_bumper", catalogId: "microswitch-bumper", x: 860, y: 680, mount: deg(0.12, -0.05, 0.03, -30) },
      estopPart,
    ],
    behavior: bumpAndTurn,
  },
  pathfinder: {
    parts: [
      ...base("lipo-2s-2200", "esp32-devkitc", true),
      { key: "front", name: "front_sonar", catalogId: "us-100", x: 860, y: 520, mount: deg(0.12, 0, 0.05, 0) },
      { key: "leftEye", name: "left_sonar", catalogId: "us-100", x: 860, y: 700, mount: deg(0.09, 0.06, 0.05, 60) },
      { key: "rightEye", name: "right_sonar", catalogId: "us-100", x: 860, y: 880, mount: deg(0.09, -0.06, 0.05, -60) },
      estopPart,
    ],
    behavior: turnToOpenSide,
  },
  "wall-follower": {
    parts: [
      ...base("lipo-2s-2200", "esp32-devkitc", true),
      { key: "front", name: "front_tof", catalogId: "vl53l0x-breakout", x: 860, y: 520, mount: deg(0.12, 0, 0.05, 0) },
      { key: "side", name: "right_sonar", catalogId: "us-100", x: 860, y: 740, mount: deg(0.07, -0.07, 0.05, -90) },
      estopPart,
    ],
    behavior: followRightWall,
  },
};

/**
 * Creates a new specification from a template. Templates are built exclusively through the public
 * command API and the auto-wiring planner — the same path the editors and the AI assistant use.
 */
export function createFromTemplate(template: TemplateId, catalog: Catalog, name: string, displayName: string): RobotSpec {
  let spec = createEmptySpec(name, displayName);
  if (template === "blank") return spec;

  const ctx = { catalog };
  const { parts, behavior } = RECIPES[template];
  const ids: Record<string, string> = {};
  const add: Command[] = parts.map((p) => {
    const def = catalog.get(p.catalogId);
    if (!def) throw new Error(`Template requires catalog component '${p.catalogId}'.`);
    ids[p.key] = newId("c");
    return {
      type: "component.add",
      component: {
        id: ids[p.key]!,
        name: p.name,
        ref: { catalogId: def.id, version: def.version },
        config: p.config ?? {},
        layout: { x: p.x, y: p.y },
        ...(p.mount ? { mount: p.mount } : {}),
      },
    };
  });
  spec = applyCommands(spec, add, ctx);

  // Wire in dependency order (the order of the parts): power first, then controller, then peripherals.
  for (const { key } of parts.filter((p) => p.key !== "battery")) {
    const plan = planAutoWire(spec, catalog, ids[key]!);
    spec = applyCommands(spec, plan.commands, ctx);
  }

  return applyCommands(
    spec,
    [
      {
        type: "robot.setDrive",
        drive: { kind: "differential", leftMotors: [ids.left!], rightMotors: [ids.right!], wheelRadiusM: 0.035, trackWidthM: 0.18, maxSpeedMps: 0.5 },
      },
      { type: "targets.update", patch: { ros2Enabled: true } },
      ...behavior(ids),
    ],
    ctx,
  );
}

const node = (id: string, x: number, y: number, rest: Omit<BehaviorNode, "id" | "position">): Command => ({
  type: "behavior.node.add",
  node: { id, position: { x, y }, ...rest } as BehaviorNode,
});
/** Edges from "source.port > target" lines; the port defaults to "next". */
const wires = (...lines: string[]): Command[] =>
  lines.map((l) => {
    const [from, target] = l.split(" > ") as [string, string];
    const [source, sourcePort = "next"] = from.split(".") as [string, string?];
    return { type: "behavior.edge.add", edge: { id: `e_${source}_${sourcePort}`, source, sourcePort, target } };
  });
const read = (id: string, x: number, y: number, label: string, componentId: string, channel: string, variable: string) =>
  node(id, x, y, { kind: "sensor.read", label, params: { componentId, channel, variable } });
const wait = (id: string, x: number, y: number, ms: number) => node(id, x, y, { kind: "delay", label: `Wait ${ms} ms`, params: { ms } });
const variable = (name: string, description: string): Command => ({ type: "behavior.variable.upsert", variable: { name, initial: 0, description } });
const steer = (ids: Record<string, string>) => (id: string, x: number, y: number, label: string, left: number, right: number) =>
  node(id, x, y, { kind: "motor.set", label, params: { commands: [{ componentId: ids.left!, speed: left }, { componentId: ids.right!, speed: right }] } });

/** Shared by the templates: a sensor that fails stops the robot and is tried again, and the e-stop is logged. */
const faultAndEstop = (estopId: string, firstRead: string): Command[] => [
  node("n_fault", 560, 140, { kind: "motor.stop", label: "Sensor fault: stop", params: { componentIds: [] } }),
  wait("n_wait_fault", 560, 280, 200),
  node("n_estop", -640, 0, { kind: "event.estop", label: "E-stop pressed", params: { componentId: estopId } }),
  node("n_estop_log", -640, 140, { kind: "log", label: "Log e-stop", params: { message: "E-STOP latched - power cycle to reset" } }),
  ...wires("n_fault > n_wait_fault", `n_wait_fault > ${firstRead}`, "n_estop > n_estop_log"),
];

/** Drives until a bumper closes, backs off, then turns away from the side that was hit. */
function bumpAndTurn(ids: Record<string, string>): Command[] {
  const go = steer(ids);
  const pressed = (name: string) => ({ left: { kind: "var" as const, name }, op: "==" as const, right: { kind: "const" as const, value: 1 } });
  return [
    variable("hit_left", "1 while the left bumper is pressed"),
    variable("hit_right", "1 while the right bumper is pressed"),
    node("n_start", 0, 0, { kind: "event.start", label: "Robot Started", params: {} }),
    read("n_read_left", 0, 140, "Read left bumper", ids.bumpLeft!, "active", "hit_left"),
    read("n_read_right", 0, 280, "Read right bumper", ids.bumpRight!, "active", "hit_right"),
    node("n_is_left", 0, 420, { kind: "condition", label: "Hit on the left?", params: pressed("hit_left") }),
    node("n_is_right", 220, 560, { kind: "condition", label: "Hit on the right?", params: pressed("hit_right") }),
    go("n_back_left", -300, 560, "Back off", -0.4, -0.4),
    wait("n_wait_back_left", -300, 700, 400),
    go("n_turn_right", -300, 840, "Turn right", 0.35, -0.35),
    wait("n_wait_turn_right", -300, 980, 450),
    go("n_back_right", 60, 700, "Back off", -0.4, -0.4),
    wait("n_wait_back_right", 60, 840, 400),
    go("n_turn_left", 60, 980, "Turn left", -0.35, 0.35),
    wait("n_wait_turn_left", 60, 1120, 550),
    go("n_drive", 420, 700, "Drive forward", 0.4, 0.4),
    wait("n_wait_drive", 420, 840, 20),
    ...wires(
      "n_start > n_read_left",
      "n_read_left > n_read_right",
      "n_read_left.error > n_fault",
      "n_read_right > n_is_left",
      "n_read_right.error > n_fault",
      "n_is_left.true > n_back_left",
      "n_is_left.false > n_is_right",
      "n_back_left > n_wait_back_left",
      "n_wait_back_left > n_turn_right",
      "n_turn_right > n_wait_turn_right",
      "n_wait_turn_right > n_read_left",
      "n_is_right.true > n_back_right",
      "n_is_right.false > n_drive",
      "n_back_right > n_wait_back_right",
      "n_wait_back_right > n_turn_left",
      "n_turn_left > n_wait_turn_left",
      "n_wait_turn_left > n_read_left",
      "n_drive > n_wait_drive",
      "n_wait_drive > n_read_left",
    ),
    ...faultAndEstop(ids.estop!, "n_read_left"),
  ].sort(nodesFirst);
}

/** Drives while the way is clear. Blocked ahead: turns to the side with more room. Touching distance on one side: curves away from it. */
function turnToOpenSide(ids: Record<string, string>): Command[] {
  const go = steer(ids);
  const closer = (id: string, x: number, y: number, name: string, m: number) => node(id, x, y, { kind: "condition", label: `${name} < ${m} m?`, params: { left: { kind: "var", name }, op: "<", right: { kind: "const", value: m } } });
  return [
    variable("front", "Distance ahead in metres"),
    variable("left_room", "Distance on the left in metres"),
    variable("right_room", "Distance on the right in metres"),
    node("n_start", 0, 0, { kind: "event.start", label: "Robot Started", params: {} }),
    read("n_read_front", 0, 140, "Look ahead", ids.front!, "distance_m", "front"),
    read("n_read_left", 0, 280, "Look left", ids.leftEye!, "distance_m", "left_room"),
    read("n_read_right", 0, 420, "Look right", ids.rightEye!, "distance_m", "right_room"),
    closer("n_blocked", 0, 560, "front", 0.45),
    // The front beam looks past things the robot touches with a corner.
    closer("n_near_left", 260, 700, "left_room", 0.15),
    closer("n_near_right", 260, 840, "right_room", 0.15),
    node("n_compare", -220, 700, { kind: "condition", label: "More room on the left?", params: { left: { kind: "var", name: "left_room" }, op: ">", right: { kind: "var", name: "right_room" } } }),
    go("n_turn_left", -400, 980, "Turn left", -0.35, 0.35),
    wait("n_wait_left", -400, 1120, 500),
    go("n_turn_right", -40, 980, "Turn right", 0.35, -0.35),
    wait("n_wait_right", -40, 1120, 500),
    // Curves keep it moving: turning on the spot, it would swing between the two sides of a narrow gap.
    go("n_veer_right", 560, 700, "Curve right", 0.45, 0.2),
    go("n_veer_left", 560, 840, "Curve left", 0.2, 0.45),
    // Keep turning the same way until there is room ahead; choosing again each time would dither in corners.
    read("n_recheck_left", -400, 1260, "Look ahead again", ids.front!, "distance_m", "front"),
    closer("n_still_left", -400, 1400, "front", 0.45),
    read("n_recheck_right", -40, 1260, "Look ahead again", ids.front!, "distance_m", "front"),
    closer("n_still_right", -40, 1400, "front", 0.45),
    go("n_drive", 320, 980, "Drive forward", 0.45, 0.45),
    wait("n_wait_drive", 320, 1120, 50),
    ...wires(
      "n_start > n_read_front",
      "n_read_front > n_read_left",
      "n_read_front.error > n_fault",
      "n_read_left > n_read_right",
      "n_read_left.error > n_fault",
      "n_read_right > n_blocked",
      "n_read_right.error > n_fault",
      "n_blocked.true > n_compare",
      "n_blocked.false > n_near_left",
      "n_near_left.true > n_veer_right",
      "n_near_left.false > n_near_right",
      "n_veer_right > n_wait_drive",
      "n_veer_left > n_wait_drive",
      "n_near_right.true > n_veer_left",
      "n_near_right.false > n_drive",
      "n_compare.true > n_turn_left",
      "n_compare.false > n_turn_right",
      "n_turn_left > n_wait_left",
      "n_wait_left > n_recheck_left",
      "n_recheck_left > n_still_left",
      "n_recheck_left.error > n_fault",
      "n_still_left.true > n_turn_left",
      "n_still_left.false > n_read_front",
      "n_turn_right > n_wait_right",
      "n_wait_right > n_recheck_right",
      "n_recheck_right > n_still_right",
      "n_recheck_right.error > n_fault",
      "n_still_right.true > n_turn_right",
      "n_still_right.false > n_read_front",
      "n_drive > n_wait_drive",
      "n_wait_drive > n_read_front",
    ),
    ...faultAndEstop(ids.estop!, "n_read_front"),
  ].sort(nodesFirst);
}

/** Drives straight to the first wall, turns left there, then steers gently to keep the wall on its right. */
function followRightWall(ids: Record<string, string>): Command[] {
  const go = steer(ids);
  const than = (name: string, op: "<" | ">" | "==", value: number) => ({ left: { kind: "var" as const, name }, op, right: { kind: "const" as const, value } });
  return [
    variable("front", "Distance ahead in metres"),
    variable("wall", "Distance to the wall on the right in metres"),
    variable("found", "0 until the robot has met its first wall"),
    node("n_start", 0, 0, { kind: "event.start", label: "Robot Started", params: {} }),
    read("n_read_front", 0, 140, "Look ahead", ids.front!, "distance_m", "front"),
    read("n_read_wall", 0, 280, "Measure the wall", ids.side!, "distance_m", "wall"),
    node("n_corner", 0, 420, { kind: "condition", label: "front < 0.35 m?", params: than("front", "<", 0.35) }),
    node("n_found", -300, 560, { kind: "variable.set", label: "Found a wall", params: { variable: "found", op: "set", value: { kind: "const", value: 1 } } }),
    go("n_turn_left", -300, 700, "Turn left", -0.3, 0.3),
    wait("n_wait_turn", -300, 840, 150),
    node("n_searching", 420, 420, { kind: "condition", label: "Still searching?", params: than("found", "==", 0) }),
    node("n_far", 160, 560, { kind: "condition", label: "wall > 0.21 m?", params: than("wall", ">", 0.21) }),
    go("n_closer", -40, 700, "Curve closer", 0.4, 0.22),
    node("n_near", 340, 700, { kind: "condition", label: "wall < 0.14 m?", params: than("wall", "<", 0.14) }),
    go("n_away", 180, 840, "Curve away", 0.22, 0.4),
    go("n_straight", 500, 840, "Straight on", 0.4, 0.4),
    wait("n_wait", 180, 1000, 50),
    ...wires(
      "n_start > n_read_front",
      "n_read_front > n_read_wall",
      "n_read_front.error > n_fault",
      "n_read_wall > n_corner",
      "n_read_wall.error > n_fault",
      "n_corner.true > n_found",
      "n_corner.false > n_searching",
      "n_found > n_turn_left",
      "n_searching.true > n_straight",
      "n_searching.false > n_far",
      "n_turn_left > n_wait_turn",
      "n_wait_turn > n_read_front",
      "n_far.true > n_closer",
      "n_far.false > n_near",
      "n_near.true > n_away",
      "n_near.false > n_straight",
      "n_closer > n_wait",
      "n_away > n_wait",
      "n_straight > n_wait",
      "n_wait > n_read_front",
    ),
    ...faultAndEstop(ids.estop!, "n_read_front"),
  ].sort(nodesFirst);
}

/** Edges can only be added once both of their nodes exist. */
const nodesFirst = (a: Command, b: Command) => Number(a.type === "behavior.edge.add") - Number(b.type === "behavior.edge.add");

/** The canonical obstacle-avoidance behavior (also used by tests and docs). */
export function obstacleAvoidance(tofId: string, leftId: string, rightId: string, estopId?: string): Command[] {
  const n = (id: string, x: number, y: number, rest: Omit<BehaviorNode, "id" | "position">): Command => ({
    type: "behavior.node.add",
    node: { id, position: { x, y }, ...rest } as BehaviorNode,
  });
  const e = (source: string, sourcePort: string, target: string): Command => ({
    type: "behavior.edge.add",
    edge: { id: `e_${source}_${sourcePort}`, source, sourcePort, target },
  });
  const cmds: Command[] = [
    { type: "behavior.variable.upsert", variable: { name: "distance", initial: 0, description: "Front distance in metres" } },
    n("n_start", 0, 0, { kind: "event.start", label: "Robot Started", params: {} }),
    n("n_read", 0, 140, { kind: "sensor.read", label: "Read front ToF", params: { componentId: tofId, channel: "distance_m", variable: "distance" } }),
    n("n_check", 0, 300, {
      kind: "condition",
      label: "distance < 0.5 m?",
      params: { left: { kind: "var", name: "distance" }, op: "<", right: { kind: "const", value: 0.5 } },
    }),
    n("n_turn", -220, 460, {
      kind: "motor.set",
      label: "Turn away",
      params: { commands: [{ componentId: leftId, speed: -0.35 }, { componentId: rightId, speed: 0.35 }] },
    }),
    n("n_wait_turn", -220, 600, { kind: "delay", label: "Wait 400 ms", params: { ms: 400 } }),
    n("n_drive", 220, 460, {
      kind: "motor.set",
      label: "Drive forward",
      params: { commands: [{ componentId: leftId, speed: 0.4 }, { componentId: rightId, speed: 0.4 }] },
    }),
    n("n_wait_drive", 220, 600, { kind: "delay", label: "Wait 50 ms", params: { ms: 50 } }),
    n("n_read_fail", 360, 140, { kind: "motor.stop", label: "Sensor fault: stop", params: { componentIds: [] } }),
    n("n_wait_fail", 360, 280, { kind: "delay", label: "Retry in 200 ms", params: { ms: 200 } }),
    e("n_start", "next", "n_read"),
    e("n_read", "next", "n_check"),
    e("n_read", "error", "n_read_fail"),
    e("n_read_fail", "next", "n_wait_fail"),
    e("n_wait_fail", "next", "n_read"),
    e("n_check", "true", "n_turn"),
    e("n_check", "false", "n_drive"),
    e("n_turn", "next", "n_wait_turn"),
    e("n_wait_turn", "next", "n_read"),
    e("n_drive", "next", "n_wait_drive"),
    e("n_wait_drive", "next", "n_read"),
  ];
  if (estopId) {
    cmds.push(
      n("n_estop", -440, 0, { kind: "event.estop", label: "E-stop pressed", params: { componentId: estopId } }),
      n("n_estop_log", -440, 140, { kind: "log", label: "Log e-stop", params: { message: "E-STOP latched - power cycle to reset" } }),
      e("n_estop", "next", "n_estop_log"),
    );
  }
  return cmds;
}
