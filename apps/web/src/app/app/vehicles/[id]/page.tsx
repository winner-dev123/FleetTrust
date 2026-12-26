"use client";

import { copy, fill } from "@fleettrust/copy";
import {
  formatDate,
  intlLocale,
  localizeFixed,
  type MaintenanceScheduleDto,
  titleCase,
  VEHICLE_TYPE_LABELS,
} from "@fleettrust/types";
import { errorMessage } from "@fleettrust/sdk";
import Link from "next/link";
import { type SubmitEvent, use, useState } from "react";

import { Button } from "@/components/button";
import { TextField } from "@/components/field";
import { Badge, ErrorNotice, Loading, Notice } from "@/components/feedback";
import { Icon, type IconName } from "@/components/icon";
import { EmptyBox, Panel } from "@/components/ui";
import { odometerText, vehicleName } from "@/components/vehicle-list";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import styles from "./vehicle.module.css";

const t = copy.web.app.vehicle;

const cls = (name: string): string => styles[name] ?? "";

type Status = MaintenanceScheduleDto["status"];

const STATUS_ICON: Readonly<Record<Status, IconName>> = {
  ok: "check",
  due_soon: "clock",
  overdue: "alert",
  unknown: "calendar",
};

function statusText(status: Status): string {
  switch (status) {
    case "ok":
      return t.statusOk;
    case "due_soon":
      return t.statusDueSoon;
    case "overdue":
      return t.statusOverdue;
    case "unknown":
      return t.statusUnknown;
  }
}

const km = (value: number) => fill(t.km, { km: new Intl.NumberFormat(intlLocale()).format(value) });

/** "12 Mar 2027 or 60,000 km", leaving out what isn't set. */
function when(date: string | null, distance: number | null): string | null {
  return (
    [date ? formatDate(date) : null, distance === null ? null : km(distance)]
      .filter(Boolean)
      .join(` ${t.or} `) || null
  );
}

