import { copy } from "@fleettrust/copy";
import {
  type InquiryDto,
  type RECIPIENT_STATUSES,
  titleCase,
  VEHICLE_TYPE_LABELS,
} from "@fleettrust/types";

import type { IconName } from "@/components/icon";

export type RecipientStatus = (typeof RECIPIENT_STATUSES)[number];

/** "New" for an inquiry nobody has opened yet, otherwise the status in words. */
export function statusLabel(status: RecipientStatus): string {
  return status === "pending" ? copy.web.org.inquiries.statusNew : titleCase(status);
}

/** "2019 Toyota Hilux", or the vehicle type when make and model are unknown. */
export function vehicleLabel(vehicle: InquiryDto["vehicle"]): string {
  return (
    [vehicle.year ? String(vehicle.year) : null, vehicle.make, vehicle.model]
      .filter(Boolean)
      .join(" ") || VEHICLE_TYPE_LABELS[vehicle.vehicleType]
  );
}

const HEAVY = new Set<InquiryDto["vehicle"]["vehicleType"]>([
  "light_truck",
  "heavy_truck",
  "trailer",
  "bus",
  "agricultural",
]);

export function vehicleIcon(vehicle: InquiryDto["vehicle"]): IconName {
  return HEAVY.has(vehicle.vehicleType) ? "tow" : "car";
}

/** Local clock time, e.g. "10:30". */
export function timeOf(iso: string): string {
  return new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" }).format(
    new Date(iso),
  );
}
