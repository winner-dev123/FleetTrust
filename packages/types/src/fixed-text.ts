import { COMMUNITY_CONTENT_LABEL } from "./articles.js";
import { INDICATIVE_PRICE_DISCLAIMER } from "./catalog.js";
import { RESPONSE_STATUS_NOTE } from "./crm.js";
import {
  DEFAULT_EMERGENCY_GUIDANCE,
  DEFAULT_EMERGENCY_LABEL,
  EMERGENCY_DISCLAIMER,
} from "./emergency.js";
import { SPENDING_DISCLAIMER } from "./fleet.js";
import { JOB_SCAM_WARNING, UNVERIFIED_EMPLOYER_NOTICE } from "./jobs.js";
import { localized } from "./locale.js";
import { PAYMENT_SCAM_WARNING } from "./messaging.js";
import { PARTS_DISCLAIMER } from "./parts.js";
import { PAYMENT_DISCLAIMER, QUOTE_SCAM_WARNING } from "./requests.js";
import { ROUTE_DISCLAIMER } from "./routes.js";
import { SERVICE_RECORD_NOTICE } from "./vehicles.js";

/*
 * Fixed notices the API sends word for word (they are literals in the response schemas, so they
 * stay English on the wire). Clients show them in the active language with `localizeFixed()`.
 */
const FIXED_EN = {
  communityContent: COMMUNITY_CONTENT_LABEL,
  indicativePrice: INDICATIVE_PRICE_DISCLAIMER,
  responseStatus: RESPONSE_STATUS_NOTE,
  emergency: EMERGENCY_DISCLAIMER,
  emergencyLabel: DEFAULT_EMERGENCY_LABEL,
  emergencyGuidance: DEFAULT_EMERGENCY_GUIDANCE,
  spending: SPENDING_DISCLAIMER,
  jobScam: JOB_SCAM_WARNING,
  unverifiedEmployer: UNVERIFIED_EMPLOYER_NOTICE,
  paymentScam: PAYMENT_SCAM_WARNING,
  parts: PARTS_DISCLAIMER,
  payment: PAYMENT_DISCLAIMER,
  quoteScam: QUOTE_SCAM_WARNING,
  route: ROUTE_DISCLAIMER,
  serviceRecord: SERVICE_RECORD_NOTICE,
} as const;

const FIXED: Readonly<Record<keyof typeof FIXED_EN, string>> = localized(
  ["copy", "labels", "fixed"],
  FIXED_EN,
);

/** One of the fixed notices above in the active language; any other text is returned as is. */
export function localizeFixed(text: string): string {
  for (const [key, english] of Object.entries(FIXED_EN)) {
    if (english === text) return FIXED[key as keyof typeof FIXED_EN];
  }
  return text;
}
