"use client";

import { copy, fill } from "@fleettrust/copy";
import { errorMessage } from "@fleettrust/sdk";
import { type FeatureSettingDto, formatDateTime } from "@fleettrust/types";
import { type SubmitEvent, useState } from "react";

import { Button } from "@/components/button";
import { TextArea, TextField } from "@/components/field";
import { ErrorNotice, Loading, Notice } from "@/components/feedback";
import { PageHeader } from "@/components/layout";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import { cx, Disc, ExtraIcon, Switch } from "../admin-ui";

const t = copy.web.admin.features;

/** One setting as a row: icon, name and description, and an editor that fits its type. */
function SettingRow({
  setting,
  onSaved,
}: {
  setting: FeatureSettingDto;
  onSaved: (s: FeatureSettingDto) => void;
}) {
  const { api } = useSession();
  const [value, setValue] = useState<unknown>(setting.value);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const kind =
    typeof setting.defaultValue === "boolean"
      ? "boolean"
      : typeof setting.defaultValue === "number"
        ? "number"
        : "text";
  const headingId = `setting-${setting.key.replace(/[^a-z0-9_-]/gi, "-")}`;

  async function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const next =
        kind === "text" && typeof value === "string" && value.trim() === "" ? null : value;
      onSaved(await api.setFeatureSetting(setting.key, next));
      setMessage({ ok: true, text: t.saved });
    } catch (failure) {
      setMessage({ ok: false, text: errorMessage(failure) });
    } finally {
      setBusy(false);
    }
  }

  const saveButton = (
    <Button type="submit" variant="secondary" busy={busy}>
      {t.save}
    </Button>
  );

  return (
    <li className={cx("setting")}>
      <Disc icon={kind === "boolean" ? "sliders" : kind === "number" ? "chart" : "message"} />
      <form
        className={cx("settingBody")}
        aria-labelledby={headingId}
        onSubmit={(event) => void save(event)}
      >
        <div className={cx("settingTop")}>
          <div className={cx("settingText")}>
            <h2 id={headingId}>{setting.label}</h2>
            <p>{setting.description}</p>
          </div>
          {kind === "boolean" ? (
            <div className={cx("settingControls")}>
              <Switch
                label={setting.label}
                stateText={value === true ? t.on : t.off}
                checked={value === true}
                onChange={(event) => {
                  setValue(event.target.checked);
                }}
              />
              {saveButton}
            </div>
          ) : null}
        </div>
        {kind === "number" ? (
          <div className={cx("searchRow")}>
            <TextField
              label={t.value}
              type="number"
              value={typeof value === "number" ? String(value) : ""}
              onChange={(event) => {
                setValue(Number(event.target.value));
              }}
            />
            {saveButton}
          </div>
        ) : null}
        {kind === "text" ? (
          <>
            <TextArea
              label={t.text}
              hint={setting.editor?.emptyHint ?? t.emptyHint}
              maxLength={setting.editor?.maxLength ?? 280}
              value={typeof value === "string" ? value : ""}
              onChange={(event) => {
                setValue(event.target.value);
              }}
            />
            <div>{saveButton}</div>
          </>
        ) : null}
        <p className={cx("settingMeta")}>
          {[
            fill(t.default, { value: JSON.stringify(setting.defaultValue) }),
            setting.public ? t.public : t.serverOnly,
            setting.updatedAt
              ? fill(t.lastChanged, {
                  time: formatDateTime(setting.updatedAt),
                  by: setting.updatedBy ?? t.staff,
                })
              : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {message ? (
          <Notice tone={message.ok ? "success" : "danger"} live="polite">
            <p>{message.text}</p>
          </Notice>
        ) : null}
      </form>
    </li>
  );
}

/**
 * Feature settings (super admins). A fixed list of real server-side settings; there are no
 * switches for unbuilt features (ADR-0011). Changes are audited with the before and after.
 */
export default function FeaturesPage() {
  const { api } = useSession();
  const settings = useLoad(() => api.featureSettings(), "admin-features");
  return (
    <>
      <PageHeader title={t.title} description={t.lede} />
      {settings.status === "loading" ? <Loading /> : null}
      {settings.status === "error" ? (
        <ErrorNotice error={settings.error} onRetry={settings.reload} />
      ) : null}
      {settings.status === "ready" ? (
        <section className={cx("card")} aria-label={t.title}>
          <ul className={cx("settingList")}>
            {settings.data.map((setting) => (
              <SettingRow
                key={setting.key}
                setting={setting}
                onSaved={(saved) => {
                  settings.setData(settings.data.map((s) => (s.key === saved.key ? saved : s)));
                }}
              />
            ))}
          </ul>
          <p className={cx("strip")}>
            <ExtraIcon name="info" size={22} />
            <span className={cx("stripText")}>{t.description}</span>
          </p>
        </section>
      ) : null}
    </>
  );
}
