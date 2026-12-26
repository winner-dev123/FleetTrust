import { copy, plural } from "@fleettrust/copy";
import { ARTICLE_CATEGORIES, type ArticleCategory, localizeFixed } from "@fleettrust/types";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { EmptyState } from "@/components/feedback";
import { formatDate, titleCase } from "@fleettrust/types";
import { publicApi } from "@/lib/public-api";
import { Icon } from "@/components/icon";
import { ARTICLE_COVERS, PHOTOS } from "@/lib/photos";
import { serverLocale } from "@/lib/locale-server";

import uiModule from "../public.module.css";
import stylesModule from "./articles.module.css";
import { initial, TOPIC_ICONS } from "./topics";
import { moduleClasses } from "../module-classes";

const ui = moduleClasses(uiModule);
const styles = moduleClasses(stylesModule);

export const dynamic = "force-dynamic";
// Room for an API cold start (25 s client timeout, ADR-0037).
export const maxDuration = 60;

export async function generateMetadata(): Promise<Metadata> {
  await serverLocale();
  return {
    title: copy.web.articles.title,
    description: copy.web.articles.description,
  };
}

const isCategory = (value: unknown): value is ArticleCategory =>
  typeof value === "string" && (ARTICLE_CATEGORIES as readonly string[]).includes(value);

/**
 * Community articles, after the articles mockup: a big serif title, topic pills and a search
 * box in one row, then cards with a cover, a topic label, the title, a summary and the author.
 * The search form is a plain GET form, so it works without JavaScript.
 */
export default async function ArticlesPage(props: PageProps<"/articles">) {
  await serverLocale();
  const t = copy.web.articles;
  const params = await props.searchParams;
  const q = typeof params["q"] === "string" ? params["q"].trim().slice(0, 200) : "";
  const category = isCategory(params["category"]) ? params["category"] : undefined;
  const cursor = typeof params["cursor"] === "string" ? params["cursor"].slice(0, 200) : undefined;
  const page = await publicApi().searchArticles({
    ...(q ? { q } : {}),
    ...(category ? { category } : {}),
    ...(cursor ? { cursor } : {}),
  });

  // Nothing published yet (not just nothing matching): invite the first article instead.
  const hubEmpty = page.items.length === 0 && !q && !category && !cursor;

  const next = new URLSearchParams();
  if (q) next.set("q", q);
  if (category) next.set("category", category);
  if (page.nextCursor) next.set("cursor", page.nextCursor);

  return (
    <div className={`${ui("wrap")} ${styles("page")}`}>
      <header className={styles("head")}>
        <p className={ui("eyebrow")}>{copy.web.nav.knowledgeHub}</p>
        <h1 className={styles("title")}>{t.title}</h1>
        <p className={styles("intro")}>{t.intro}</p>
      </header>

      <div className={styles("toolbar")}>
        <nav className={styles("topics")} aria-label={t.topic}>
          {[undefined, ...ARTICLE_CATEGORIES].map((value) => {
            const href = new URLSearchParams();
            if (q) href.set("q", q);
            if (value) href.set("category", value);
            const query = href.toString();
            return (
              <Link
                key={value ?? "all"}
                className={styles("topic")}
                href={query ? `/articles?${query}` : "/articles"}
                aria-current={value === category ? "page" : undefined}
              >
                <Icon name={value ? TOPIC_ICONS[value] : "shield"} size={18} />
                {value ? titleCase(value) : t.allTopics}
              </Link>
            );
          })}
        </nav>
        {hubEmpty ? null : (
          <form className={styles("search")} role="search" action="/articles" method="get">
            <label className="visually-hidden" htmlFor="article-q">
              {t.searchLabel}
            </label>
            <span className={styles("searchBox")}>
              <Icon name="search" size={20} />
              <input
                id="article-q"
                name="q"
                type="search"
                defaultValue={q}
                maxLength={200}
                placeholder={t.searchLabel}
              />
            </span>
            {category ? <input type="hidden" name="category" value={category} /> : null}
            <button type="submit" className="btn btn--primary">
              {t.search}
            </button>
          </form>
        )}
      </div>

      <p className={styles("disclaimer")}>
        <Icon name="alert" size={18} />
        <span>
          <strong>{localizeFixed(page.label)}.</strong> {t.disclaimer}
        </span>
      </p>

      {hubEmpty ? (
        <section className={styles("firstPost")} aria-labelledby="first-post-title">
          <div className={styles("firstPhotos")} aria-hidden="true">
            {[PHOTOS.tyrePressure, PHOTOS.roadsideKit, PHOTOS.safePullout].map((photo) => (
              <Image
                key={photo.src}
                className={ui("photo")}
                src={photo}
                alt=""
                sizes="(max-width: 760px) 33vw, 220px"
              />
            ))}
          </div>
          <div>
            <p className={ui("eyebrow")}>{t.startKicker}</p>
            <h2 id="first-post-title">{t.startTitle}</h2>
            <p className={styles("muted")}>{t.startBody}</p>
            <Link className="btn btn--primary" href="/app/community/write">
              {t.startCta} <Icon name="arrow" size={16} />
            </Link>
          </div>
        </section>
      ) : page.items.length === 0 ? (
        <EmptyState title={t.emptyTitle}>
          <p>{t.emptyBody}</p>
        </EmptyState>
      ) : (
        <ul className={styles("grid")}>
          {page.items.map((article) => (
            <li key={article.id}>
              <article className={styles("card")}>
                <div className={styles("cover")}>
                  <Image
                    className={ui("photo")}
                    src={ARTICLE_COVERS[article.category]}
                    alt=""
                    fill
                    sizes="(max-width: 760px) 100vw, 33vw"
                  />
                  <span className={styles("label")}>
                    <Icon name={TOPIC_ICONS[article.category]} size={16} />
                    {titleCase(article.category)}
                  </span>
                </div>
                <div className={styles("cardBody")}>
                  <h2 className={styles("cardTitle")}>
                    <Link href={`/articles/${article.slug}`}>{article.title}</Link>
                  </h2>
                  <p className={styles("summary")}>{article.summary ?? article.excerpt}</p>
                  <p className={styles("byline")}>
                    <span className={styles("avatar")} aria-hidden="true">
                      {initial(article.author.displayName)}
                    </span>
                    <span>
                      {article.author.displayName}
                      {article.author.organization
                        ? ` · ${article.author.organization.name}`
                        : ""}{" "}
                      • {formatDate(article.publishedAt)}
                    </span>
                  </p>
                  <p className={styles("comments")}>
                    <Icon name="message" size={16} />
                    {plural(article.commentCount, t.comments)}
                  </p>
                </div>
              </article>
            </li>
          ))}
        </ul>
      )}
      {page.nextCursor ? (
        <p className={styles("more")}>
          <Link className="btn btn--secondary" href={`/articles?${next.toString()}`}>
            {t.more}
          </Link>
        </p>
      ) : null}
    </div>
  );
}
