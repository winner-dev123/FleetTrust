"use client";

import { copy, fill } from "@fleettrust/copy";
import {
  type BranchDto,
  type BranchHoursDto,
  formatDate,
  type MapConfig,
  WEEKDAYS,
} from "@fleettrust/types";
import { type SubmitEvent, use, useEffect, useState } from "react";

import { Button } from "@/components/button";
import { Checkbox, TextField } from "@/components/field";
import { Badge, ErrorNotice, Loading, Notice } from "@/components/feedback";
import { Icon } from "@/components/icon";
import { PageHeader } from "@/components/layout";
import { LocationPicker, type PickedLocation } from "@/components/location-picker";
import { ProviderMap } from "@/components/provider-map";
import { EmptyBox } from "@/components/ui";
import { errorMessage } from "@fleettrust/sdk";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import { pcls, SectionCard, TrashIcon } from "../org-ui";

const t = copy.web.org.branches;
const DAY_NAMES = copy.web.provider.days;

type Weekday = (typeof WEEKDAYS)[number];
interface DayHours {
  open: boolean;
  opens: string;
  closes: string;
}

function BranchLocation({
  orgId,
  branch,
  onSaved,
}: {
  orgId: string;
  branch: BranchDto;
  onSaved: (branch: BranchDto) => void;
}) {
  const { api } = useSession();
  const [address, setAddress] = useState(branch.addressLine1 ?? "");
  const [locality, setLocality] = useState(branch.locality ?? "");
  const [countryCode, setCountryCode] = useState(branch.countryCode ?? "");
  const [radius, setRadius] = useState(
    branch.serviceRadiusKm ? String(branch.serviceRadiusKm) : "",
  );
  const [location, setLocation] = useState<PickedLocation | null>(
    branch.location ? { ...branch.location, label: t.savedLocation, accuracyM: null } : null,
  );
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = countryCode.trim().toUpperCase();
    if (code !== "" && !/^[A-Z]{2}$/.test(code)) {
      setMessage({ ok: false, text: t.countryInvalid });
      return;
    }
    try {
      const saved = await api.updateBranchLocation(orgId, branch.id, {
        addressLine1: address.trim() || null,
        locality: locality.trim() || null,
        countryCode: code || null,
        location: location ? { lat: location.lat, lng: location.lng } : null,
        serviceRadiusKm: radius.trim() === "" ? null : Math.round(Number(radius)),
      });
      setMessage({ ok: true, text: t.locationSaved });
      onSaved(saved);
    } catch (failure) {
      setMessage({ ok: false, text: errorMessage(failure) });
    }
  }

  return (
    <form className={pcls("formStack")} onSubmit={(event) => void submit(event)} noValidate>
      <h3 className={pcls("subTitle")}>{t.location}</h3>
      <div className={pcls("formGrid")}>
        <TextField
          label={t.street}
          hint={t.streetHint}
          maxLength={200}
          autoComplete="street-address"
          value={address}
          onChange={(event) => {
            setAddress(event.target.value);
          }}
        />
        <TextField
          label={t.town}
          required
          maxLength={100}
          value={locality}
          onChange={(event) => {
            setLocality(event.target.value);
          }}
        />
        <TextField
          label={t.country}
          hint={t.countryHint}
          required
          maxLength={2}
          value={countryCode}
          onChange={(event) => {
            setCountryCode(event.target.value);
          }}
        />
        <TextField
          label={t.radius}
          hint={t.radiusHint}
          inputMode="numeric"
          value={radius}
          onChange={(event) => {
            setRadius(event.target.value);
          }}
        />
      </div>
      <LocationPicker
        value={location}
        onChange={setLocation}
        label={t.mapPosition}
        hint={t.mapPositionHint}
      />
      {message ? (
        <Notice tone={message.ok ? "success" : "danger"} live="polite">
          <p>{message.text}</p>
        </Notice>
      ) : null}
      <div>
        <Button type="submit">{t.saveLocation}</Button>
      </div>
    </form>
  );
}

