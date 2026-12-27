// Copyright (c) 2026 Janat Yasser. All rights reserved.
import { RobotsIndex } from "@/components/robots/robots-index";
import { PageHead } from "@/components/ui/page-head";
import { ROBOTS } from "@/lib/robots";

export const metadata = { title: "Example robots" };

export default function RobotsPage() {
  return (
    <div className="pb-28">
      <PageHead title="Same wheels, different ideas.">
        <p>{ROBOTS.length} finished robots on one drive base. They differ in what they sense and how they decide. Drive one, take it apart, or start your own from it.</p>
      </PageHead>
      <RobotsIndex />
    </div>
  );
}
