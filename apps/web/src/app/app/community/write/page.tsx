"use client";

import { copy, fill, plural } from "@fleettrust/copy";
import {
  ARTICLE_CATEGORIES,
  type ArticleCategory,
  COMMUNITY_CONTENT_LABEL,
  MAX_ARTICLE_TAGS,
  articleTagSchema,
} from "@fleettrust/types";
import { useRouter } from "next/navigation";
import { type KeyboardEvent, type SubmitEvent, useId, useState } from "react";

import { Button } from "@/components/button";
import { SelectField, TextField } from "@/components/field";
import { Notice } from "@/components/feedback";
import { Icon } from "@/components/icon";
import { PageHeader } from "@/components/layout";
import { textToDocument } from "@/lib/article-text";
import { errorMessage } from "@fleettrust/sdk";
import { titleCase } from "@fleettrust/types";
import { useSession } from "@/lib/session";

import styles from "./write.module.css";

const t = copy.web.app.write;

const cls = (...names: string[]): string => names.map((name) => styles[name] ?? "").join(" ");

function wordCount(text: string): number {
  const trimmed = text.trim();
  return trimmed === "" ? 0 : trimmed.split(/\s+/).length;
}

/** Tags as removable chips with a text box: Enter or a comma adds the typed tag. */
function TagInput({
  tags,
  onChange,
}: {
  tags: readonly string[];
  onChange: (tags: string[]) => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const full = tags.length >= MAX_ARTICLE_TAGS;

  function add() {
    const value = draft.trim().toLowerCase().replace(/\s+/g, "-");
    if (value === "") return;
    const parsed = articleTagSchema.safeParse(value);
    if (!parsed.success) {
      setError(t.tagInvalid);
      return;
    }
    setError(null);
    setDraft("");
    if (!tags.includes(parsed.data)) onChange([...tags, parsed.data]);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      add();
    }
  }

  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {t.tags} <span className="muted small">{copy.web.controls.optional}</span>
      </label>
      <span className="field__hint" id={`${id}-hint`}>
        {fill(t.tagsHint, { max: MAX_ARTICLE_TAGS })}
      </span>
      <div className={cls("tagBox")}>
        {tags.length > 0 ? (
          <ul className={cls("tags")}>
            {tags.map((tag) => (
              <li key={tag} className={cls("tag")}>
                <span>{tag}</span>
                <button
                  type="button"
                  className={cls("tagRemove")}
                  aria-label={fill(t.removeTag, { tag })}
                  onClick={() => {
                    onChange(tags.filter((other) => other !== tag));
                  }}
                >
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    aria-hidden="true"
                  >
                    <path d="M6 6l12 12M18 6 6 18" />
                  </svg>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <div className={cls("tagEntry")}>
          <input
            id={id}
            className="input"
            value={draft}
            maxLength={30}
            disabled={full}
            aria-describedby={`${id}-hint${error ? ` ${id}-error` : ""}`}
            aria-invalid={error ? true : undefined}
            onChange={(event) => {
              setDraft(event.target.value);
            }}
            onKeyDown={onKeyDown}
          />
          <Button variant="secondary" onClick={add} disabled={full}>
            <Icon name="plus" size={18} />
            {t.addTag}
          </Button>
        </div>
      </div>
      {error ? (
        <span className="field__error" id={`${id}-error`}>
          {error}
        </span>
      ) : null}
    </div>
  );
}

/** Write an article: saved as a draft, then published (new accounts go to moderation first). */
export default function WriteArticlePage() {
  const { api } = useSession();
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [category, setCategory] = useState<ArticleCategory>("maintenance");
  const [tags, setTags] = useState<string[]>([]);
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"draft" | "publish" | null>(null);
  const words = wordCount(body);

  async function save(publish: boolean) {
    if (title.trim() === "" || (publish && body.trim() === "")) {
      setError(publish ? t.missing : t.missingTitle);
      return;
    }
    setBusy(publish ? "publish" : "draft");
    setError(null);
    try {
      const draft = await api.createArticle({
        title: title.trim(),
        summary: summary.trim() || null,
        category,
        tags,
        body: textToDocument(body),
      });
      if (!publish) {
        router.push("/app/community?posted=draft");
        return;
      }
      // New accounts' articles wait for a moderator (pending_moderation): say so on Community.
      const published = await api.publishArticle(draft.id);
      router.push(
        published.status === "published"
          ? `/articles/${published.slug}`
          : "/app/community?posted=review",
      );
    } catch (failure) {
      setError(errorMessage(failure));
      setBusy(null);
    }
  }

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    void save(true);
  }

  return (
    <>
      <PageHeader
        title={t.title}
        description={t.description}
        crumbs={[
          { href: "/app/community", label: copy.web.app.community.title },
          { label: t.title },
        ]}
      />
      <form className={cls("form")} onSubmit={submit} noValidate>
        <div className={cls("card")}>
          <TextField
            label={t.titleLabel}
            required
            maxLength={150}
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
            }}
          />
          <TextField
            label={t.summary}
            maxLength={300}
            value={summary}
            onChange={(event) => {
              setSummary(event.target.value);
            }}
          />
          <div className="field">
            <label className="field__label" htmlFor="article-body">
              {t.article}
            </label>
            <span className="field__hint" id="article-body-hint">
              {t.articleHint}
            </span>
            <div className={cls("editor")}>
              <textarea
                id="article-body"
                className={cls("editorText")}
                required
                rows={14}
                value={body}
                aria-describedby="article-body-hint article-body-count"
                onChange={(event) => {
                  setBody(event.target.value);
                }}
              />
              <p className={cls("editorFoot")} id="article-body-count">
                {plural(words, t.words)}
              </p>
            </div>
          </div>
        </div>

        <div className={cls("pair")}>
          <div className={cls("card")}>
            <SelectField
              label={t.topic}
              hint={t.topicHint}
              required
              value={category}
              onChange={(event) => {
                setCategory(ARTICLE_CATEGORIES.find((c) => c === event.target.value) ?? "other");
              }}
              options={ARTICLE_CATEGORIES.map((value) => ({ value, label: titleCase(value) }))}
            />
          </div>
          <div className={cls("card")}>
            <TagInput tags={tags} onChange={setTags} />
          </div>
        </div>

        {error ? (
          <Notice tone="danger" live="assertive">
            <p>{error}</p>
          </Notice>
        ) : null}

        <div className={cls("bar")}>
          <p className={cls("rules")}>
            <Icon name="shield" size={18} />
            <span>{fill(t.rules, { label: COMMUNITY_CONTENT_LABEL })}</span>
          </p>
          <div className={cls("barActions")}>
            <Button
              variant="secondary"
              busy={busy === "draft"}
              disabled={busy !== null}
              onClick={() => void save(false)}
            >
              {busy === "draft" ? t.savingDraft : t.saveDraft}
            </Button>
            <Button type="submit" busy={busy === "publish"} disabled={busy !== null}>
              {busy === "publish" ? t.publishing : t.publish}
              <Icon name="arrow" size={18} />
            </Button>
          </div>
        </div>
      </form>
    </>
  );
}
