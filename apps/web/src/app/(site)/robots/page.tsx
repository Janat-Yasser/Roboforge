// Copyright (c) 2026 Janat Yasser. All rights reserved.
import { RobotsIndex } from "@/features/robots/robots-index";
import { ROBOTS } from "@/features/robots/robots";
import { traceOf } from "@/features/robots/traces";

export const metadata = { title: "Example robots" };

export default function RobotsPage() {
  return (
    <div className="pb-28">
      <RobotsIndex traces={Object.fromEntries(ROBOTS.map((r) => [r.slug, traceOf(r.slug)]))} />
    </div>
  );
}
