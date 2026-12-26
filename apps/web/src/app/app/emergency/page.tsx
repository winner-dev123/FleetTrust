"use client";

import { copy, fill, plural } from "@fleettrust/copy";
import {
  INCIDENT_CATEGORIES,
  INCIDENT_CATEGORY_LABELS,
  type PersonDto,
  type TrustedContactDto,
  localizeFixed,
} from "@fleettrust/types";
import { useRouter } from "next/navigation";
import { type ReactNode, type SubmitEvent, useState } from "react";

import { Button, ButtonLink } from "@/components/button";
import { Checkbox, TextArea, TextField } from "@/components/field";
import { Badge, ErrorNotice, Loading, Notice } from "@/components/feedback";
import { Icon } from "@/components/icon";
import { LocationPicker, type PickedLocation } from "@/components/location-picker";
import { EmptyBox, TrustNote } from "@/components/ui";
import { errorMessage } from "@fleettrust/sdk";
import { formatDateTime, titleCase } from "@fleettrust/types";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import styles from "./emergency.module.css";
import { initials } from "./initials";

const t = copy.web.app.emergency;

const cls = (...names: string[]): string => names.map((name) => styles[name] ?? "").join(" ");

type Category = (typeof INCIDENT_CATEGORIES)[number];

/** Handset with sound waves (24px grid, 1.8 stroke), for the "call first" step. */
function PhoneIcon({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 4h3.2l1.6 4-2 1.3a11 11 0 0 0 5 5l1.3-2 4 1.6V17a2 2 0 0 1-2 2A15 15 0 0 1 3 6a2 2 0 0 1 2-2Z" />
      <path d="M15 3.5a6 6 0 0 1 5.5 5.5M15 7a2.6 2.6 0 0 1 2 2" />
    </svg>
  );
}

/** The numbered step header used by all three cards: icon disc, "Step n", title and a line. */
function StepHead({
  number,
  id,
  icon,
  title,
  body,
  danger,
}: {
  number: number;
  id: string;
  icon: ReactNode;
  title: string;
  body?: ReactNode;
  danger?: boolean;
}) {
  return (
    <div className={cls("stepHead")}>
      <span className={cls("disc", danger ? "discDanger" : "discSoft")} aria-hidden="true">
        {icon}
      </span>
      <div className={cls("stepText")}>
        <p className={cls("stepNumber")}>{fill(t.step, { number })}</p>
        <h2 id={id}>{title}</h2>
        {body}
      </div>
    </div>
  );
}