/** A vehicle: key facts, the odometer, the maintenance schedule and its service history. */
export default function VehiclePage(props: PageProps<"/app/vehicles/[id]">) {
  const { id } = use(props.params);
  const { api } = useSession();
  const data = useLoad(async () => {
    const [vehicle, schedules, history] = await Promise.all([
      api.vehicle(id),
      api.maintenanceSchedules(id),
      api.serviceHistory(id),
    ]);
    return { vehicle, schedules, history };
  }, `vehicle-${id}`);
  const [reading, setReading] = useState("");
  const [readingMessage, setReadingMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  if (data.status === "loading") return <Loading />;
  if (data.status === "error") return <ErrorNotice error={data.error} onRetry={data.reload} />;
  const { vehicle, schedules, history } = data.data;
  const name = vehicleName(vehicle);
  const eyebrow = [vehicle.year === null ? null : String(vehicle.year), vehicle.make]
    .filter(Boolean)
    .join(" ");
  const odometer = odometerText(vehicle.odometerKm);
  const due = [
    vehicle.maintenance.overdue > 0
      ? fill(copy.web.vehicles.overdue, { count: vehicle.maintenance.overdue })
      : null,
    vehicle.maintenance.dueSoon > 0
      ? fill(copy.web.vehicles.dueSoon, { count: vehicle.maintenance.dueSoon })
      : null,
  ].filter(Boolean);

  async function saveReading(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = Number(reading.replace(/[\s,]/g, ""));
    if (reading.trim() === "" || !Number.isInteger(value) || value < 0 || value > 5_000_000) {
      setReadingMessage({ ok: false, text: copy.web.vehicles.odometerInvalid });
      return;
    }
    setBusy(true);
    setReadingMessage(null);
    try {
      const updated = await api.reportOdometer(id, value);
      data.setData({ vehicle: updated, schedules, history });
      setReading("");
      setReadingMessage({ ok: true, text: t.readingSaved });
    } catch (failure) {
      setReadingMessage({ ok: false, text: errorMessage(failure) });
    } finally {
      setBusy(false);
    }
  }

  const facts: readonly (readonly [string, string])[] = [
    [t.type, VEHICLE_TYPE_LABELS[vehicle.vehicleType]],
    ...(vehicle.nickname && (vehicle.make || vehicle.model)
      ? [[t.makeModel, [vehicle.make, vehicle.model].filter(Boolean).join(" ")] as const]
      : []),
    ...(vehicle.registration ? [[t.registration, vehicle.registration] as const] : []),
    ...(vehicle.vin ? [[t.vin, vehicle.vin] as const] : []),
    ...(vehicle.driver ? [[t.driver, vehicle.driver.displayName] as const] : []),
  ];

  return (
    <>
      <title>{`${name} · FleetTrust`}</title>
      <nav aria-label={copy.web.shell.breadcrumb}>
        <ol className={`page-header__crumbs ${cls("crumbs")}`}>
          <li>
            <Link href="/app/vehicles">{copy.web.app.vehicles.title}</Link>
          </li>
          <li aria-current="page">{name}</li>
        </ol>
      </nav>

      <div className={cls("top")}>
        <section className={cls("hero")} aria-labelledby="vehicle-name">
          <div className={cls("heroMain")}>
            {eyebrow ? <p className={cls("eyebrow")}>{eyebrow}</p> : null}
            <h1 id="vehicle-name" className={cls("name")}>
              {name}
            </h1>
            <p className={cls("pills")}>
              {due.length > 0 ? (
                <Badge tone="caution">{due.join(" · ")}</Badge>
              ) : (
                <Badge tone="verified">{copy.web.vehicles.noneDue}</Badge>
              )}
              <Badge>{titleCase(vehicle.status)}</Badge>
            </p>
            <div className={cls("tile")} aria-hidden="true">
              <Icon name="car" size={120} />
            </div>
          </div>
          <dl className={cls("facts")}>
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
            <div>
              <dt>{t.odometer}</dt>
              <dd>{odometer ?? copy.web.vehicles.notRecorded}</dd>
            </div>
          </dl>
        </section>

        <div className={cls("side")}>
          <section className={cls("card")} aria-labelledby="vehicle-odometer">
            <h2 className={cls("cardTitle")} id="vehicle-odometer">
              {t.odometer}
            </h2>
            <p className={cls("reading")}>{odometer ?? copy.web.vehicles.notRecorded}</p>
            {vehicle.odometerUpdatedAt ? (
              <p className={cls("updated")}>
                <Icon name="check" size={18} />
                {fill(t.odometerUpdated, { date: formatDate(vehicle.odometerUpdatedAt) })}
              </p>
            ) : null}
            <form className={cls("readingForm")} onSubmit={(event) => void saveReading(event)}>
              <TextField
                label={t.newReading}
                inputMode="numeric"
                maxLength={9}
                value={reading}
                onChange={(event) => {
                  setReading(event.target.value);
                }}
              />
              <Button type="submit" variant="secondary" busy={busy}>
                {t.saveReading}
              </Button>
            </form>
            {readingMessage ? (
              <Notice tone={readingMessage.ok ? "success" : "danger"} live="polite">
                <p>{readingMessage.text}</p>
              </Notice>
            ) : null}
          </section>

          <section className={cls("card")} aria-labelledby="vehicle-maintenance">
            <h2 className={cls("cardTitle")} id="vehicle-maintenance">
              <Icon name="calendar" size={20} />
              {t.maintenance}
            </h2>
            {schedules.length === 0 ? (
              <EmptyBox icon="clock">
                <p>{t.noReminders}</p>
              </EmptyBox>
            ) : (
              <ol className={cls("timeline")} aria-label={t.schedule}>
                {schedules.map((schedule) => {
                  const next = when(schedule.nextDueOn, schedule.nextDueKm);
                  const last = when(schedule.lastDoneOn, schedule.lastDoneKm);
                  return (
                    <li key={schedule.id} className={cls(`step_${schedule.status}`)}>
                      <span className={cls("disc")} aria-hidden="true">
                        <Icon name={STATUS_ICON[schedule.status]} size={22} />
                      </span>
                      <strong>{schedule.title}</strong>
                      <span className={cls("stepStatus")}>{statusText(schedule.status)}</span>
                      {next ? (
                        <span>
                          {t.nextDue}: {next}
                        </span>
                      ) : null}
                      {last ? <span>{fill(t.lastDone, { when: last })}</span> : null}
                    </li>
                  );
                })}
              </ol>
            )}
            {due.length > 0 ? (
              <p className={cls("dueStrip")}>
                <Icon name="alert" size={18} />
                {due.join(" · ")}
              </p>
            ) : null}
          </section>
        </div>
      </div>

      <Panel id="vehicle-history" title={t.history} icon="file">
        {history.items.length === 0 ? (
          <EmptyBox icon="file">
            <p>{t.noHistory}</p>
          </EmptyBox>
        ) : (
          <div className="table-wrap" tabIndex={0} role="region" aria-label={t.history}>
            <table className="table">
              <caption className="visually-hidden">{t.history}</caption>
              <thead>
                <tr>
                  <th scope="col">{t.date}</th>
                  <th scope="col">{t.item}</th>
                  <th scope="col">{t.category}</th>
                  <th scope="col">{t.odometer}</th>
                  <th scope="col">{t.source}</th>
                  <th scope="col">{t.costHeading}</th>
                </tr>
              </thead>
              <tbody>
                {history.items.map((record) => (
                  <tr key={record.id}>
                    <td className={cls("nowrap")}>{formatDate(record.performedOn)}</td>
                    <td>
                      <strong className={cls("recordTitle")}>{record.title}</strong>
                      {record.description ? (
                        <span className={cls("recordDetail")}>{record.description}</span>
                      ) : null}
                    </td>
                    <td>{titleCase(record.category)}</td>
                    <td className={cls("nowrap")}>
                      {record.odometerKm === null ? "—" : km(record.odometerKm)}
                    </td>
                    <td>{record.sourceLabel}</td>
                    <td>
                      {record.cost
                        ? fill(t.cost, {
                            currency: record.cost.currency,
                            amount: record.cost.amount,
                          })
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className={cls("historyNote")}>
          <Icon name="shield" size={18} />
          {localizeFixed(history.notice)}
        </p>
      </Panel>
    </>
  );
}
