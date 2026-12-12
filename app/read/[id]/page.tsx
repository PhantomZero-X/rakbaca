import type { Metadata } from "next";
import { ReaderClient } from "@/components/ReaderClient";

export const metadata: Metadata = {
  title: "Reading",
  robots: { index: false, follow: false },
};

export default async function ReadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ReaderClient id={id} />;
}
