import type { ReactNode } from "react";
import CopyGuard from "@/components/CopyGuard";

/** Every Insightist page: the collection, its events and the content posts. */
export default function InsightistLayout({ children }: { children: ReactNode }) {
  return <CopyGuard>{children}</CopyGuard>;
}
