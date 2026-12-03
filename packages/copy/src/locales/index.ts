import type { Locale } from "@fleettrust/types";

import type { Messages } from "../en.js";
import { de } from "./de/index.js";
import { es } from "./es/index.js";
import { it } from "./it/index.js";
import { pt } from "./pt/index.js";

/**
 * Every language except English (which `copy` already holds). Import this only where all
 * languages are needed, e.g. on the server; browsers receive just the active one.
 */
export const CATALOGS: Readonly<Record<Exclude<Locale, "en">, Messages>> = { es, pt, de, it };
