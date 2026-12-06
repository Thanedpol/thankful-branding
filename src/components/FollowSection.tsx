"use client";

import { useT } from "@/components/providers/AppProvider";
import FollowLinks from "./FollowLinks";

/** Home page "ช่องทางติดตาม": the follow buttons, with no panel behind them. */
export default function FollowSection() {
  const t = useT();
  return (
    <section id="follow" aria-labelledby="follow-heading" className="section-pad scroll-mt-20 !pt-0">
      <p className="eyebrow">{t("follow.eyebrow")}</p>
      <h2 id="follow-heading" className="font-display text-2xl font-bold text-ink md:text-3xl">
        {t("follow.heading")}
      </h2>
      <p className="mt-3 max-w-3xl leading-relaxed text-muted">{t("follow.sub")}</p>
      <FollowLinks className="mt-6" columns="sm:grid-cols-2 lg:grid-cols-3" />
    </section>
  );
}
