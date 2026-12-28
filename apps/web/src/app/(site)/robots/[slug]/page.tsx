// Copyright (c) 2026 Janat Yasser. All rights reserved.
import { notFound } from "next/navigation";
import { RobotView } from "@/features/robots/robot-view";
import { ROBOTS, robotBySlug } from "@/features/robots/robots";
import { currentUser } from "@/server/auth";

export function generateStaticParams() {
  return ROBOTS.map((r) => ({ slug: r.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  return { title: robotBySlug((await params).slug)?.name ?? "Robot" };
}

export default async function RobotPage({ params }: { params: Promise<{ slug: string }> }) {
  const robot = robotBySlug((await params).slug);
  if (!robot) notFound();
  const user = await currentUser().catch(() => null);
  return <RobotView robot={robot} signedIn={!!user} />;
}
