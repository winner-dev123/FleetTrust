import { copy, plural } from "@fleettrust/copy";
import { ARTICLE_CATEGORIES, type ArticleCategory, localizeFixed } from "@fleettrust/types";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { Badge, EmptyState, Notice } from "@/components/feedback";
import { formatDate, titleCase } from "@fleettrust/types";
import { publicApi } from "@/lib/public-api";
import { Icon } from "@/components/icon";
import { ARTICLE_COVERS, PHOTOS } from "@/lib/photos";
import { serverLocale } from "@/lib/locale-server";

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

/** Community articles. The search form is a plain GET form, so it works without JavaScript. */
export default async function ArticlesPage(props: PageProps<"/articles">) {
  await serverLocale();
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
    <>
      <section className="feature-hero feature-hero--ribbons" aria-labelledby="articles-title">
        <div className="feature-hero__grid">
          <div>
            <p className="page-hero__kicker">{copy.web.nav.knowledgeHub}</p>
            <h1 id="articles-title">{copy.web.articles.title}</h1>
            <p className="feature-hero__intro">{copy.web.articles.intro}</p>
          </div>
          <div className="knowledge-visual">
            <Image
              className="knowledge-photo"
              src={PHOTOS.coastalDriver}
              alt={copy.web.articles.heroImageAlt}
              sizes="(max-width: 900px) 100vw, 45vw"
              priority
            />
            <span className="knowledge-visual__badge">
              <Icon name="shield" size={20} /> {copy.web.articles.photoBadge}
            </span>
          </div>
        </div>
      </section>
      <div className="container stack stack--lg">
        <nav className="topic-pills" aria-label={copy.web.articles.topic}>
          {[undefined, ...ARTICLE_CATEGORIES].map((value) => {
            const href = new URLSearchParams();
            if (q) href.set("q", q);
            if (value) href.set("category", value);
            const query = href.toString();
            return (
              <Link
                key={value ?? "all"}
                className="topic-pill"
                href={query ? `/articles?${query}` : "/articles"}
                aria-current={value === category ? "page" : undefined}
              >
                {value ? titleCase(value) : copy.web.articles.allTopics}
              </Link>
            );
          })}
        </nav>
        <Notice tone="caution">
          <p>
            <strong>{localizeFixed(page.label)}.</strong> {copy.web.articles.disclaimer}
          </p>
        </Notice>
        {hubEmpty ? (
          <section className="first-post" aria-labelledby="first-post-title">
            <div className="first-post__photos" aria-hidden="true">
              {[PHOTOS.tyrePressure, PHOTOS.roadsideKit, PHOTOS.safePullout].map((photo) => (
                <Image key={photo.src} src={photo} alt="" sizes="(max-width: 760px) 33vw, 180px" />
              ))}
            </div>
            <div className="first-post__text">
              <p className="page-hero__kicker">{copy.web.articles.startKicker}</p>
              <h2 id="first-post-title">{copy.web.articles.startTitle}</h2>
              <p className="muted">{copy.web.articles.startBody}</p>
              <p>
                <Link className="btn btn--primary" href="/app/community/write">
                  {copy.web.articles.startCta} <Icon name="arrow" size={16} />
                </Link>
              </p>
            </div>
          </section>
        ) : null}
        {hubEmpty ? null : (
          <form className="card cluster" role="search" action="/articles" method="get">
            <div className="field" style={{ flex: "1 1 220px" }}>
              <label className="field__label" htmlFor="article-q">
                {copy.web.articles.searchLabel}
              </label>
              <input id="article-q" name="q" className="input" defaultValue={q} maxLength={200} />
            </div>
            {category ? <input type="hidden" name="category" value={category} /> : null}
            <button type="submit" className="btn btn--primary" style={{ alignSelf: "flex-end" }}>
              {copy.web.articles.search}
            </button>
          </form>
        )}

        {hubEmpty ? null : page.items.length === 0 ? (
          <EmptyState title={copy.web.articles.emptyTitle}>
            <p>{copy.web.articles.emptyBody}</p>
          </EmptyState>
        ) : (
          <ul className="list-plain article-grid">
            {page.items.map((article) => (
              <li key={article.id}>
                <article className="card list-card article-card">
                  <Image
                    className="article-card__cover"
                    src={ARTICLE_COVERS[article.category]}
                    alt=""
                    sizes="(max-width: 760px) 100vw, 33vw"
                  />
                  <h2 className="card__title">
                    <Link href={`/articles/${article.slug}`}>{article.title}</Link>
                  </h2>
                  <p className="small muted">
                    {article.author.displayName}
                    {article.author.organization
                      ? ` · ${article.author.organization.name}`
                      : ""} · {formatDate(article.publishedAt)} · {titleCase(article.category)}
                  </p>
                  <p>{article.summary ?? article.excerpt}</p>
                  <Badge>{plural(article.commentCount, copy.web.articles.comments)}</Badge>
                </article>
              </li>
            ))}
          </ul>
        )}
        {page.nextCursor ? (
          <p>
            <Link className="btn btn--secondary" href={`/articles?${next.toString()}`}>
              {copy.web.articles.more}
            </Link>
          </p>
        ) : null}
      </div>
    </>
  );
}
