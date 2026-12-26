"use client";

import { copy, fill } from "@fleettrust/copy";
import {
  MODERATION_APPEAL_WINDOW_DAYS,
  type ModerationAppealDto,
  type SanctionDto,
} from "@fleettrust/types";
import { type SubmitEvent, useState } from "react";

import { Button } from "@/components/button";
import { TextArea } from "@/components/field";
import { Badge, ErrorNotice, Loading, Notice } from "@/components/feedback";
import { Icon } from "@/components/icon";
import { PageHeader } from "@/components/layout";
import { EmptyBox } from "@/components/ui";
import { errorMessage } from "@fleettrust/sdk";
import { formatDate, titleCase } from "@fleettrust/types";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import styles from "./appeals.module.css";

const t = copy.web.app.appeals;

const cls = (...names: string[]): string => names.map((name) => styles[name] ?? "").join(" ");

const MAX_STATEMENT = 2000;

function isActive(sanction: SanctionDto): boolean {
  return (
    sanction.liftedAt === null &&
    (sanction.endsAt === null || new Date(sanction.endsAt) > new Date())
  );
}

function period(sanction: SanctionDto): string {
  if (sanction.kind !== "suspension") return fill(t.from, { start: formatDate(sanction.startsAt) });
  return sanction.endsAt
    ? fill(t.fromUntil, {
        start: formatDate(sanction.startsAt),
        end: formatDate(sanction.endsAt),
      })
    : fill(t.fromUntilLifted, { start: formatDate(sanction.startsAt) });
}

function SanctionStatus({ sanction, appealed }: { sanction: SanctionDto; appealed: boolean }) {
  if (sanction.overturned) return <Badge tone="verified">{t.overturned}</Badge>;
  return (
    <span className={cls("badges")}>
      {sanction.kind === "suspension" && isActive(sanction) ? (
        <Badge tone="danger">{t.active}</Badge>
      ) : (
        <Badge>{t.ended}</Badge>
      )}
      {appealed ? <Badge tone="caution">{t.appealed}</Badge> : null}
    </span>
  );
}

/** The text of one sanction row: kind, period and the moderator's reason. */
function SanctionText({ sanction }: { sanction: SanctionDto }) {
  return (
    <span className={cls("sanctionText")}>
      <strong>{titleCase(sanction.kind)}</strong>
      <span className={cls("muted")}>{period(sanction)}</span>
      <span>{fill(t.reason, { reason: sanction.reason })}</span>
    </span>
  );
}

function AppealForm({ sanction, onFiled }: { sanction: SanctionDto; onFiled: () => void }) {
  const { api } = useSession();
  const [statement, setStatement] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (statement.trim().length < 20) {
      setError(t.tooShort);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.fileAppeal({
        kind: "sanction",
        sanctionId: sanction.id,
        statement: statement.trim(),
      });
      onFiled();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={cls("form")} onSubmit={(event) => void submit(event)} noValidate>
      <TextArea
        label={t.yourAppeal}
        hint={t.yourAppealHint}
        required
        rows={7}
        maxLength={MAX_STATEMENT}
        value={statement}
        error={error}
        onChange={(event) => {
          setStatement(event.target.value);
        }}
      />
      <p className={cls("count")} aria-live="off">
        {fill(t.characters, { count: statement.length, max: MAX_STATEMENT })}
      </p>
      <div className={cls("formFoot")}>
        <Button type="submit" busy={busy} large className={cls("send")}>
          <Icon name="arrow" size={20} />
          {t.send}
        </Button>
      </div>
    </form>
  );
}

function appealTone(appeal: ModerationAppealDto): "verified" | "caution" | "neutral" {
  return appeal.status === "overturned"
    ? "verified"
    : appeal.status === "upheld"
      ? "caution"
      : "neutral";
}

/**
 * Sanctions and appeals. Works while suspended: these are the only API routes a suspended
 * member can use (@AllowSuspended).
 */
