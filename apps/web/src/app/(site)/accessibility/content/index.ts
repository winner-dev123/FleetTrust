import type { Locale } from "@fleettrust/types";
import type { Metadata } from "next";
import type { ComponentType } from "react";

import * as en from "./en";
import * as es from "./es";
import * as pt from "./pt";
import * as de from "./de";
import * as it from "./it";

/** The accessibility statement in each interface language (whole documents, RFC-0006 principle 3). */
export const CONTENT: Readonly<Record<Locale, { meta: Metadata; Content: ComponentType }>> = {
  en,
  es,
  pt,
  de,
  it,
};
