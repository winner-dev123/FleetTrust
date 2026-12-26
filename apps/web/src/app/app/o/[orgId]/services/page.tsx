"use client";

import { copy, fill, plural } from "@fleettrust/copy";
import {
  CATEGORY_LABELS,
  formatIndicativePrice,
  INDICATIVE_PRICE_DISCLAIMER,
  PROVIDER_CATEGORIES,
  type ProviderCategory,
  VEHICLE_TYPE_LABELS,
  VEHICLE_TYPES,
} from "@fleettrust/types";
import { type SubmitEvent, use, useState } from "react";

import { Button, ButtonLink } from "@/components/button";
import { Checkbox, SelectField, TextArea, TextField } from "@/components/field";
import { ErrorNotice, Loading, Notice } from "@/components/feedback";
import { Icon, type IconName } from "@/components/icon";
import { PageHeader } from "@/components/layout";
import { PriceFields } from "@/components/price-fields";
import { EmptyBox } from "@/components/ui";
import { errorMessage } from "@fleettrust/sdk";
import { EMPTY_PRICE, PRICE_TYPE_LABELS, priceFromDraft } from "@/lib/price";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import { pcls, SectionCard, TrashIcon } from "../org-ui";

const t = copy.web.org.services;

type VehicleType = (typeof VEHICLE_TYPES)[number];

const CATEGORY_ICONS: Record<ProviderCategory, IconName> = {
  workshop: "wrench",
  fuel_station: "fuel",
  towing: "tow",
  tyres: "tyre",
  parts: "tools",
  parking: "pin",
  mobile_mechanic: "tools",
};

function AddOffering({ orgId, onAdded }: { orgId: string; onAdded: () => void }) {
  const { api } = useSession();
  const [category, setCategory] = useState<ProviderCategory>("workshop");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [vehicleTypes, setVehicleTypes] = useState<VehicleType[]>(["car"]);
  const [atCustomer, setAtCustomer] = useState(false);
  const [price, setPrice] = useState(EMPTY_PRICE);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (name.trim().length < 2) {
      setError(t.nameTooShort);
      return;
    }
    if (vehicleTypes.length === 0) {
      setError(t.vehicleTypeMissing);
      return;
    }
    const parsed = priceFromDraft(price);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.createOffering(orgId, {
        category,
        name: name.trim(),
        description: description.trim() || null,
        vehicleTypes,
        serviceLocation: atCustomer ? "at_customer" : "at_premises",
        price: parsed.price,
      });
      setName("");
      setDescription("");
      setPrice(EMPTY_PRICE);
      onAdded();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={pcls("formStack")} onSubmit={(event) => void submit(event)} noValidate>
      <div className={pcls("formGrid")}>
        <SelectField
          label={t.category}
          required
          value={category}
          onChange={(event) => {
            setCategory(PROVIDER_CATEGORIES.find((c) => c === event.target.value) ?? "workshop");
          }}
          options={PROVIDER_CATEGORIES.map((value) => ({ value, label: CATEGORY_LABELS[value] }))}
        />
        <TextField
          label={t.serviceName}
          required
          maxLength={120}
          value={name}
          onChange={(event) => {
            setName(event.target.value);
          }}
        />
        <div className={pcls("full")}>
          <TextArea
            label={t.descriptionLabel}
            maxLength={1000}
            rows={3}
            value={description}
            onChange={(event) => {
              setDescription(event.target.value);
            }}
          />
        </div>
        <fieldset className={`field ${pcls("chips", "full")}`}>
          <legend className="field__label">{t.vehicleTypes}</legend>
          <div className={pcls("chipGrid")}>
            {VEHICLE_TYPES.map((type) => (
              <Checkbox
                key={type}
                label={VEHICLE_TYPE_LABELS[type]}
                checked={vehicleTypes.includes(type)}
                onChange={(event) => {
                  setVehicleTypes(
                    event.target.checked
                      ? [...vehicleTypes, type]
                      : vehicleTypes.filter((entry) => entry !== type),
                  );
                }}
              />
            ))}
          </div>
        </fieldset>
        <div className={pcls("full")}>
          <Checkbox
            label={t.atCustomer}
            hint={t.atCustomerHint}
            checked={atCustomer}
            onChange={(event) => {
              setAtCustomer(event.target.checked);
            }}
          />
        </div>
      </div>
      <PriceFields value={price} onChange={setPrice} />
      {error ? (
        <Notice tone="danger" live="assertive">
          <p>{error}</p>
        </Notice>
      ) : null}
      <div>
        <Button type="submit" busy={busy}>
          <Icon name="plus" size={18} />
          {t.add}
        </Button>
      </div>
    </form>
  );
}