export default function AppealsPage() {
  const { api } = useSession();
  const data = useLoad(async () => {
    const [sanctions, appeals] = await Promise.all([api.mySanctions(), api.myAppeals()]);
    return { sanctions, appeals };
  }, "appeals");
  const [filed, setFiled] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);

  const sanctions = data.status === "ready" ? data.data.sanctions : [];
  const appeals = data.status === "ready" ? data.data.appeals : [];
  const appealedIds = new Set(appeals.map((appeal) => appeal.sanctionId));
  const open = sanctions.filter((s) => !appealedIds.has(s.id) && !s.overturned);
  const selected = open.find((s) => s.id === picked) ?? open[0] ?? null;

  return (
    <>
      <PageHeader
        title={t.title}
        description={fill(t.description, { days: MODERATION_APPEAL_WINDOW_DAYS })}
      />
      {filed ? (
        <Notice tone="success" live="polite">
          <p>{t.sent}</p>
        </Notice>
      ) : null}
      {data.status === "loading" ? <Loading /> : null}
      {data.status === "error" ? <ErrorNotice error={data.error} onRetry={data.reload} /> : null}
      {data.status === "ready" ? (
        <div className={cls("layout")}>
          <div className={cls("main")}>
            <section className={cls("card")} aria-labelledby="sanctions-heading">
              <div className={cls("cardHead")}>
                <span className={cls("disc")} aria-hidden="true">
                  <Icon name="shield" size={24} />
                </span>
                <div>
                  <h2 id="sanctions-heading">{t.sanctions}</h2>
                  {open.length > 0 ? <p className={cls("muted")}>{t.selectHint}</p> : null}
                </div>
              </div>
              {sanctions.length === 0 ? (
                <EmptyBox icon="shield">
                  <p>{t.noSanctions}</p>
                </EmptyBox>
              ) : (
                <>
                  {open.length > 0 ? (
                    <fieldset className={cls("choices")}>
                      <legend className="visually-hidden">{t.selectHint}</legend>
                      {open.map((sanction) => (
                        <label key={sanction.id} className={cls("choice")}>
                          <input
                            type="radio"
                            name="sanction"
                            value={sanction.id}
                            checked={selected?.id === sanction.id}
                            onChange={() => {
                              setPicked(sanction.id);
                            }}
                          />
                          <span className={cls("fileIcon")} aria-hidden="true">
                            <Icon name="file" size={22} />
                          </span>
                          <SanctionText sanction={sanction} />
                          <SanctionStatus sanction={sanction} appealed={false} />
                        </label>
                      ))}
                    </fieldset>
                  ) : null}
                  {sanctions.length > open.length ? (
                    <ul className={cls("closed")}>
                      {sanctions
                        .filter((s) => !open.includes(s))
                        .map((sanction) => (
                          <li key={sanction.id} className={cls("choice", "choiceClosed")}>
                            <span className={cls("fileIcon")} aria-hidden="true">
                              <Icon name="file" size={22} />
                            </span>
                            <SanctionText sanction={sanction} />
                            <SanctionStatus
                              sanction={sanction}
                              appealed={appealedIds.has(sanction.id)}
                            />
                          </li>
                        ))}
                    </ul>
                  ) : null}
                </>
              )}
            </section>

            {sanctions.length > 0 ? (
              <section className={cls("card")} aria-labelledby="details-heading">
                <h2 id="details-heading">{t.details}</h2>
                {selected ? (
                  <AppealForm
                    key={selected.id}
                    sanction={selected}
                    onFiled={() => {
                      setFiled(true);
                      setPicked(null);
                      data.reload();
                    }}
                  />
                ) : (
                  <p className={cls("muted")}>{t.nothingToAppeal}</p>
                )}
              </section>
            ) : null}
          </div>

          <section className={cls("side")} aria-labelledby="appeals-heading">
            <h2 id="appeals-heading">{t.yourAppeals}</h2>
            {appeals.length === 0 ? (
              <EmptyBox icon="file">
                <p>{t.noAppeals}</p>
              </EmptyBox>
            ) : (
              <ul className={cls("appeals")}>
                {appeals.map((appeal) => (
                  <li key={appeal.id} className={cls("appeal")}>
                    <strong>
                      {fill(t.appealLine, {
                        kind: titleCase(appeal.kind),
                        date: formatDate(appeal.createdAt),
                      })}
                    </strong>
                    <span>
                      <Badge tone={appealTone(appeal)}>{titleCase(appeal.status)}</Badge>
                    </span>
                    <p className={cls("statement")}>{appeal.statement}</p>
                    {appeal.decisionReason ? (
                      <p className={cls("muted")}>
                        {fill(t.decision, { reason: appeal.decisionReason })}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : null}
    </>
  );
}
