// Copyright (c) 2026 Janat Yasser. All rights reserved.
import { Calculators } from "@/features/calculators/calculators";
import { PageHead } from "@/components/ui/page-head";

export const metadata = { title: "Calculators" };

export default function ToolsPage() {
  return (
    <div className="pb-28">
      <PageHead title="Sums you would do on the back of a box.">
        <p>Battery life, speed, resistors and motor drivers, with the numbers of real parts filled in. Inside a project, RoboForge does these for the whole robot.</p>
      </PageHead>
      <Calculators />
    </div>
  );
}
