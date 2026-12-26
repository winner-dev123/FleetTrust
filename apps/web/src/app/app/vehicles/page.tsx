"use client";

import { copy } from "@fleettrust/copy";

import { ButtonLink } from "@/components/button";
import { ErrorNotice, Loading } from "@/components/feedback";
import { Icon } from "@/components/icon";
import { PageHeader } from "@/components/layout";
import { Panel } from "@/components/ui";
import { VehicleForm } from "@/components/vehicle-form";
import { VehicleList } from "@/components/vehicle-list";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import styles from "./vehicles.module.css";

const t = copy.web.app.vehicles;

const cls = (name: string): string => styles[name] ?? "";

/** Your vehicles as cards, after the fleet mockup, with the form to add one below. */
export default function MyVehiclesPage() {
  const { api } = useSession();
  const vehicles = useLoad(() => api.myVehicles(), "my-vehicles");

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
      {vehicles.status === "ready" ? <VehicleList vehicles={vehicles.data} /> : null}
      <div id="add-vehicle" className={cls("add")}>
        <Panel id="add-vehicle-panel" title={t.addTitle} icon="car">
          <VehicleForm
            onSubmit={async (vehicle) => {
              await api.createVehicle(vehicle);
              vehicles.reload();
            }}
          />
        </Panel>
      </div>
    </>
  );
}
