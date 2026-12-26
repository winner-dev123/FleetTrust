import type { ArticleCategory } from "@fleettrust/types";

import type { IconName } from "@/components/icon";

/** A line icon per topic, on the filter pills and the cover labels. */
export const TOPIC_ICONS: Readonly<Record<ArticleCategory, IconName>> = {
  maintenance: "wrench",
  safety: "shield",
  regulations: "file",
  routes: "pin",
  fuel_efficiency: "fuel",
  business: "briefcase",
  technology: "monitor",
  driver_wellbeing: "user",
  other: "message",
};

/** First letter of a name, for the small author disc. */
export const initial = (name: string): string => name.trim().charAt(0).toUpperCase() || "?";
