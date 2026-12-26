"use client";

import { copy, fill } from "@fleettrust/copy";
import {
  CATEGORY_LABELS,
  localizeFixed,
  PROVIDER_CATEGORIES,
  type ProviderCategory,
  type PublicProviderProfile,
  QUOTE_SCAM_WARNING,
  REQUEST_URGENCIES,
  titleCase,
  VEHICLE_TYPE_LABELS,
  VEHICLE_TYPES,
  type VehicleDto,
} from "@fleettrust/types";
import { errorMessage } from "@fleettrust/sdk";
import { useRouter, useSearchParams } from "next/navigation";
import { type ReactNode, type SubmitEvent, Suspense, useEffect, useState } from "react";

import { Button } from "@/components/button";
import { SelectField, TextArea, TextField } from "@/components/field";
import { Loading, Notice } from "@/components/feedback";
import { Icon, type IconName } from "@/components/icon";
import { PageHeader } from "@/components/layout";
import { LocationPicker, type PickedLocation } from "@/components/location-picker";
import { vehicleName } from "@/components/vehicle-list";
import { useSession } from "@/lib/session";

import styles from "./new-request.module.css";

const t = copy.web.app.newRequest;

const cls = (name: string): string => styles[name] ?? "";

type VehicleType = (typeof VEHICLE_TYPES)[number];
type Urgency = (typeof REQUEST_URGENCIES)[number];

const REGISTRATION = /^[A-Za-z0-9 -]{2,15}$/;

