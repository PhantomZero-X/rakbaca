import type { Metadata } from "next";
import { LibraryClient } from "@/components/LibraryClient";

export const metadata: Metadata = {
  title: "My Books",
  description: "Your on-device RakBaca shelf: imported novels and comics, tracked titles, progress and groups.",
  robots: { index: false, follow: false },
};

export default function LibraryPage() {
  return <LibraryClient />;
}
