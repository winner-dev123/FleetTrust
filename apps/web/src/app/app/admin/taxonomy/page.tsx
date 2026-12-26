"use client";

import { copy, fill, plural } from "@fleettrust/copy";
import { errorMessage } from "@fleettrust/sdk";
import { formatDateTime, type ServiceCategoryDto } from "@fleettrust/types";
import { type SubmitEvent, useState } from "react";

import { Button } from "@/components/button";
import { Checkbox, TextArea, TextField } from "@/components/field";
import { Badge, ErrorNotice, Loading, Notice } from "@/components/feedback";
import type { IconName } from "@/components/icon";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import { cx, Disc, ExtraIcon } from "../admin-ui";

const t = copy.web.admin.taxonomy;

const CATEGORY_ICONS: Record<ServiceCategoryDto["category"], IconName> = {
  workshop: "wrench",
  fuel_station: "fuel",
  towing: "tow",
  tyres: "tyre",
  parts: "tools",
  parking: "pin",
  mobile_mechanic: "car",
};

/** One category as an ordered row; "Edit" opens its description, order and intake switch. */
function CategoryRow({
  category,
  position,
  onSaved,
}: {
  category: ServiceCategoryDto;
  position: number;
  onSaved: (c: ServiceCategoryDto) => void;
}) {
  const { api } = useSession();
  const [editing, setEditing] = useState(false);
  const [description, setDescription] = useState(category.description ?? "");
  const [sortOrder, setSortOrder] = useState(String(category.sortOrder));
  const [accepting, setAccepting] = useState(category.acceptingNewOfferings);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const editorId = `category-${category.category}`;

  async function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      onSaved(
        await api.updateServiceCategory(category.category, {
          description: description.trim() === "" ? null : description.trim(),
          sortOrder: Number(sortOrder),
          acceptingNewOfferings: accepting,
        }),
      );
      setMessage({ ok: true, text: t.saved });
    } catch (failure) {
      setMessage({ ok: false, text: errorMessage(failure) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className={cx("category")}>
      <div className={cx("categoryTop")}>
        <span className={cx("order")} aria-hidden="true">
          {String(position).padStart(2, "0")}
        </span>
        <Disc icon={CATEGORY_ICONS[category.category]} size="large" />
        <div className={cx("categoryText")}>
          <h2>
            {category.label}
            {category.acceptingNewOfferings ? (
              <Badge tone="verified">{t.open}</Badge>
            ) : (
              <Badge>{t.closed}</Badge>
            )}
          </h2>
          <p>{category.description ?? t.noDescription}</p>
          <p className="small">
            {[
              fill(t.orderLine, { order: category.sortOrder }),
              category.updatedAt
                ? fill(t.updated, { time: formatDateTime(category.updatedAt) })
                : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <Button
          variant="secondary"
          aria-expanded={editing}
          aria-controls={editorId}
          onClick={() => {
            setEditing(!editing);
          }}
        >
          <ExtraIcon name="edit" size={18} />
          {fill(t.edit, { name: category.label })}
        </Button>
      </div>
      {message && !editing ? (
        <Notice tone={message.ok ? "success" : "danger"} live="polite">
          <p>{message.text}</p>
        </Notice>
      ) : null}
      {editing ? (
        <form id={editorId} className={cx("categoryEditor")} onSubmit={(event) => void save(event)}>
          <TextArea
            label={t.descriptionLabel}
            hint={t.descriptionHint}
            maxLength={500}
            value={description}
            onChange={(event) => {
              setDescription(event.target.value);
            }}
          />
          <div className={cx("fieldRow")}>
            <TextField
              label={t.order}
              hint={t.orderHint}
              type="number"
              min={0}
              max={1000}
              value={sortOrder}
              onChange={(event) => {
                setSortOrder(event.target.value);
              }}
            />
            <Checkbox
              label={t.accepting}
              hint={t.acceptingHint}
              checked={accepting}
              onChange={(event) => {
                setAccepting(event.target.checked);
              }}
            />
          </div>
          {message ? (
            <Notice tone={message.ok ? "success" : "danger"} live="polite">
              <p>{message.text}</p>
            </Notice>
          ) : null}
          <div className={cx("formActions")}>
            <Button type="submit" busy={busy}>
              {fill(t.save, { name: category.label })}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setEditing(false);
              }}
            >
              {t.done}
            </Button>
          </div>
        </form>
      ) : null}
    </li>
  );
}

/**
 * Service categories (super admins). The categories themselves are fixed in code; admins
 * manage their description, order and whether new offerings may use them.
 */
export default function TaxonomyPage() {
  const { api } = useSession();
  const categories = useLoad(() => api.taxonomy(), "admin-taxonomy");
  const lastUpdate =
    categories.status === "ready"
      ? categories.data
          .map((c) => c.updatedAt)
          .filter((value): value is string => value !== null)
          .sort()
          .pop()
      : undefined;

  return (
    <>
      <header className={`page-header ${cx("header")}`}>
        <title>{`${t.title} · FleetTrust`}</title>
        <div>
          <h1>{t.title}</h1>
          <p className="muted page-header__lede">{t.lede}</p>
        </div>
        {categories.status === "ready" ? (
          <div className={cx("headerSide")}>
            <div className={cx("card")} style={{ padding: "16px 20px", gap: 6 }}>
              <div className={cx("cardHead")} style={{ alignItems: "center" }}>
                <Disc icon="shield" size="small" />
                <div className={cx("cardHeadText")}>
                  <strong>{plural(categories.data.length, t.count)}</strong>
                  <p>
                    {lastUpdate
                      ? fill(t.lastUpdated, { time: formatDateTime(lastUpdate) })
                      : t.neverUpdated}
                  </p>
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </header>
      {categories.status === "loading" ? <Loading /> : null}
      {categories.status === "error" ? (
        <ErrorNotice error={categories.error} onRetry={categories.reload} />
      ) : null}
      {categories.status === "ready" ? (
        <section className={cx("card")} aria-label={t.title}>
          <ol className={cx("categories")}>
            {categories.data.map((category, index) => (
              <CategoryRow
                key={category.category}
                category={category}
                position={index + 1}
                onSaved={(saved) => {
                  categories.setData(
                    categories.data
                      .map((c) => (c.category === saved.category ? saved : c))
                      .sort((a, b) => a.sortOrder - b.sortOrder),
                  );
                }}
              />
            ))}
          </ol>
        </section>
      ) : null}
      <p className={cx("note")}>
        <ExtraIcon name="info" size={18} />
        {t.description}
      </p>
    </>
  );
}
