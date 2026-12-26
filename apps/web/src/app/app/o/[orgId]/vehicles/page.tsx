"use client";

import { copy, plural } from "@fleettrust/copy";
import { VEHICLE_TYPE_LABELS, type VehicleDto } from "@fleettrust/types";
import { use, useState } from "react";

import { ButtonLink } from "@/components/button";
import { SelectField, TextField } from "@/components/field";
import { ErrorNotice, Loading } from "@/components/feedback";
import { Icon } from "@/components/icon";
import { PageHeader } from "@/components/layout";
import { EmptyBox } from "@/components/ui";
import { VehicleForm } from "@/components/vehicle-form";
import { VehicleList, vehicleName } from "@/components/vehicle-list";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import { pcls, SectionCard } from "../org-ui";

const t = copy.web.org.vehicles;

type Filter = "all" | "overdue" | "dueSoon" | "ok";

function matches(vehicle: VehicleDto, filter: Filter): boolean {
  if (filter === "overdue") return vehicle.maintenance.overdue > 0;
  if (filter === "dueSoon")
    return vehicle.maintenance.overdue === 0 && vehicle.maintenance.dueSoon > 0;
  if (filter === "ok")
    return vehicle.maintenance.overdue === 0 && vehicle.maintenance.dueSoon === 0;
  return true;
}

/** The fleet's vehicles: a toolbar to search and filter, the vehicle cards, then "add a vehicle". */
export default function FleetVehiclesPage(props: PageProps<"/app/o/[orgId]/vehicles">) {
  const { orgId } = use(props.params);
  const { api } = useSession();
  const vehicles = useLoad(() => api.fleetVehicles(orgId), `fleet-vehicles-${orgId}`);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const all = vehicles.status === "ready" ? vehicles.data : [];
  const needle = query.trim().toLowerCase();
  const shown = all.filter(
    (vehicle) =>
      matches(vehicle, filter) &&
      (needle === "" ||
        [
          vehicleName(vehicle),
          vehicle.registration,
          vehicle.make,
          vehicle.model,
          VEHICLE_TYPE_LABELS[vehicle.vehicleType],
          vehicle.driver?.displayName,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(needle)),
  );

  return (
    <>
      <PageHeader
        title={t.title}
        description={t.description}
        actions={
          <ButtonLink variant="secondary" href="#add-vehicle">
            <Icon name="plus" size={18} />
            {t.addTitle}
          </ButtonLink>
        }
      />
      {vehicles.status === "loading" ? <Loading /> : null}
      {vehicles.status === "error" ? (
        <ErrorNotice error={vehicles.error} onRetry={vehicles.reload} />
      ) : null}
      {vehicles.status === "ready" ? (
        <section className={pcls("vehicleArea")} aria-labelledby="fleet-vehicles-list">
          <h2 id="fleet-vehicles-list" className="visually-hidden">
            {t.title}
          </h2>
          {all.length > 0 ? (
            <div className={pcls("filterBar")} role="group" aria-label={t.filters}>
              <p className={pcls("toolbarCount")} aria-live="polite">
                {plural(shown.length, t.count)}
              </p>
              <div className={pcls("search")}>
                <TextField
                  label={t.search}
                  type="search"
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                  }}
                />
              </div>
              <SelectField
                label={t.maintenance}
                value={filter}
                onChange={(event) => {
                  const value = event.target.value;
                  setFilter(
                    value === "overdue" || value === "dueSoon" || value === "ok" ? value : "all",
                  );
                }}
                options={[
                  { value: "all", label: t.all },
                  { value: "overdue", label: t.overdue },
                  { value: "dueSoon", label: t.dueSoon },
                  { value: "ok", label: copy.web.vehicles.noneDue },
                ]}
              />
            </div>
          ) : null}
          {all.length > 0 && shown.length === 0 ? (
            <EmptyBox icon="search">
              <p>{t.noMatch}</p>
            </EmptyBox>
          ) : (
            <VehicleList vehicles={shown} />
          )}
        </section>
      ) : null}
      <div id="add-vehicle" className={pcls("anchor")}>
        <SectionCard id="fleet-vehicles-add" icon="car" title={t.addTitle} lead={t.addLead}>
          <VehicleForm
            onSubmit={async (vehicle) => {
              await api.createFleetVehicle(orgId, vehicle);
              vehicles.reload();
            }}
          />
        </SectionCard>
      </div>
    </>
  );
}
