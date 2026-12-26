import {
  type ProviderCategory,
  type ServiceRequestDto,
  VEHICLE_TYPE_LABELS,
} from "@fleettrust/types";

import type { BadgeTone } from "@/components/feedback";
import type { IconName } from "@/components/icon";

/** The icon in a request's disc, by the kind of service asked for. */
export const CATEGORY_ICONS: Readonly<Record<ProviderCategory, IconName>> = {
  workshop: "wrench",
  fuel_station: "fuel",
  towing: "tow",
  tyres: "tyre",
  parts: "tools",
  parking: "pin",
  mobile_mechanic: "tools",
};

/** Status pill tones: open requests wait on you, accepted ones are under way. */
export const STATUS_TONES: Readonly<Record<ServiceRequestDto["status"], BadgeTone>> = {
  open: "caution",
  accepted: "verified",
  completed: "neutral",
  cancelled: "neutral",
  expired: "neutral",
};

/** Providers that have sent a quote (a provider's replaced quotes count once). */
export function quotesReceived(request: ServiceRequestDto): number {
  return request.recipients.filter((recipient) => recipient.quotes.length > 0).length;
}

/** "Car · Toyota Corolla 2019 · CA 123-456", leaving out what wasn't given. */
export function requestVehicle(vehicle: ServiceRequestDto["vehicle"]): string {
  return [
    VEHICLE_TYPE_LABELS[vehicle.vehicleType],
    [vehicle.make, vehicle.model, vehicle.year === null ? null : String(vehicle.year)]
      .filter(Boolean)
      .join(" "),
    vehicle.registration,
  ]
    .filter(Boolean)
    .join(" · ");
}
