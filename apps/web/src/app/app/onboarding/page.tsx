"use client";

import { copy } from "@fleettrust/copy";
import type { OrganizationKind } from "@fleettrust/types";
import Image, { type StaticImageData } from "next/image";
import { useRouter } from "next/navigation";
import { type SubmitEvent, useState } from "react";

import { Button, ButtonLink } from "@/components/button";
import { TextField } from "@/components/field";
import { Notice } from "@/components/feedback";
import { Icon, type IconName } from "@/components/icon";
import { useAccount } from "@/lib/account";
import { errorMessage } from "@fleettrust/sdk";
import { PHOTOS } from "@/lib/photos";
import { useSession } from "@/lib/session";

import serviceTowing from "../../../../public/images/service-towing.webp";
import styles from "./onboarding.module.css";

const t = copy.web.app.onboarding;

const cls = (...names: string[]): string => names.map((name) => styles[name] ?? "").join(" ");

type Path = "personal" | OrganizationKind;

const PATHS: {
  value: Path;
  icon: IconName;
  photo: StaticImageData;
  title: string;
  text: string;
}[] = [
  {
    value: "personal",
    icon: "user",
    photo: PHOTOS.coastalDriver,
    get title() {
      return t.personalTitle;
    },
    get text() {
      return t.personalText;
    },
  },
  {
    value: "provider",
    icon: "wrench",
    photo: PHOTOS.workshopOwner,
    get title() {
      return t.providerTitle;
    },
    get text() {
      return t.providerText;
    },
  },
  {
    value: "fleet",
    icon: "tow",
    photo: serviceTowing,
    get title() {
      return t.fleetTitle;
    },
    get text() {
      return t.fleetText;
    },
  },
];

/** The three steps across the top: done steps get a tick, the current one is filled. */
function Steps({ current }: { current: 1 | 2 | 3 }) {
  const labels = [t.progressName, t.progressRole, t.progressFinish];
  return (
    <ol className={cls("steps")} aria-label={t.progressLabel}>
      {labels.map((label, index) => {
        const number = index + 1;
        const state = number < current ? "done" : number === current ? "current" : "next";
        return (
          <li
            key={label}
            className={cls("stepItem", state)}
            aria-current={state === "current" ? "step" : undefined}
          >
            <span className={cls("stepDot")} aria-hidden="true">
              {state === "done" ? <Icon name="check" size={18} /> : number}
            </span>
            <span className={cls("stepLabel")}>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** First-run setup: a display name, then the person's path. Only what's needed, nothing more. */
export default function OnboardingPage() {
  const { api } = useSession();
  const { me, refresh } = useAccount();
  const router = useRouter();
  const [name, setName] = useState(me.displayName ?? "");
  const [path, setPath] = useState<Path>("personal");
  const [orgName, setOrgName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const nameDone = name.trim().length >= 1 && name.trim().length <= 50;
  const pathDone = path === "personal" || orgName.trim().length >= 2;
  const current = !nameDone ? 1 : !pathDone ? 2 : 3;

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const displayName = name.trim();
    if (displayName.length < 1 || displayName.length > 50) {
      setError(t.nameInvalid);
      return;
    }
    if (path !== "personal" && orgName.trim().length < 2) {
      setError(t.orgMissing);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (displayName !== me.displayName) await api.updateMe({ displayName });
      let destination = "/app";
      if (path !== "personal") {
        const created = await api.createOrganization({ kind: path, name: orgName.trim() });
        destination = `/app/o/${created.organization.id}`;
      }
      await refresh();
      router.push(destination);
    } catch (failure) {
      setError(errorMessage(failure));
      setBusy(false);
    }
  }

  return (
    <div className={cls("page")}>
      <header className={cls("header")}>
        <title>{`${t.title} · FleetTrust`}</title>
        <div>
          <h1>{t.title}</h1>
          <span className={cls("rule")} aria-hidden="true" />
          <p className={cls("lede")}>{t.description}</p>
        </div>
        <Steps current={current} />
      </header>

      <form className={cls("form")} onSubmit={(event) => void submit(event)} noValidate>
        <section className={cls("card", "nameCard")} aria-labelledby="step-name">
          <h2 id="step-name">{t.stepName}</h2>
          <TextField
            label={t.displayName}
            hint={t.displayNameHint}
            required
            maxLength={50}
            autoComplete="nickname"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
        </section>

        <section className={cls("roles")} aria-labelledby="step-path">
          <h2 id="step-path">{t.stepPath}</h2>
          <fieldset className={cls("roleSet")}>
            <legend className="visually-hidden">{t.pathLegend}</legend>
            <div className={cls("roleGrid")}>
              {PATHS.map((option) => (
                <label key={option.value} className={cls("role")}>
                  <span className={cls("roleHead")}>
                    <span className={cls("roleIcon")} aria-hidden="true">
                      <Icon name={option.icon} size={22} />
                    </span>
                    <span className={cls("roleTitle")}>{option.title}</span>
                  </span>
                  <span className={cls("rolePhoto")}>
                    <Image
                      src={option.photo}
                      alt=""
                      sizes="(max-width: 900px) 100vw, 33vw"
                      className={cls("roleImage")}
                    />
                  </span>
                  <span className={cls("roleText")}>{option.text}</span>
                  <span className={cls("rolePick")}>
                    <input
                      type="radio"
                      name="path"
                      value={option.value}
                      checked={path === option.value}
                      onChange={() => {
                        setPath(option.value);
                      }}
                    />
                    <span aria-hidden="true">{path === option.value ? t.chosen : t.choose}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          {path !== "personal" ? (
            <div className={cls("card", "orgCard")}>
              <TextField
                label={path === "provider" ? t.businessName : t.fleetName}
                required
                maxLength={100}
                autoComplete="organization"
                value={orgName}
                onChange={(event) => {
                  setOrgName(event.target.value);
                }}
              />
            </div>
          ) : null}
        </section>

        {error ? (
          <Notice tone="danger" live="assertive">
            <p>{error}</p>
          </Notice>
        ) : null}
        <div className={cls("actions")}>
          <Button type="submit" busy={busy} large>
            {busy ? t.saving : t.continue}
            <Icon name="arrow" size={20} />
          </Button>
          <ButtonLink variant="ghost" href="/app">
            {t.skip}
          </ButtonLink>
        </div>
      </form>
    </div>
  );
}
