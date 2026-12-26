"use client";

import { copy, fill } from "@fleettrust/copy";
import {
  CATEGORY_LABELS,
  formatDate,
  PROVIDER_CATEGORIES,
  titleCase,
  type ProviderCategory,
  type ProviderProfileDto,
  type VerificationCaseDto,
  VEHICLE_TYPE_LABELS,
  VEHICLE_TYPES,
} from "@fleettrust/types";
import { type SubmitEvent, use, useState } from "react";

import { Button } from "@/components/button";
import { Checkbox, TextArea, TextField } from "@/components/field";
import { Badge, ErrorNotice, Loading, Notice } from "@/components/feedback";
import { Icon } from "@/components/icon";
import { PageHeader } from "@/components/layout";
import { errorMessage } from "@fleettrust/sdk";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import { BriefcaseIcon, pcls, SectionCard } from "../org-ui";

const t = copy.web.org.profile;
const provider = copy.web.org.provider;

type VehicleType = (typeof VEHICLE_TYPES)[number];

const DESCRIPTION_MAX = 2000;

function toggle<T>(values: readonly T[], value: T, on: boolean): T[] {
  return on ? [...new Set([...values, value])] : values.filter((entry) => entry !== value);
}

function ProfileForm({
  orgId,
  profile,
  cases,
}: {
  orgId: string;
  profile: ProviderProfileDto;
  cases: readonly VerificationCaseDto[];
}) {
  const { api } = useSession();
  const [tradingName, setTradingName] = useState(profile.tradingName ?? "");
  const [legalName, setLegalName] = useState(profile.legalName ?? "");
  const [slug, setSlug] = useState(profile.slug ?? "");
  const [description, setDescription] = useState(profile.description ?? "");
  const [categories, setCategories] = useState<ProviderCategory[]>(profile.categories);
  const [vehicleTypes, setVehicleTypes] = useState<VehicleType[]>(profile.vehicleTypes);
  const [phone, setPhone] = useState(profile.contactPhone ?? "");
  const [email, setEmail] = useState(profile.contactEmail ?? "");
  const [website, setWebsite] = useState(profile.website ?? "");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      slug.trim() !== "" &&
      !/^[a-z0-9](?:[a-z0-9-]{1,58})[a-z0-9]$/.test(slug.trim().toLowerCase())
    ) {
      setMessage({ ok: false, text: t.slugInvalid });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      await api.updateProviderProfile(orgId, {
        ...(slug.trim() ? { slug: slug.trim() } : {}),
        tradingName: tradingName.trim() || null,
        legalName: legalName.trim() || null,
        description: description.trim() || null,
        categories,
        vehicleTypes,
        contactPhone: phone.trim() || null,
        contactEmail: email.trim() || null,
        website: website.trim() || null,
      });
      setMessage({ ok: true, text: t.saved });
    } catch (failure) {
      setMessage({ ok: false, text: errorMessage(failure) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={pcls("stack")} onSubmit={(event) => void submit(event)} noValidate>
      <SectionCard
        id="profile-basics"
        icon={<BriefcaseIcon size={26} />}
        title={t.basics}
        lead={t.basicsLead}
      >
        <div className={pcls("formGrid")}>
          <TextField
            label={t.tradingName}
            hint={t.tradingNameHint}
            required
            maxLength={120}
            value={tradingName}
            onChange={(event) => {
              setTradingName(event.target.value);
            }}
          />
          <TextField
            label={t.legalName}
            required
            maxLength={200}
            value={legalName}
            onChange={(event) => {
              setLegalName(event.target.value);
            }}
          />
          <div className={pcls("full")}>
            <TextField
              label={t.slug}
              hint={t.slugHint}
              required
              maxLength={60}
              value={slug}
              onChange={(event) => {
                setSlug(event.target.value);
              }}
            />
          </div>
          <div className={pcls("full")}>
            <TextArea
              label={t.descriptionLabel}
              maxLength={DESCRIPTION_MAX}
              rows={4}
              value={description}
              onChange={(event) => {
                setDescription(event.target.value);
              }}
            />
            <p className={pcls("counter")}>
              {fill(t.characters, { count: description.length, max: DESCRIPTION_MAX })}
            </p>
          </div>
        </div>
      </SectionCard>

      <SectionCard id="profile-work" icon="tools" title={t.whatYouDo} lead={t.whatYouDoLead}>
        <div className={pcls("formGrid")}>
          <fieldset className={`field ${pcls("chips")}`}>
            <legend className="field__label">{t.categories}</legend>
            <div className={pcls("chipGrid")}>
              {PROVIDER_CATEGORIES.map((category) => (
                <Checkbox
                  key={category}
                  label={CATEGORY_LABELS[category]}
                  checked={categories.includes(category)}
                  onChange={(event) => {
                    setCategories(toggle(categories, category, event.target.checked));
                  }}
                />
              ))}
            </div>
          </fieldset>
          <fieldset className={`field ${pcls("chips")}`}>
            <legend className="field__label">{t.vehicleTypes}</legend>
            <div className={pcls("chipGrid")}>
              {VEHICLE_TYPES.map((type) => (
                <Checkbox
                  key={type}
                  label={VEHICLE_TYPE_LABELS[type]}
                  checked={vehicleTypes.includes(type)}
                  onChange={(event) => {
                    setVehicleTypes(toggle(vehicleTypes, type, event.target.checked));
                  }}
                />
              ))}
            </div>
          </fieldset>
        </div>
      </SectionCard>

      <SectionCard id="profile-contact" icon="message" title={t.contact} lead={t.contactNote}>
        <div className={pcls("formGrid", "formGrid3")}>
          <TextField
            label={t.phone}
            hint={t.phoneHint}
            type="tel"
            autoComplete="tel"
            value={phone}
            onChange={(event) => {
              setPhone(event.target.value);
            }}
          />
          <TextField
            label={t.email}
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
            }}
          />
          <TextField
            label={t.website}
            hint={t.websiteHint}
            type="url"
            value={website}
            onChange={(event) => {
              setWebsite(event.target.value);
            }}
          />
        </div>
      </SectionCard>

      <VerificationCard cases={cases} />

      <div className={pcls("saveBar")}>
        <div className={pcls("saveStatus")}>
          {message ? (
            <Notice tone={message.ok ? "success" : "danger"} live="polite">
              <p>{message.text}</p>
            </Notice>
          ) : (
            <p className={pcls("saveHint")}>
              <Icon name="clock" size={18} />
              {t.description}
            </p>
          )}
        </div>
        <Button type="submit" busy={busy}>
          <Icon name="check" size={18} />
          {t.saveDraft}
        </Button>
      </div>
    </form>
  );
}

