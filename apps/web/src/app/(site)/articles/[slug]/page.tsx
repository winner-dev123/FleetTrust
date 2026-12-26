import { copy, fill } from "@fleettrust/copy";
import { ApiError } from "@fleettrust/sdk";
import type { PublicArticle } from "@fleettrust/types";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";

import { Icon } from "@/components/icon";
import { ReportButton } from "@/components/report-button";
import { formatDate, formatDateTime, titleCase, localizeFixed } from "@fleettrust/types";
import { ARTICLE_COVERS } from "@/lib/photos";
import { publicApi } from "@/lib/public-api";
import { serverLocale } from "@/lib/locale-server";

import uiModule from "../../public.module.css";
import { SiteIcon } from "../../site-icons";
import { initial, TOPIC_ICONS } from "../topics";
import stylesModule from "./article.module.css";
import { CommentForm } from "./comment-form";
import { moduleClasses } from "../../module-classes";

const ui = moduleClasses(uiModule);
const styles = moduleClasses(stylesModule);

export const dynamic = "force-dynamic";
// Room for an API cold start (25 s client timeout, ADR-0037).
export const maxDuration = 60;

const loadArticle = cache(async (slug: string): Promise<PublicArticle> => {
  try {
    return await publicApi().article(slug);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) notFound();
    throw error;
  }
});

export async function generateMetadata(props: PageProps<"/articles/[slug]">): Promise<Metadata> {
  await serverLocale();
  const article = await loadArticle((await props.params).slug);
  return { title: article.title, description: article.summary ?? article.excerpt.slice(0, 160) };
}

/**
 * One article, after the article mockup: breadcrumbs, a wide cover, the topic chip, a big serif
 * title and the byline, then the text; on the right, what kind of content this is, reporting
 * and the comments.
 */
export default async function ArticlePage(props: PageProps<"/articles/[slug]">) {
  await serverLocale();
  const { slug } = await props.params;
  const article = await loadArticle(slug);
  const comments = await publicApi().articleComments(slug);
  const t = copy.web.article;
  const topic = titleCase(article.category);

  return (
    <div className={`${ui("wrap")} ${styles("page")}`}>
      <nav aria-label={copy.web.shell.breadcrumb} className={styles("crumbs")}>
        <ol className={ui("crumbs")}>
          <li>
            <Link href="/articles">{t.backToHub}</Link>
          </li>
          <li>
            <Link href={`/articles?category=${article.category}`}>{topic}</Link>
          </li>
        </ol>
      </nav>

      <article className={styles("article")}>
        <div className={styles("cover")}>
          <Image
            className={ui("photo")}
            src={ARTICLE_COVERS[article.category]}
            alt=""
            fill
            sizes="(max-width: 1000px) 100vw, 60vw"
            priority
          />
        </div>
        <header className={styles("header")}>
          <p className={styles("chip")}>
            <Icon name={TOPIC_ICONS[article.category]} size={16} />
            {topic}
          </p>
          <h1 className={styles("title")}>{article.title}</h1>
          {article.summary ? <p className={styles("summary")}>{article.summary}</p> : null}
          <p className={styles("byline")}>
            <span className={styles("metaItem")}>
              <SiteIcon name="calendar" size={18} />
              {formatDate(article.publishedAt)}
            </span>
            {article.editedAt ? (
              <span className={styles("metaItem")}>
                <Icon name="clock" size={18} />
                {fill(t.edited, { date: formatDate(article.editedAt) })}
              </span>
            ) : null}
            <span className={styles("metaItem")}>
              <span className={styles("avatar")} aria-hidden="true">
                {initial(article.author.displayName)}
              </span>
              <strong>
                {article.author.organization
                  ? fill(t.byOrg, {
                      name: article.author.displayName,
                      organization: article.author.organization.name,
                    })
                  : fill(t.by, { name: article.author.displayName })}
              </strong>
            </span>
          </p>
        </header>

        {/* Rendered by the API from a validated document: every value escaped, links nofollow. */}
        <div
          className={`prose ${styles("prose")}`}
          dangerouslySetInnerHTML={{ __html: article.html }}
        />
      </article>

      <div className={styles("side")}>
        <section className={`${ui("card")} ${styles("why")}`} aria-labelledby="label-heading">
          <h2 id="label-heading">
            <Icon name="shield" size={22} /> {localizeFixed(article.label)}
          </h2>
          <p>{t.disclaimer}</p>
        </section>

        <section
          className={`${ui("card")} ${styles("report")}`}
          aria-label={copy.web.reportWhat.article}
        >
          <Icon name="flag" size={22} />
          <ReportButton
            targetType="article"
            targetId={article.id}
            what={copy.web.reportWhat.article}
          />
        </section>

        <section aria-labelledby="comments-heading" className={styles("comments")}>
          <h2 id="comments-heading">{fill(t.commentsTitle, { count: comments.items.length })}</h2>
          {comments.items.length === 0 ? <p className={styles("muted")}>{t.noComments}</p> : null}
          <ul className={styles("commentList")}>
            {comments.items.map((comment) => (
              <li key={comment.id} className={styles("comment")}>
                {comment.body === null ? (
                  <p className={styles("muted")}>{t.commentRemoved}</p>
                ) : (
                  <>
                    <span className={styles("avatar")} aria-hidden="true">
                      {initial(comment.author?.displayName ?? t.formerMember)}
                    </span>
                    <div>
                      <p className={styles("commentHead")}>
                        <strong>{comment.author?.displayName ?? t.formerMember}</strong>
                        <time dateTime={comment.createdAt}>
                          {formatDateTime(comment.createdAt)}
                        </time>
                      </p>
                      <p className={styles("commentBody")}>{comment.body}</p>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
          {article.commentsEnabled ? (
            <CommentForm articleId={article.id} />
          ) : (
            <p className={styles("muted")}>{t.commentsClosed}</p>
          )}
        </section>
      </div>
    </div>
  );
}
