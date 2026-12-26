"use client";

import { copy, fill } from "@fleettrust/copy";
import { errorMessage } from "@fleettrust/sdk";
import { CONSENT_LABELS, type ConsentStateDto, formatDateTime } from "@fleettrust/types";
import { useState } from "react";

import { useSession } from "@/lib/session";
import { leaveSignedInAreaTo } from "@/lib/session-exit";
import { useLoad } from "@/lib/use-load";

import { Button } from "./button";
import { ConfirmAction } from "./confirm-action";
import { ErrorNotice, Loading, Notice } from "./feedback";
import { Icon } from "./icon";
import styles from "./privacy-panel.module.css";

const t = copy.web.privacy;

const cls = (name: string): string => styles[name] ?? "";

/** A download tray, for the data export. */
function Download() {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height={24}
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
      viewBox="0 0 24 24"
      width={24}
    >
      <path d="M12 4v11M7 10l5 5 5-5M4 19h16" />
    </svg>
  );
}

/**
 * Privacy rights in the account page (Prompt 27): optional consents as switches, a copy of your
 * data, and deleting the account.
 */
export function PrivacyPanel() {
  const { api, signOut } = useSession();
  const consents = useLoad(() => api.consents(), "consents");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function setChoice(choice: ConsentStateDto, granted: boolean) {
    setMessage(null);
    try {
      consents.setData(
        await api.recordConsent({
          purpose: choice.purpose,
          version: choice.currentVersion,
          granted,
        }),
      );
      setMessage({ ok: true, text: copy.web.app.account.saved });
    } catch (failure) {
      setMessage({ ok: false, text: errorMessage(failure) });
    }
  }

  async function download() {
    setBusy(true);
    setMessage(null);
    try {
      const data = await api.exportMyData();
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = "fleettrust-data.json";
      link.click();
      URL.revokeObjectURL(url);
      setMessage({ ok: true, text: t.downloading });
    } catch (failure) {
      setMessage({ ok: false, text: errorMessage(failure) });
    } finally {
      setBusy(false);
    }
  }

  const optional = consents.status === "ready" ? consents.data.filter((c) => !c.required) : [];

  return (
    <section className={cls("panel")} aria-labelledby="privacy-title">
      <div className={cls("head")}>
        <span className={cls("disc")} aria-hidden="true">
          <Icon name="shield" size={24} />
        </span>
        <h2 id="privacy-title">{t.title}</h2>
      </div>

      {message ? (
        <Notice tone={message.ok ? "success" : "danger"} live="polite">
          <p>{message.text}</p>
        </Notice>
      ) : null}

      <div className={cls("choices")}>
        <h3>{t.choicesTitle}</h3>
        {consents.status === "loading" ? <Loading /> : null}
        {consents.status === "error" ? (
          <ErrorNotice error={consents.error} onRetry={consents.reload} />
        ) : null}
        {optional.length > 0 ? (
          <ul className={cls("switches")}>
            {optional.map((choice) => {
              const id = `consent-${choice.purpose}`;
              const on = choice.granted === true;
              return (
                <li key={choice.purpose}>
                  <span className={cls("switchText")}>
                    <label htmlFor={id}>{CONSENT_LABELS[choice.purpose]}</label>
                    <span id={`${id}-hint`}>
                      {choice.recordedAt
                        ? fill(t.lastChanged, { time: formatDateTime(choice.recordedAt) })
                        : t.offByDefault}
                    </span>
                  </span>
                  <span className={cls("switch")}>
                    <input
                      id={id}
                      type="checkbox"
                      role="switch"
                      checked={on}
                      aria-describedby={`${id}-hint`}
                      onChange={(event) => void setChoice(choice, event.target.checked)}
                    />
                    <span className={cls("state")} aria-hidden="true">
                      {on ? t.on : t.off}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>

      <div className={cls("pair")}>
        <div className={cls("box")}>
          <span className={cls("boxIcon")} aria-hidden="true">
            <Download />
          </span>
          <div className={cls("boxBody")}>
            <h3>{t.copyTitle}</h3>
            <p>{t.copyBody}</p>
            <div>
              <Button variant="secondary" busy={busy} onClick={() => void download()}>
                <Download />
                {t.download}
              </Button>
            </div>
          </div>
        </div>
        <div className={cls("box")}>
          <span className={cls("boxIcon")} aria-hidden="true">
            <Icon name="user" size={24} />
          </span>
          <div className={cls("boxBody")}>
            <h3>{t.deleteTitle}</h3>
            <p>{t.deleteBody}</p>
            <ConfirmAction
              label={t.deleteButton}
              phrase={t.deletePhrase}
              consequence={t.deleteConsequence}
              onConfirm={async () => {
                await api.deleteAccount("account.delete");
                leaveSignedInAreaTo("/");
                await signOut();
              }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
