"use client";

import { copy, fill, plural } from "@fleettrust/copy";
import { intlLocale, VEHICLE_TYPE_LABELS, type VehicleDto } from "@fleettrust/types";
import Link from "next/link";
import { useState } from "react";

import { Badge, type BadgeTone, EmptyState } from "./feedback";
import { Icon } from "./icon";
import { EmptyBox } from "./ui";
import styles from "./vehicle-list.module.css";

const t = copy.web.vehicles;

const cls = (name: string): string => styles[name] ?? "";

export function vehicleName(vehicle: VehicleDto): string {
  return (
    vehicle.nickname ??
    ([vehicle.make, vehicle.model].filter(Boolean).join(" ") ||
      VEHICLE_TYPE_LABELS[vehicle.vehicleType])
  );
}

/** "48,265 km" in the interface language, or null when no reading was recorded. */
export function odometerText(km: number | null): string | null {
  return km === null
    ? null
    : fill(t.odometerKm, { km: new Intl.NumberFormat(intlLocale()).format(km) });
}

type Due = "overdue" | "due_soon" | "none";

function dueState(vehicle: VehicleDto): Due {
  if (vehicle.maintenance.overdue > 0) return "overdue";
  if (vehicle.maintenance.dueSoon > 0) return "due_soon";
  return "none";
}

/** Maintenance in words; amber for anything due (crimson is kept for emergencies). */
function maintenanceLabel(vehicle: VehicleDto): { tone: BadgeTone; text: string } {
  switch (dueState(vehicle)) {
    case "overdue":
      return { tone: "caution", text: fill(t.overdue, { count: vehicle.maintenance.overdue }) };
    case "due_soon":
      return { tone: "caution", text: fill(t.dueSoon, { count: vehicle.maintenance.dueSoon }) };
    case "none":
      return { tone: "verified", text: t.noneDue };
  }
}

type Filter = "all" | Due;

/** A speedometer, for odometer readings. */
function Gauge() {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height={22}
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
      viewBox="0 0 24 24"
      width={22}
    >
      <path d="M4.9 18.5a9 9 0 1 1 14.2 0" />
      <path d="m12 13 3.5-4M12 13h.01M7 13h1M16 13h1M12 7v1" />
    </svg>
  );
}

/**
 * Vehicles as a grid of cards (a car tile with the maintenance pill, the name, odometer and
 * maintenance in words), with a search box and a maintenance filter above them.
 */
export function VehicleList({
  vehicles,
  headingLevel = 2,
}: {
  vehicles: readonly VehicleDto[];
  headingLevel?: 2 | 3;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  if (vehicles.length === 0) return <EmptyState icon="car" title={t.empty} />;

  const needle = query.trim().toLowerCase();
  const shown = vehicles.filter(
    (vehicle) =>
      (filter === "all" || dueState(vehicle) === filter) &&
      (needle === "" ||
        [vehicleName(vehicle), vehicle.make, vehicle.model, vehicle.registration, vehicle.vin]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(needle)),
  );
  const Heading = headingLevel === 2 ? "h2" : "h3";

  return (
    <div className={cls("wrap")}>
      <div className={cls("toolbar")}>
        <p className={cls("count")} role="status">
          {plural(shown.length, t.count)}
        </p>
        <div className={cls("controls")}>
          <label className={cls("search")}>
            <span className="visually-hidden">{t.search}</span>
            <input
              className="input"
              type="search"
              placeholder={t.search}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
              }}
            />
            <Icon name="search" size={18} />
          </label>
          <label className={cls("filter")}>
            <span className="visually-hidden">{t.filterLabel}</span>
            <select
              className="input"
              value={filter}
              onChange={(event) => {
                const value = event.target.value;
                setFilter(
                  value === "overdue" || value === "due_soon" || value === "none" ? value : "all",
                );
              }}
            >
              <option value="all">{t.filterAll}</option>
              <option value="overdue">{t.filterOverdue}</option>
              <option value="due_soon">{t.filterDueSoon}</option>
              <option value="none">{t.noneDue}</option>
            </select>
          </label>
        </div>
      </div>

      {shown.length === 0 ? (
        <EmptyBox icon="search">
          <p>{t.noMatch}</p>
        </EmptyBox>
      ) : (
        <ul className={cls("grid")}>
          {shown.map((vehicle) => {
            const status = maintenanceLabel(vehicle);
            const odometer = odometerText(vehicle.odometerKm);
            return (
              <li key={vehicle.id}>
                <Link className={cls("card")} href={`/app/vehicles/${vehicle.id}`}>
                  <div className={cls("media")}>
                    <Icon name="car" size={64} />
                    <span className={cls("pill")} aria-hidden="true">
                      <Badge tone={status.tone}>{status.text}</Badge>
                    </span>
                  </div>
                  <div className={cls("body")}>
                    <Heading className={cls("name")}>{vehicleName(vehicle)}</Heading>
                    <p className={cls("detail")}>
                      {[
                        VEHICLE_TYPE_LABELS[vehicle.vehicleType],
                        vehicle.nickname
                          ? [vehicle.make, vehicle.model].filter(Boolean).join(" ")
                          : null,
                        vehicle.year === null ? null : String(vehicle.year),
                        vehicle.registration,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    {vehicle.driver ? (
                      <p className={cls("detail")}>
                        <Icon name="user" size={16} />
                        {fill(t.driver, { name: vehicle.driver.displayName })}
                      </p>
                    ) : null}
                  </div>
                  <div className={cls("facts")}>
                    <p>
                      <Gauge />
                      <span>
                        <span className={cls("factLabel")}>{t.odometer}</span>
                        <span className={cls("factValue")}>{odometer ?? t.notRecorded}</span>
                      </span>
                    </p>
                    <p>
                      <Icon name="shield" size={22} />
                      <span>
                        <span className={cls("factLabel")}>{t.maintenance}</span>
                        <span
                          className={`${cls("factValue")} ${
                            status.tone === "verified" ? cls("ok") : cls("due")
                          }`}
                        >
                          {status.text}
                        </span>
                      </span>
                    </p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
