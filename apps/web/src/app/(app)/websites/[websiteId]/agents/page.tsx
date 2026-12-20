"use client";
import { use } from "react";
import { AgentsView } from "@/components/website/AgentsView";
export default function Page({ params }: { params: Promise<{ websiteId: string }> }) {
  const { websiteId } = use(params);
  return <AgentsView websiteId={websiteId} />;
}