function NewRequestForm() {
  const { api } = useSession();
  const router = useRouter();
  const providerSlug = useSearchParams().get("provider");
  const [provider, setProvider] = useState<PublicProviderProfile | null>(null);
  const [saved, setSaved] = useState<readonly VehicleDto[]>([]);
  const [vehicleId, setVehicleId] = useState("");
  const [category, setCategory] = useState<ProviderCategory>("workshop");
  const [vehicleType, setVehicleType] = useState<VehicleType>("car");
  const [make, setMake] = useState("");
  const [model, setModel] = useState("");
  const [registration, setRegistration] = useState("");
  const [description, setDescription] = useState("");
  const [urgency, setUrgency] = useState<Urgency>("routine");
  const [location, setLocation] = useState<PickedLocation | null>(null);
  const [locationNote, setLocationNote] = useState("");
  const [radiusKm, setRadiusKm] = useState(25);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Retrying after a network error reuses the ID, so the request (and quota) is used once.
  const [clientRequestId] = useState(() => crypto.randomUUID());

  useEffect(() => {
    if (!providerSlug) return;
    let active = true;
    api.provider(providerSlug).then(
      (profile) => {
        if (!active) return;
        setProvider(profile);
        const [first] = profile.categories;
        if (first) setCategory(first);
      },
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, [api, providerSlug]);

  // Your saved vehicles, to pick one instead of typing its details (optional; ignored on error).
  useEffect(() => {
    let active = true;
    api.myVehicles().then(
      (vehicles) => {
        if (active) setSaved(vehicles.filter((vehicle) => vehicle.status === "active"));
      },
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, [api]);

  const chosen = saved.find((vehicle) => vehicle.id === vehicleId) ?? null;

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const found: Record<string, string> = {};
    if (description.trim().length < 10) {
      found["description"] = t.describeTooShort;
    }
    if (!location) found["location"] = t.locationMissing;
    if (!chosen && registration.trim() !== "" && !REGISTRATION.test(registration.trim())) {
      found["registration"] = t.registrationInvalid;
    }
    setErrors(found);
    if (Object.keys(found).length > 0 || !location) return;
    setBusy(true);
    setFailure(null);
    const savedRegistration = chosen?.registration ?? null;
    try {
      const created = await api.createServiceRequest({
        clientRequestId,
        category,
        vehicleId: chosen?.id ?? null,
        vehicle: chosen
          ? {
              vehicleType: chosen.vehicleType,
              make: chosen.make,
              model: chosen.model,
              year: chosen.year,
              registration:
                savedRegistration !== null && REGISTRATION.test(savedRegistration)
                  ? savedRegistration
                  : null,
            }
          : {
              vehicleType,
              make: make.trim() || null,
              model: model.trim() || null,
              registration: registration.trim() || null,
            },
        location: { lat: location.lat, lng: location.lng },
        locationNote: locationNote.trim() || null,
        description: description.trim(),
        urgency,
        target: provider
          ? { mode: "direct", providerIds: [provider.organizationId] }
          : { mode: "match", radiusKm },
      });
      router.push(`/app/requests/${created.id}`);
    } catch (error) {
      setFailure(errorMessage(error));
      setBusy(false);
    }
  }

  const steps: readonly Step[] = [
    { id: "req-vehicle", icon: "car", title: t.vehicle, detail: t.vehicleStep, done: true },
    { id: "req-where", icon: "pin", title: t.where, detail: t.whereStep, done: location !== null },
    {
      id: "req-what",
      icon: "file",
      title: t.what,
      detail: t.whatStep,
      done: description.trim().length >= 10,
    },
    { id: "req-service", icon: "wrench", title: t.serviceType, detail: t.serviceStep, done: true },
  ];

  return (
    <div className={cls("layout")}>
      <aside className={cls("aside")}>
        <nav aria-label={t.steps}>
          <p className={cls("asideTitle")}>{t.stepsTitle}</p>
          <p className={cls("asideLede")}>{t.stepsLede}</p>
          <ol className={cls("steps")}>
            {steps.map((step, index) => (
              <li key={step.id} className={step.done ? cls("stepDone") : undefined}>
                <a href={`#${step.id}`}>
                  <span className={cls("stepDisc")} aria-hidden="true">
                    <Icon name={step.icon} size={22} />
                  </span>
                  <span className={cls("stepText")}>
                    <strong>
                      {index + 1}. {step.title}
                    </strong>
                    <span>{step.detail}</span>
                  </span>
                </a>
              </li>
            ))}
          </ol>
        </nav>
      </aside>

      <form className={cls("form")} onSubmit={(event) => void submit(event)} noValidate>
        {provider ? (
          <Notice>
            <p>
              {t.directBefore} <strong>{provider.tradingName}</strong> {t.directAfter}
            </p>
          </Notice>
        ) : null}

        <FormSection id="req-vehicle" number={1} title={t.vehicle} tag={t.required}>
          {saved.length > 0 ? (
            <SelectField
              label={t.savedVehicle}
              value={vehicleId}
              onChange={(event) => {
                setVehicleId(event.target.value);
              }}
              options={[
                { value: "", label: t.otherVehicle },
                ...saved.map((vehicle) => ({
                  value: vehicle.id,
                  label: [vehicleName(vehicle), vehicle.registration].filter(Boolean).join(" · "),
                })),
              ]}
            />
          ) : null}
          {chosen ? (
            <div className={cls("chosen")}>
              <span className={cls("chosenTile")} aria-hidden="true">
                <Icon name="car" size={30} />
              </span>
              <span className={cls("chosenText")}>
                <strong>{vehicleName(chosen)}</strong>
                <span>
                  {[
                    VEHICLE_TYPE_LABELS[chosen.vehicleType],
                    chosen.year === null ? null : String(chosen.year),
                    chosen.registration,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
            </div>
          ) : (
            <div className={cls("fields")}>
              <SelectField
                label={t.vehicleType}
                required
                value={vehicleType}
                onChange={(event) => {
                  setVehicleType(VEHICLE_TYPES.find((v) => v === event.target.value) ?? "car");
                }}
                options={VEHICLE_TYPES.map((value) => ({
                  value,
                  label: VEHICLE_TYPE_LABELS[value],
                }))}
              />
              <TextField
                label={t.make}
                maxLength={60}
                value={make}
                onChange={(event) => {
                  setMake(event.target.value);
                }}
              />
              <TextField
                label={t.model}
                maxLength={60}
                value={model}
                onChange={(event) => {
                  setModel(event.target.value);
                }}
              />
              <TextField
                label={t.registration}
                hint={t.registrationHint}
                maxLength={15}
                value={registration}
                error={errors["registration"]}
                onChange={(event) => {
                  setRegistration(event.target.value);
                }}
              />
            </div>
          )}
        </FormSection>

        <FormSection id="req-where" number={2} title={t.where} tag={t.required}>
          <LocationPicker
            value={location}
            onChange={setLocation}
            label={t.whereLabel}
            hint={t.whereHint}
          />
          {errors["location"] ? <p className="field__error">{errors["location"]}</p> : null}
          <div className={cls("fields")}>
            <TextField
              label={t.locationNote}
              hint={t.locationNoteHint}
              maxLength={200}
              value={locationNote}
              onChange={(event) => {
                setLocationNote(event.target.value);
              }}
            />
            {!provider ? (
              <SelectField
                label={t.radius}
                required
                value={String(radiusKm)}
                onChange={(event) => {
                  setRadiusKm(Number(event.target.value));
                }}
                options={[10, 25, 50, 100].map((km) => ({
                  value: String(km),
                  label: fill(t.km, { km }),
                }))}
              />
            ) : null}
          </div>
        </FormSection>

        <FormSection id="req-what" number={3} title={t.what} tag={t.required}>
          <TextArea
            label={t.describe}
            hint={t.describeHint}
            required
            maxLength={2000}
            value={description}
            error={errors["description"]}
            onChange={(event) => {
              setDescription(event.target.value);
            }}
          />
          <p className={cls("counter")} aria-hidden="true">
            {description.length}/2000
          </p>
          <div className={cls("fields")}>
            <SelectField
              label={t.howSoon}
              required
              value={urgency}
              onChange={(event) => {
                setUrgency(REQUEST_URGENCIES.find((u) => u === event.target.value) ?? "routine");
              }}
              options={REQUEST_URGENCIES.map((value) => ({ value, label: titleCase(value) }))}
            />
          </div>
        </FormSection>

        <FormSection id="req-service" number={4} title={t.serviceType} tag={t.required}>
          <SelectField
            label={t.serviceType}
            required
            value={category}
            onChange={(event) => {
              setCategory(PROVIDER_CATEGORIES.find((c) => c === event.target.value) ?? "workshop");
            }}
            options={(provider?.categories ?? PROVIDER_CATEGORIES).map((value) => ({
              value,
              label: CATEGORY_LABELS[value],
            }))}
          />
        </FormSection>

        {failure ? (
          <Notice tone="danger" live="assertive">
            <p>{failure}</p>
          </Notice>
        ) : null}

        <div className={cls("submitBar")}>
          <p className={cls("submitNote")}>
            <Icon name="shield" size={26} />
            <span>{localizeFixed(QUOTE_SCAM_WARNING)}</span>
          </p>
          <Button type="submit" large busy={busy} className={cls("submit")}>
            <Icon name="arrow" size={20} />
            {busy ? t.sending : t.send}
          </Button>
        </div>
      </form>
    </div>
  );
}

interface Step {
  id: string;
  icon: IconName;
  title: string;
  detail: string;
  done: boolean;
}

function FormSection({
  id,
  number,
  title,
  tag,
  children,
}: {
  id: string;
  number: number;
  title: string;
  tag: string;
  children: ReactNode;
}) {
  return (
    <section className={cls("section")} id={id} aria-labelledby={`${id}-title`}>
      <div className={cls("sectionHead")}>
        <h2 id={`${id}-title`}>
          {number}. {title}
        </h2>
        <span className={cls("tag")}>{tag}</span>
      </div>
      {children}
    </section>
  );
}

export default function NewRequestPage() {
  return (
    <>
      <PageHeader title={t.title} description={t.description} />
      <Suspense fallback={<Loading />}>
        <NewRequestForm />
      </Suspense>
    </>
  );
}
