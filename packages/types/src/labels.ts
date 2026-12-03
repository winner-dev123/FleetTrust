import type { BadgeType } from "./verification.js";
import type { OpeningStatus } from "./opening-hours.js";
import type { ProviderCategory, VEHICLE_TYPES } from "./providers.js";
import { fillTemplate, intlLocale, localized } from "./locale.js";

/** Sentence templates for the labels below (translated through the copy catalog). */
const PHRASES = localized(["copy", "labels", "phrases"], {
  badgeStatus: "{badge}: {status}",
  verified: "verified",
  notVerified: "not verified",
  hoursUnknown: "Hours not provided",
  openUntil: "Open until {time}",
  open24: "Open 24 hours",
  closed: "Closed",
  closedOpens: "Closed (opens {when})",
});

type VehicleType = (typeof VEHICLE_TYPES)[number];

/**
 * Display labels shared by web and mobile (English; i18n can replace these maps). Labels state
 * what was checked and never suggest an endorsement (SRS §8.1).
 */
export const CATEGORY_LABELS: Readonly<Record<ProviderCategory, string>> = localized(
  ["copy", "labels", "categories"],
  {
    workshop: "Workshop",
    fuel_station: "Fuel station",
    towing: "Towing",
    tyres: "Tyres",
    parts: "Parts",
    parking: "Parking",
    mobile_mechanic: "Mobile mechanic",
  },
);

export const VEHICLE_TYPE_LABELS: Readonly<Record<VehicleType, string>> = localized(
  ["copy", "labels", "vehicleTypes"],
  {
    car: "Car",
    van: "Van",
    light_truck: "Light truck",
    heavy_truck: "Heavy truck",
    trailer: "Trailer",
    bus: "Bus",
    motorcycle: "Motorcycle",
    agricultural: "Agricultural",
  },
);

const BADGE_NAMES: Readonly<Record<BadgeType, string>> = localized(["copy", "labels", "badges"], {
  driver: "Identity (driver)",
  business: "Business registration",
  location: "Business location",
});

/** "Business registration: verified" / "Business location: not verified". */
export function verificationLabel(badgeType: BadgeType, status: "verified" | "unverified"): string {
  return fillTemplate(PHRASES.badgeStatus, {
    badge: BADGE_NAMES[badgeType],
    status: status === "verified" ? PHRASES.verified : PHRASES.notVerified,
  });
}

function clock(localDateTime: string): string {
  return localDateTime.slice(11, 16);
}

/**
 * Opening status in words: "Open until 17:00", "Open 24 hours", "Closed (opens Mon 08:00)",
 * "Hours not provided" (never "Closed" when hours are unknown).
 */
export function openingStatusLabel(status: OpeningStatus): string {
  if (!status.known) return PHRASES.hoursUnknown;
  const suffix = status.exception ? ` · ${status.exception}` : "";
  if (status.isOpen) {
    return (
      (status.closesAt
        ? fillTemplate(PHRASES.openUntil, { time: clock(status.closesAt) })
        : PHRASES.open24) + suffix
    );
  }
  if (!status.opensAt) return `${PHRASES.closed}${suffix}`;
  const sameDay = status.opensAt.slice(0, 10) === status.localTime.slice(0, 10);
  const day = new Date(`${status.opensAt.slice(0, 10)}T00:00:00Z`).toLocaleDateString(
    intlLocale(),
    {
      weekday: "short",
      timeZone: "UTC",
    },
  );
  const when = `${sameDay ? "" : `${day} `}${clock(status.opensAt)}`;
  return `${fillTemplate(PHRASES.closedOpens, { when })}${suffix}`;
}
