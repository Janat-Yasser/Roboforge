// Copyright (c) 2026 Janat Yasser. All rights reserved.
import type { ExampleId } from "@/lib/demo";

export interface ExampleRobot {
  /** Also the template id, so an example can be opened in the demo or started as a project. */
  slug: ExampleId;
  name: string;
  tagline: string;
  summary: string;
  /** How it decides, one step per line. */
  thinks: string[];
  /** Things to try in the simulator, with what they show. */
  tryThis: string[];
}

export const ROBOTS: ExampleRobot[] = [
  {
    slug: "obstacle-avoider",
    name: "Scout",
    tagline: "Looks ahead, turns away",
    summary: "The robot from the front page. One laser sensor looks straight ahead, and Scout turns left whenever something is closer than half a metre.",
    thinks: ["Measure the distance ahead", "Closer than 0.5 m: turn left for 400 ms", "Otherwise drive on", "Measure again, twenty times a second"],
    tryThis: [
      "Put a round obstacle slightly off its path. The one beam goes past it and Scout drives into it.",
      "Change 0.5 m to 0.2 m on the Behavior page and watch the bumps go up.",
    ],
  },
  {
    slug: "bumper-bot",
    name: "Bumble",
    tagline: "Finds walls by hitting them",
    summary: "The cheapest way to notice a wall is to touch it. Bumble has an Arduino Nano, two switches at the front corners and no distance sensor at all.",
    thinks: ["Read both bumpers", "Hit on the left: back off, then turn right", "Hit on the right: back off, then turn left", "Nothing hit: drive on"],
    tryThis: [
      "Run it next to Scout in the same room and compare the bump counters. Bumble needs the bumps.",
      "Choose the Corridor and give it two minutes. It finds the first gap, but not the second.",
    ],
  },
  {
    slug: "pathfinder",
    name: "Trident",
    tagline: "Turns to the side with more room",
    summary: "Three ultrasonic sensors, one ahead and one on each side. When the way is blocked, Trident compares left with right instead of always turning the same way.",
    thinks: ["Measure ahead, left and right", "Closer than 0.45 m ahead: turn to the side with more room", "Almost touching on one side: curve away from it", "Otherwise drive on"],
    tryThis: [
      "Choose the Corridor. Scout stays in the first section, and Trident gets through to the far end.",
      "Drag a box against one side of it and see which way it turns.",
    ],
  },
  {
    slug: "wall-follower",
    name: "Wallflower",
    tagline: "Keeps a wall on its right",
    summary: "Drives to the first wall it meets, turns, and follows it around the room at a steady distance. Useful for cleaning along edges and for simple mazes.",
    thinks: ["Drive straight until there is a wall ahead, then turn left", "Too far from the wall on the right: curve closer", "Too close: curve away", "Wall ahead again: turn left"],
    tryThis: [
      "Push a box against the wall while it drives. It goes around the box and finds the wall again.",
      "Mount the side sensor on the left instead, and it stops following and starts bumping.",
    ],
  },
];

export const robotBySlug = (slug: string) => ROBOTS.find((r) => r.slug === slug);