/** The weekly editor: one row per day, a checkbox for open, then the opening and closing time. */
function BranchHours({
  orgId,
  branchId,
  hours,
  onSaved,
}: {
  orgId: string;
  branchId: string;
  hours: BranchHoursDto;
  onSaved: (hours: BranchHoursDto) => void;
}) {
  const { api } = useSession();
  const [days, setDays] = useState<Record<Weekday, DayHours> | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const weekly = hours.weekly ?? {};
  const current =
    days ??
    (Object.fromEntries(
      WEEKDAYS.map((day) => {
        const first = weekly[day]?.[0];
        return [
          day,
          first
            ? { open: true, opens: first.opens, closes: first.closes }
            : { open: false, opens: "08:00", closes: "17:00" },
        ];
      }),
    ) as Record<Weekday, DayHours>);

  const update = (day: Weekday, change: Partial<DayHours>) => {
    setDays({ ...current, [day]: { ...current[day], ...change } });
  };

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const saved = await api.saveBranchHours(orgId, branchId, {
        // Keep an inherited organization time zone inherited.
        timeZone: hours.timeZoneSource === "branch" ? hours.timeZone : null,
        weekly: Object.fromEntries(
          WEEKDAYS.map((day) => [
            day,
            current[day].open ? [{ opens: current[day].opens, closes: current[day].closes }] : [],
          ]),
        ),
      });
      setMessage({ ok: true, text: t.hoursSaved });
      onSaved(saved);
    } catch (failure) {
      setMessage({ ok: false, text: errorMessage(failure) });
    }
  }

  return (
    <form className={pcls("formStack")} onSubmit={(event) => void submit(event)}>
      <div className="hours-week">
        {WEEKDAYS.map((day) => (
          <fieldset
            key={day}
            className={current[day].open ? "hours-day hours-day--open" : "hours-day"}
          >
            <legend className="visually-hidden">{DAY_NAMES[day]}</legend>
            <div>
              <Checkbox
                label={fill(t.openOn, { day: DAY_NAMES[day] })}
                checked={current[day].open}
                onChange={(event) => {
                  update(day, { open: event.target.checked });
                }}
              />
            </div>
            {current[day].open ? (
              <div className="hours-day__times">
                <TextField
                  label={fill(t.opens, { day: DAY_NAMES[day] })}
                  type="time"
                  required
                  value={current[day].opens}
                  onChange={(event) => {
                    update(day, { opens: event.target.value });
                  }}
                />
                <TextField
                  label={fill(t.closes, { day: DAY_NAMES[day] })}
                  type="time"
                  required
                  value={current[day].closes}
                  onChange={(event) => {
                    update(day, { closes: event.target.value });
                  }}
                />
              </div>
            ) : (
              <p className="hours-day__closed">{copy.web.provider.closed}</p>
            )}
          </fieldset>
        ))}
      </div>
      <p className={pcls("footnote")}>
        <Icon name="clock" size={18} />
        {fill(t.localTimes, { timeZone: hours.timeZone })}
      </p>
      {message ? (
        <Notice tone={message.ok ? "success" : "danger"} live="polite">
          <p>{message.text}</p>
        </Notice>
      ) : null}
      <div>
        <Button type="submit">{t.saveHours}</Button>
      </div>
    </form>
  );
}

