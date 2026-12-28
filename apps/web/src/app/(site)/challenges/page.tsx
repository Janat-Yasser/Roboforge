// Copyright (c) 2026 Janat Yasser. All rights reserved.
import { buildRobotIR, CHALLENGES, notAllowed } from "@roboforge/ir";
import { ChallengeList } from "@/features/challenges/challenge-list";
import { PageHead } from "@/components/ui/page-head";
import { builtinCatalog, demoSpec } from "@/lib/demo";
import { ROBOTS } from "@/features/robots/robots";

export const metadata = { title: "Challenges" };

export default function ChallengesPage() {
  const robots = ROBOTS.map((r) => ({ slug: r.slug, name: r.name, ir: buildRobotIR(demoSpec(r.slug), builtinCatalog()) }));
  const entrants = Object.fromEntries(CHALLENGES.map((c) => [c.id, robots.filter((r) => !notAllowed(c, r.ir)).map(({ slug, name }) => ({ slug, name }))]));
  return (
    <div className="pb-28">
      <PageHead title="Prove it.">
        <p>Seven jobs for a robot, easiest first. Send in one of the examples, or change it until it wins. The last one beats all of them as they come.</p>
      </PageHead>
      <ChallengeList entrants={entrants} />
    </div>
  );
}
