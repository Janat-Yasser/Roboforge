// Copyright (c) 2026 Janat Yasser. All rights reserved.
import { Suspense } from "react";
import { ComparePartsView } from "@/components/parts/compare-parts";
import { PageHead } from "@/components/ui/page-head";
import { publicParts } from "@/server/services/public-catalog";

export const metadata = { title: "Compare parts" };

export default async function ComparePage() {
  const parts = (await publicParts()).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div className="pb-28">
      <PageHead title="Which one, then?">
        <p>Put up to four parts next to each other. Where they agree the numbers step back, so the differences stand out.</p>
      </PageHead>
      <Suspense><ComparePartsView parts={parts} /></Suspense>
    </div>
  );
}