/** Raise an alert. One confirmation step guards against accidental taps; retries are idempotent. */
function RaiseAlert({ contacts }: { contacts: TrustedContactDto[] }) {
  const { api } = useSession();
  const router = useRouter();
  const active = contacts.filter((c) => c.role === "my_contact" && c.status === "active");
  const [category, setCategory] = useState<Category>("breakdown");
  const [note, setNote] = useState("");
  const [shareLocation, setShareLocation] = useState(true);
  const [location, setLocation] = useState<PickedLocation | null>(null);
  const [nearby, setNearby] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // One ID per alert: pressing send twice, or retrying after a network error, can't duplicate it.
  const [clientIncidentId] = useState(() => crypto.randomUUID());

  function review(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (shareLocation && !location) {
      setError(t.locationMissing);
      return;
    }
    if (active.length === 0 && !nearby) {
      setError(t.noContactsError);
      return;
    }
    setError(null);
    setConfirming(true);
  }

  async function send() {
    setBusy(true);
    setError(null);
    try {
      const incident = await api.raiseIncident({
        clientIncidentId,
        category,
        note: note.trim() === "" ? null : note.trim(),
        shareLocation,
        location:
          shareLocation && location
            ? { lat: location.lat, lng: location.lng, accuracyM: location.accuracyM }
            : null,
        notifyNearbyProviders: nearby,
      });
      router.push(`/app/emergency/${incident.id}`);
    } catch (failure) {
      setError(errorMessage(failure));
      setBusy(false);
    }
  }

  return (
    <section className={cls("step", "stepAlert")} aria-labelledby="raise-heading">
      <StepHead
        number={2}
        id="raise-heading"
        icon={<Icon name="bell" size={26} />}
        title={t.sendAnAlert}
        body={<p className={cls("stepLede")}>{t.alertBody}</p>}
      />
      <form className={cls("alertForm")} onSubmit={review} noValidate>
        <div className={cls("alertColumn")}>
          <fieldset className={cls("categories")}>
            <legend className="field__label">{t.whatsHappening}</legend>
            <div className={cls("chips")}>
              {INCIDENT_CATEGORIES.map((value) => (
                <label key={value} className={cls("chip")}>
                  <input
                    type="radio"
                    name="category"
                    value={value}
                    checked={category === value}
                    onChange={() => {
                      setCategory(value);
                    }}
                  />
                  <span>{INCIDENT_CATEGORY_LABELS[value]}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <TextArea
            label={t.note}
            hint={t.noteHint}
            maxLength={500}
            rows={3}
            value={note}
            onChange={(event) => {
              setNote(event.target.value);
            }}
          />
        </div>
        <div className={cls("alertColumn")}>
          <Checkbox
            label={t.shareLocation}
            hint={t.shareLocationHint}
            checked={shareLocation}
            onChange={(event) => {
              setShareLocation(event.target.checked);
            }}
          />
          {shareLocation ? (
            <LocationPicker value={location} onChange={setLocation} label={t.yourLocation} />
          ) : null}
          <Checkbox
            label={t.nearby}
            hint={t.nearbyHint}
            checked={nearby}
            onChange={(event) => {
              setNearby(event.target.checked);
            }}
          />
        </div>
        <div className={cls("alertFoot")}>
          <p className={cls("recipients")}>
            <Icon name="users" size={18} />
            <span>
              {active.length === 0
                ? t.noContacts
                : plural(active.length, t.alertsGoTo, {
                    names: active.map((c) => c.person.displayName).join(", "),
                  })}
            </span>
          </p>
          {error ? (
            <Notice tone="danger" live="assertive">
              <p>{error}</p>
            </Notice>
          ) : null}
          {confirming ? (
            <div className={cls("confirm")} role="alertdialog" aria-labelledby="confirm-heading">
              <h3 id="confirm-heading">{t.confirmTitle}</h3>
              <p>
                {[
                  INCIDENT_CATEGORY_LABELS[category],
                  shareLocation && location
                    ? fill(t.confirmLocation, { place: location.label })
                    : t.confirmNoLocation,
                  nearby ? t.confirmNearby : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <div className="cluster">
                <Button variant="danger" large busy={busy} onClick={() => void send()} autoFocus>
                  {busy ? t.sending : t.confirmSend}
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setConfirming(false);
                  }}
                >
                  {t.goBack}
                </Button>
              </div>
            </div>
          ) : (
            <Button type="submit" variant="danger" large className={cls("sendButton")}>
              <Icon name="alert" size={20} />
              {t.send}
            </Button>
          )}
        </div>
      </form>
    </section>
  );
}

function TrustedContacts({
  contacts,
  onChange,
}: {
  contacts: TrustedContactDto[];
  onChange: () => void;
}) {
  const { api } = useSession();
  const [query, setQuery] = useState("");
  const [people, setPeople] = useState<PersonDto[] | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const mine = contacts.filter((c) => c.role === "my_contact");
  const forOthers = contacts.filter((c) => c.role === "contact_for");

  const act = async (work: () => Promise<unknown>, done: string) => {
    try {
      await work();
      setMessage({ ok: true, text: done });
      onChange();
    } catch (failure) {
      setMessage({ ok: false, text: errorMessage(failure) });
    }
  };

  async function search(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (query.trim().length < 2) return;
    try {
      setPeople(await api.searchPeople(query.trim(), 10));
    } catch (failure) {
      setMessage({ ok: false, text: errorMessage(failure) });
    }
  }

  return (
    <section className={cls("step", "stepContacts")} aria-labelledby="contacts-heading">
      <StepHead
        number={3}
        id="contacts-heading"
        icon={<Icon name="users" size={26} />}
        title={t.contacts}
        body={<p className={cls("stepLede")}>{t.contactsIntro}</p>}
      />
      {message ? (
        <Notice tone={message.ok ? "success" : "danger"} live="polite">
          <p>{message.text}</p>
        </Notice>
      ) : null}
      {mine.length === 0 ? (
        <EmptyBox icon="user">
          <p>{t.noContactsTitle}</p>
        </EmptyBox>
      ) : (
        <ul className={cls("people")}>
          {mine.map((contact) => (
            <li key={contact.id} className={cls("person")}>
              <span className={cls("avatar")} aria-hidden="true">
                {initials(contact.person.displayName)}
              </span>
              <span className={cls("personText")}>
                <strong>{contact.person.displayName}</strong>
                <span className={cls("personMeta")}>{titleCase(contact.priority)}</span>
              </span>
              <Badge tone={contact.status === "active" ? "verified" : "neutral"}>
                {contact.status === "active" && contact.muted
                  ? t.paused
                  : titleCase(contact.status)}
              </Badge>
              <Button
                variant="ghost"
                onClick={() => void act(() => api.removeTrustedContact(contact.id), t.removed)}
              >
                {fill(t.remove, { name: contact.person.displayName })}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <form className={cls("addContact")} onSubmit={(event) => void search(event)}>
        <TextField
          label={t.addContact}
          hint={t.addContactHint}
          value={query}
          maxLength={50}
          onChange={(event) => {
            setQuery(event.target.value);
          }}
        />
        <Button type="submit" variant="secondary">
          <Icon name="search" size={18} />
          {t.searchPeople}
        </Button>
      </form>
      {people ? (
        people.length === 0 ? (
          <p className="muted">{t.nobodyFound}</p>
        ) : (
          <ul className={cls("people")} aria-label={t.peopleFound}>
            {people.map((person) => (
              <li key={person.userId} className={cls("person")}>
                <span className={cls("avatar")} aria-hidden="true">
                  {initials(person.displayName)}
                </span>
                <span className={cls("personText")}>
                  <strong>{person.displayName}</strong>
                </span>
                <Button
                  variant="secondary"
                  onClick={() =>
                    void act(
                      () => api.inviteTrustedContact(person.userId),
                      fill(t.invitationSent, { name: person.displayName }),
                    )
                  }
                >
                  {fill(t.invite, { name: person.displayName })}
                </Button>
              </li>
            ))}
          </ul>
        )
      ) : null}
      {forOthers.length > 0 ? (
        <div className={cls("forOthers")}>
          <h3>{t.contactFor}</h3>
          <ul className={cls("people")}>
            {forOthers.map((contact) => (
              <li key={contact.id} className={cls("person")}>
                <span className={cls("avatar")} aria-hidden="true">
                  {initials(contact.person.displayName)}
                </span>
                <span className={cls("personText")}>
                  <strong>{contact.person.displayName}</strong>
                </span>
                <Badge tone={contact.status === "active" ? "verified" : "neutral"}>
                  {titleCase(contact.status)}
                </Badge>
                {contact.status === "pending" ? (
                  <span className="cluster">
                    <Button
                      onClick={() =>
                        void act(() => api.respondToTrustedContact(contact.id, true), t.youAccepted)
                      }
                    >
                      {t.accept}
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() =>
                        void act(
                          () => api.respondToTrustedContact(contact.id, false),
                          t.youDeclined,
                        )
                      }
                    >
                      {t.decline}
                    </Button>
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

/**
 * Emergency: official guidance first, then alerts to trusted contacts and (optionally) nearby
 * providers. Never limited by a plan (ADR-0010). Wording never implies that help is certain.
 */
export default function EmergencyPage() {
  const { api } = useSession();
  const data = useLoad(async () => {
    const [guidance, contacts, incidents] = await Promise.all([
      api.emergencyGuidance(),
      api.trustedContacts(),
      api.myIncidents(),
    ]);
    return { guidance, contacts, incidents };
  }, "emergency");

  return (
    <div className={cls("page")}>
      <header className={cls("hero")}>
        <title>{`${t.title} · FleetTrust`}</title>
        <p className="page-header__eyebrow">{t.title}</p>
        <h1>{t.heroTitle}</h1>
        <span className={cls("rule")} aria-hidden="true" />
        <p className={cls("lede")}>{t.heroLede}</p>
      </header>

      {data.status === "loading" ? <Loading /> : null}
      {data.status === "error" ? (
        <>
          <Notice tone="danger" title={t.dangerTitle}>
            <p>{t.dangerBody}</p>
          </Notice>
          <ErrorNotice error={data.error} onRetry={data.reload} />
        </>
      ) : null}
      {data.status === "ready" ? (
        <>
          {data.data.incidents
            .filter((incident) => incident.status === "active")
            .map((incident) => (
              <div key={incident.id} className={cls("activeAlert")} role="status">
                <span className={cls("disc", "discDanger")} aria-hidden="true">
                  <Icon name="alert" size={22} />
                </span>
                <div className={cls("activeText")}>
                  <strong>{t.activeAlert}</strong>
                  <span>
                    {fill(t.raised, {
                      category: incident.categoryLabel,
                      time: formatDateTime(incident.createdAt),
                    })}
                  </span>
                </div>
                <ButtonLink variant="danger" href={`/app/emergency/${incident.id}`}>
                  {t.openAlert}
                  <Icon name="next" size={18} />
                </ButtonLink>
              </div>
            ))}

          <section className={cls("step", "stepCall")} aria-labelledby="call-heading">
            <StepHead
              number={1}
              id="call-heading"
              danger
              icon={<PhoneIcon />}
              title={t.callTitle}
              body={
                <>
                  <p className={cls("guidanceLabel")}>{localizeFixed(data.data.guidance.label)}</p>
                  <p className={cls("guidanceText")}>{localizeFixed(data.data.guidance.text)}</p>
                </>
              }
            />
            {data.data.guidance.number ? (
              <div className={cls("callAction")}>
                <a className="btn btn--danger btn--lg" href={`tel:${data.data.guidance.number}`}>
                  <PhoneIcon size={22} />
                  {t.call} {data.data.guidance.number}
                </a>
              </div>
            ) : null}
            <p className={cls("disclaimer")}>{localizeFixed(data.data.guidance.disclaimer)}</p>
          </section>

          <RaiseAlert contacts={data.data.contacts} />
          <TrustedContacts contacts={data.data.contacts} onChange={data.reload} />
        </>
      ) : null}

      <TrustNote>{t.privacyNote}</TrustNote>
    </div>
  );
}