/** What FleetTrust has checked so far. Verification is based on documents; no plan buys it. */
function VerificationCard({ cases }: { cases: readonly VerificationCaseDto[] }) {
  const approved = cases.filter((entry) => entry.status === "approved");
  return (
    <SectionCard
      id="profile-verification"
      icon="shield"
      title={provider.verification}
      lead={provider.verificationBody}
    >
      <div className={pcls("verifyRow")}>
        <span className={pcls("seal", approved.length > 0 && "sealGood")} aria-hidden="true">
          <Icon name={approved.length > 0 ? "check" : "shield"} size={34} />
        </span>
        <div className={pcls("verifyText")}>
          <p className={pcls("verifyTitle")}>
            {approved.length > 0
              ? provider.verifiedTitle
              : cases.length > 0
                ? provider.inProgressTitle
                : provider.notVerifiedTitle}
          </p>
          {cases.length === 0 ? (
            <p className={pcls("muted")}>{provider.noVerification}</p>
          ) : (
            <ul className={pcls("checkList")}>
              {cases.map((entry) => (
                <li key={entry.id}>
                  <span
                    className={pcls("checkDot", entry.status === "approved" && "checkDotGood")}
                    aria-hidden="true"
                  >
                    <Icon name={entry.status === "approved" ? "check" : "clock"} size={14} />
                  </span>
                  <span>{titleCase(entry.badgeType)}</span>
                  <Badge tone={entry.status === "approved" ? "verified" : "neutral"}>
                    {titleCase(entry.status)}
                  </Badge>
                  {entry.decidedAt ? (
                    <span className={pcls("muted")}>
                      {fill(provider.lastDecision, { date: formatDate(entry.decidedAt) })}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </SectionCard>
  );
}

export default function ProviderProfilePage(props: PageProps<"/app/o/[orgId]/profile">) {
  const { orgId } = use(props.params);
  const { api } = useSession();
  const data = useLoad(async () => {
    const [profile, cases] = await Promise.all([
      api.providerProfile(orgId),
      api.verificationCases(orgId).catch(() => []),
    ]);
    return { profile, cases };
  }, `profile-${orgId}`);
  return (
    <>
      <PageHeader title={t.title} description={t.lede} />
      {data.status === "loading" ? <Loading /> : null}
      {data.status === "error" ? <ErrorNotice error={data.error} onRetry={data.reload} /> : null}
      {data.status === "ready" ? (
        <ProfileForm orgId={orgId} profile={data.data.profile} cases={data.data.cases} />
      ) : null}
    </>
  );
}