/** Services and indicative prices. Customers never buy through FleetTrust (FR-07). */
export default function ServicesPage(props: PageProps<"/app/o/[orgId]/services">) {
  const { orgId } = use(props.params);
  const { api } = useSession();
  const offerings = useLoad(() => api.offerings(orgId), `offerings-${orgId}`);
  const [message, setMessage] = useState<string | null>(null);
  const [category, setCategory] = useState<ProviderCategory | "all">("all");
  const [query, setQuery] = useState("");

  const all = offerings.status === "ready" ? offerings.data : [];
  const used = PROVIDER_CATEGORIES.filter((value) =>
    all.some((offering) => offering.category === value),
  );
  const needle = query.trim().toLowerCase();
  const shown = all.filter(
    (offering) =>
      (category === "all" || offering.category === category) &&
      (needle === "" ||
        `${offering.name} ${offering.description ?? ""} ${CATEGORY_LABELS[offering.category]}`
          .toLowerCase()
          .includes(needle)),
  );

  return (
    <>
      <PageHeader
        eyebrow={t.eyebrow}
        title={t.title}
        description={t.lede}
        actions={
          <ButtonLink href="#add-service">
            <Icon name="plus" size={18} />
            {t.addTitle}
          </ButtonLink>
        }
      />
      {message ? (
        <Notice tone="danger" live="assertive">
          <p>{message}</p>
        </Notice>
      ) : null}
      {offerings.status === "loading" ? <Loading /> : null}
      {offerings.status === "error" ? (
        <ErrorNotice error={offerings.error} onRetry={offerings.reload} />
      ) : null}
      {offerings.status === "ready" ? (
        <div className={pcls("split", "splitSideFirst")}>
          <aside className={pcls("side")} aria-labelledby="services-browse">
            <h2 id="services-browse" className={pcls("sideTitle")}>
              {t.browse}
            </h2>
            <ul className={pcls("filterList")}>
              <li>
                <button
                  type="button"
                  className={pcls("filterItem")}
                  aria-pressed={category === "all"}
                  onClick={() => {
                    setCategory("all");
                  }}
                >
                  <span className={pcls("filterIcon")} aria-hidden="true">
                    <Icon name="sliders" size={18} />
                  </span>
                  <span className={pcls("filterLabel")}>{t.allServices}</span>
                  <span className={pcls("filterCount")}>{all.length}</span>
                </button>
              </li>
              {used.map((value) => (
                <li key={value}>
                  <button
                    type="button"
                    className={pcls("filterItem")}
                    aria-pressed={category === value}
                    onClick={() => {
                      setCategory(value);
                    }}
                  >
                    <span className={pcls("filterIcon")} aria-hidden="true">
                      <Icon name={CATEGORY_ICONS[value]} size={18} />
                    </span>
                    <span className={pcls("filterLabel")}>{CATEGORY_LABELS[value]}</span>
                    <span className={pcls("filterCount")}>
                      {all.filter((offering) => offering.category === value).length}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <div className={pcls("noteCard")}>
              <p className={pcls("noteTitle")}>
                <Icon name="shield" size={18} />
                {t.noteTitle}
              </p>
              <p>{fill(t.customersSee, { disclaimer: INDICATIVE_PRICE_DISCLAIMER })}</p>
            </div>
          </aside>

          <div className={pcls("main")}>
            {all.length > 0 ? (
              <div className={pcls("toolbar")}>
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
              </div>
            ) : null}
            {all.length === 0 ? (
              <EmptyBox icon="tools">
                <p>
                  <strong>{t.emptyTitle}</strong>
                </p>
                <p>{t.emptyBody}</p>
              </EmptyBox>
            ) : shown.length === 0 ? (
              <EmptyBox icon="search">
                <p>{t.noMatch}</p>
              </EmptyBox>
            ) : (
              <div className={pcls("cardTableWrap")} role="region" aria-label={t.yourServices}>
                <table className={pcls("cardTable")}>
                  <caption className="visually-hidden">{t.yourServices}</caption>
                  <thead className="visually-hidden">
                    <tr>
                      <th scope="col">{t.service}</th>
                      <th scope="col">{t.details}</th>
                      <th scope="col">{t.price}</th>
                      <th scope="col">{t.actions}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((offering) => (
                      <tr key={offering.id} className={pcls("serviceCard")}>
                        <td className={pcls("serviceHead")}>
                          <span className={pcls("serviceIcon")} aria-hidden="true">
                            <Icon name={CATEGORY_ICONS[offering.category]} size={26} />
                          </span>
                          <strong className={pcls("serviceName")}>{offering.name}</strong>{" "}
                          <span className={pcls("tag")}>{CATEGORY_LABELS[offering.category]}</span>
                        </td>
                        <td className={pcls("serviceBody")}>
                          {offering.description ? <p>{offering.description}</p> : null}
                          <p className={pcls("serviceMeta")}>
                            {offering.vehicleTypes
                              .map((type) => VEHICLE_TYPE_LABELS[type])
                              .join(", ")}
                            {offering.serviceLocation === "at_customer" ? ` · ${t.atCustomer}` : ""}
                          </p>
                        </td>
                        <td className={pcls("servicePrice")}>
                          <span className={pcls("priceLabel")}>
                            {PRICE_TYPE_LABELS[offering.price.type]}
                          </span>
                          <span className={pcls("priceValue")}>
                            {formatIndicativePrice(offering.price)}
                          </span>
                        </td>
                        <td className={pcls("serviceActions")}>
                          <Button
                            variant="ghost"
                            onClick={() =>
                              void api
                                .deleteOffering(orgId, offering.id)
                                .then(offerings.reload, (e: unknown) => {
                                  setMessage(errorMessage(e));
                                })
                            }
                          >
                            <TrashIcon size={18} />
                            {fill(t.remove, { name: offering.name })}
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : null}
      <div id="add-service" className={pcls("anchor")}>
        <SectionCard id="services-add" icon="plus" title={t.addTitle} lead={t.addLead}>
          <AddOffering orgId={orgId} onAdded={offerings.reload} />
        </SectionCard>
      </div>
    </>
  );
}