/** Holidays and special days: closed, or open with other hours. They replace the weekly hours. */
function HoursExceptions({
  orgId,
  branchId,
  hours,
  onSaved,
}: {
  orgId: string;
  branchId: string;
  hours: BranchHoursDto;
  onSaved: (hours: BranchHoursDto) => void;
}) {
  const { api } = useSession();
  const [date, setDate] = useState("");
  const [label, setLabel] = useState("");
  const [closed, setClosed] = useState(true);
  const [opens, setOpens] = useState("09:00");
  const [closes, setCloses] = useState("13:00");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function add(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setMessage({ ok: false, text: t.exceptionDateMissing });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const name = label.trim() || null;
      const saved = await api.saveHoursException(
        orgId,
        branchId,
        date,
        closed
          ? { closed: true, label: name }
          : { closed: false, label: name, intervals: [{ opens, closes }] },
      );
      setDate("");
      setLabel("");
      setMessage({ ok: true, text: t.exceptionSaved });
      onSaved(saved);
    } catch (failure) {
      setMessage({ ok: false, text: errorMessage(failure) });
    } finally {
      setBusy(false);
    }
  }

  async function remove(day: string) {
    setMessage(null);
    try {
      await api.removeHoursException(orgId, branchId, day);
      onSaved({ ...hours, exceptions: hours.exceptions.filter((entry) => entry.date !== day) });
      setMessage({ ok: true, text: t.exceptionRemoved });
    } catch (failure) {
      setMessage({ ok: false, text: errorMessage(failure) });
    }
  }

  return (
    <div className={pcls("formStack")}>
      {hours.exceptions.length === 0 ? (
        <EmptyBox icon="calendar">
          <p>{t.exceptionsEmpty}</p>
        </EmptyBox>
      ) : (
        <ul className={pcls("exceptionList")}>
          {hours.exceptions.map((entry) => {
            const name = entry.label ?? formatDate(entry.date);
            return (
              <li key={entry.date}>
                <span className={pcls("exceptionText")}>
                  <strong>{name}</strong>
                  <span>{formatDate(entry.date)}</span>
                  {!entry.closed && entry.intervals.length > 0 ? (
                    <span>
                      {entry.intervals
                        .map((interval) => `${interval.opens}–${interval.closes}`)
                        .join(", ")}
                    </span>
                  ) : null}
                </span>
                <Badge tone={entry.closed ? "caution" : "neutral"}>
                  {entry.closed ? copy.web.provider.closed : t.specialHours}
                </Badge>
                <button
                  type="button"
                  className={pcls("iconButton")}
                  onClick={() => void remove(entry.date)}
                >
                  <TrashIcon />
                  <span className="visually-hidden">{fill(t.removeException, { name })}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <form className={pcls("subForm")} onSubmit={(event) => void add(event)} noValidate>
        <h3 className={pcls("subTitle")}>{t.addException}</h3>
        <div className={pcls("formGrid")}>
          <TextField
            label={t.exceptionDate}
            type="date"
            required
            value={date}
            onChange={(event) => {
              setDate(event.target.value);
            }}
          />
          <TextField
            label={t.exceptionName}
            hint={t.exceptionNameHint}
            maxLength={80}
            value={label}
            onChange={(event) => {
              setLabel(event.target.value);
            }}
          />
        </div>
        <Checkbox
          label={t.exceptionClosed}
          checked={closed}
          onChange={(event) => {
            setClosed(event.target.checked);
          }}
        />
        {closed ? null : (
          <div className={pcls("formGrid")}>
            <TextField
              label={t.exceptionOpens}
              type="time"
              required
              value={opens}
              onChange={(event) => {
                setOpens(event.target.value);
              }}
            />
            <TextField
              label={t.exceptionCloses}
              type="time"
              required
              value={closes}
              onChange={(event) => {
                setCloses(event.target.value);
              }}
            />
          </div>
        )}
        {message ? (
          <Notice tone={message.ok ? "success" : "danger"} live="polite">
            <p>{message.text}</p>
          </Notice>
        ) : null}
        <div>
          <Button type="submit" variant="secondary" busy={busy}>
            <Icon name="plus" size={18} />
            {t.addException}
          </Button>
        </div>
      </form>
    </div>
  );
}

/** One branch: where it is, its weekly hours, its holidays and a short summary. */
function BranchWorkspace({
  orgId,
  branch,
  branches,
  onSelect,
  onBranchSaved,
}: {
  orgId: string;
  branch: BranchDto;
  branches: readonly BranchDto[];
  onSelect: (id: string) => void;
  onBranchSaved: (branch: BranchDto) => void;
}) {
  const { api } = useSession();
  const hours = useLoad(() => api.branchHours(orgId, branch.id), `hours-${branch.id}`);
  const [config, setConfig] = useState<MapConfig | null>(null);
  const located = branches.filter((entry) => entry.location !== null);
  const hasMap = located.length > 0;

  useEffect(() => {
    if (!hasMap || config) return;
    api.mapConfig().then(setConfig, () => {
      // Without a tile source the map draws a plain grid.
    });
  }, [api, hasMap, config]);

  const address = [branch.addressLine1, branch.locality, branch.countryCode]
    .filter(Boolean)
    .join(", ");
  const status = hours.status === "ready" ? hours.data.status : null;
  const daysOpen =
    hours.status === "ready"
      ? WEEKDAYS.filter((day) => (hours.data.weekly?.[day]?.length ?? 0) > 0).length
      : null;
  const centre = branch.location ?? located[0]?.location;

  return (
    <>
      <div className={pcls("split")}>
        <SectionCard id="branch-locations" icon="pin" title={t.locations} lead={t.locationsLead}>
          {hasMap && centre ? (
            <div className={pcls("mapFrame")}>
              <ProviderMap
                center={centre}
                config={config}
                selectedId={branch.id}
                onSelect={onSelect}
                pins={located.map((entry, index) => ({
                  id: entry.id,
                  number: index + 1,
                  label: entry.name,
                  location: entry.location ?? centre,
                }))}
              />
            </div>
          ) : (
            <EmptyBox icon="pin">
              <p>{t.mapEmpty}</p>
            </EmptyBox>
          )}
          <BranchLocation key={branch.id} orgId={orgId} branch={branch} onSaved={onBranchSaved} />
        </SectionCard>

        <div className={pcls("sideStack")}>
          <section className={pcls("section")} aria-labelledby="branch-detail">
            <div className={pcls("detailHead")}>
              <h2 id="branch-detail" className={pcls("sectionTitle")}>
                <Icon name="pin" size={24} />
                {branch.name}
              </h2>
              {status ? (
                <Badge tone={status.known ? (status.isOpen ? "verified" : "neutral") : "neutral"}>
                  {status.known ? (status.isOpen ? t.statusOpen : t.statusClosed) : t.statusUnknown}
                </Badge>
              ) : null}
            </div>
            <dl className={pcls("facts")}>
              <div className={pcls("factWide")}>
                <dt>{t.address}</dt>
                <dd>{address || t.noAddress}</dd>
              </div>
              <div>
                <dt>{t.timeZone}</dt>
                <dd>{hours.status === "ready" ? hours.data.timeZone : "…"}</dd>
              </div>
              <div>
                <dt>{t.travel}</dt>
                <dd>
                  {branch.serviceRadiusKm
                    ? fill(t.travelKm, { km: branch.serviceRadiusKm })
                    : t.travelNone}
                </dd>
              </div>
            </dl>
            {branches.length > 1 ? (
              <>
                <h3 className={pcls("subTitle")}>{t.yourBranches}</h3>
                <ul className={pcls("filterList")}>
                  {branches.map((entry) => (
                    <li key={entry.id}>
                      <button
                        type="button"
                        className={pcls("filterItem")}
                        aria-pressed={entry.id === branch.id}
                        onClick={() => {
                          onSelect(entry.id);
                        }}
                      >
                        <span className={pcls("filterIcon")} aria-hidden="true">
                          <Icon name="building" size={18} />
                        </span>
                        <span className={pcls("filterLabel")}>{entry.name}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </section>
        </div>
      </div>

      {hours.status === "loading" ? <Loading label={t.loadingHours} /> : null}
      {hours.status === "error" ? <ErrorNotice error={hours.error} onRetry={hours.reload} /> : null}
      {hours.status === "ready" ? (
        <div className={pcls("split")}>
          <div className={pcls("pair")}>
            <SectionCard id="branch-hours" icon="clock" title={t.hours} lead={t.hoursLead}>
              <BranchHours
                key={branch.id}
                orgId={orgId}
                branchId={branch.id}
                hours={hours.data}
                onSaved={hours.setData}
              />
            </SectionCard>
            <SectionCard
              id="branch-exceptions"
              icon="calendar"
              title={t.exceptions}
              lead={t.exceptionsLead}
            >
              <HoursExceptions
                orgId={orgId}
                branchId={branch.id}
                hours={hours.data}
                onSaved={hours.setData}
              />
            </SectionCard>
          </div>

          <SectionCard id="branch-overview" title={t.overview} lead={t.overviewLead}>
            <ul className={pcls("overview")}>
              <li>
                <span className={pcls("overviewIcon")} aria-hidden="true">
                  <Icon name="building" size={22} />
                </span>
                <span>
                  <strong>{branches.length}</strong>
                  {t.overviewBranches}
                </span>
              </li>
              <li>
                <span className={pcls("overviewIcon")} aria-hidden="true">
                  <Icon name="clock" size={22} />
                </span>
                <span>
                  <strong>{daysOpen ?? 0}</strong>
                  {t.overviewDays}
                </span>
              </li>
              <li>
                <span className={pcls("overviewIcon")} aria-hidden="true">
                  <Icon name="calendar" size={22} />
                </span>
                <span>
                  <strong>{hours.data.exceptions.length}</strong>
                  {t.overviewExceptions}
                </span>
              </li>
            </ul>
          </SectionCard>
        </div>
      ) : null}
    </>
  );
}

/** Branch locations, weekly opening hours and holiday exceptions. */
export default function BranchesPage(props: PageProps<"/app/o/[orgId]/branches">) {
  const { orgId } = use(props.params);
  const { api } = useSession();
  const branches = useLoad(() => api.listBranches(orgId), `branches-${orgId}`);
  const [selected, setSelected] = useState<string | null>(null);

  const list = branches.status === "ready" ? branches.data : [];
  const branch = list.find((entry) => entry.id === selected) ?? list[0];

  return (
    <>
      <PageHeader title={t.title} description={t.description} />
      {branches.status === "loading" ? <Loading /> : null}
      {branches.status === "error" ? (
        <ErrorNotice error={branches.error} onRetry={branches.reload} />
      ) : null}
      {branches.status === "ready" && branch ? (
        <BranchWorkspace
          key={branch.id}
          orgId={orgId}
          branch={branch}
          branches={list}
          onSelect={setSelected}
          onBranchSaved={(saved) => {
            branches.setData(list.map((entry) => (entry.id === saved.id ? saved : entry)));
          }}
        />
      ) : null}
    </>
  );
}
