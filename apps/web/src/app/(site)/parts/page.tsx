// Copyright (c) 2026 Janat Yasser. All rights reserved.
import Link from "next/link";
import { PartsGallery } from "@/components/parts/parts-gallery";
import { PageHead } from "@/components/ui/page-head";
import { publicParts } from "@/server/services/public-catalog";

export const metadata = { title: "Parts library" };

export default async function PartsPage() {
  const parts = (await publicParts()).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div className="pb-28">
      <PageHead title="Parts with their datasheets memorised.">
        <p>{parts.length} real boards, motors, sensors and batteries. Supply range, current, pins and bus addresses are what the design checks run on.</p>
        <p className="mt-3"><Link href="/parts/compare" className="link-line text-fg">Compare parts side by side</Link></p>
      </PageHead>
      <PartsGallery parts={parts} />
    </div>
  );
}
