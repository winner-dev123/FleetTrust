"use client";

import { copy, fill, plural } from "@fleettrust/copy";
import {
  ARTICLE_CATEGORIES,
  type ArticleCategory,
  formatDate,
  type MyArticle,
  titleCase,
} from "@fleettrust/types";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

import { Button, ButtonLink } from "@/components/button";
import { Badge, ErrorNotice, Loading, Notice } from "@/components/feedback";
import { Icon } from "@/components/icon";
import { PageHeader } from "@/components/layout";
import { EmptyBox, Panel, Row, RowList } from "@/components/ui";
import { errorMessage } from "@fleettrust/sdk";
import { ARTICLE_COVERS } from "@/lib/photos";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import styles from "./community.module.css";
import { initials } from "../emergency/initials";

const t = copy.web.app.community;

const cls = (...names: string[]): string => names.map((name) => styles[name] ?? "").join(" ");

type Sort = "newest" | "oldest" | "title";

const SORTS: readonly Sort[] = ["newest", "oldest", "title"];

function sortLabel(sort: Sort): string {
  return sort === "newest" ? t.sortNewest : sort === "oldest" ? t.sortOldest : t.sortTitle;
}

function articleDate(article: MyArticle): string {
  return article.publishedAt ?? article.updatedAt;
}

function statusTone(status: MyArticle["status"]): "verified" | "caution" | "danger" | "neutral" {
  if (status === "published") return "verified";
  if (status === "pending_moderation") return "caution";
  if (status === "rejected" || status === "hidden") return "danger";
  return "neutral";
}

/** One article card: topic photo with a topic chip, serif title, summary, status and date. */
function ArticleCard({ article }: { article: MyArticle }) {
  const published = article.status === "published";
  return (
    <li className={cls("card")}>
      <div className={cls("cover")}>
        <Image
          src={ARTICLE_COVERS[article.category]}
          alt=""
          className={cls("coverImage")}
          sizes="(max-width: 700px) 100vw, (max-width: 1200px) 50vw, 33vw"
        />
        <span className={cls("topic")}>{titleCase(article.category)}</span>
      </div>
      <div className={cls("cardBody")}>
        <h3 className={cls("cardTitle")}>
          {published ? (
            <Link href={`/articles/${article.slug}`}>{article.title}</Link>
          ) : (
            article.title
          )}
        </h3>
        {article.summary ? <p className={cls("summary")}>{article.summary}</p> : null}
        {article.moderationNote ? (
          <p className={cls("moderation")}>{article.moderationNote}</p>
        ) : null}
        <p className={cls("meta")}>
          <Badge tone={statusTone(article.status)}>{titleCase(article.status)}</Badge>
          <span>{formatDate(articleDate(article))}</span>
        </p>
      </div>
    </li>
  );
}

/** After writing (write/page.tsx), `?posted=` says where the article went. */
function PostedNotice() {
  const posted = useSearchParams().get("posted");
  if (posted !== "review" && posted !== "draft") return null;
  return (
    <Notice tone="success" live="polite">
      <p>{posted === "review" ? t.heldForReview : t.draftSaved}</p>
    </Notice>
  );
}

/** Community: your articles as a card grid, then friend requests, groups and friends. */
export default function CommunityPage() {
  const { api } = useSession();
  const data = useLoad(async () => {
    const [articles, groups, friends, requests] = await Promise.all([
      api.myArticles(),
      api.myGroups(),
      api.friends(),
      api.friendRequests("incoming"),
    ]);
    return { articles, groups, friends, requests };
  }, "community");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [topic, setTopic] = useState<ArticleCategory | "all">("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("newest");

  const respond = async (work: () => Promise<unknown>, done: string) => {
    try {
      await work();
      setMessage({ ok: true, text: done });
      data.reload();
    } catch (failure) {
      setMessage({ ok: false, text: errorMessage(failure) });
    }
  };

  const articles = data.status === "ready" ? data.data.articles : [];
  const topics = ARTICLE_CATEGORIES.filter((value) => articles.some((a) => a.category === value));
  const needle = query.trim().toLowerCase();
  const shown = [...articles]
    .filter((article) => topic === "all" || article.category === topic)
    .filter(
      (article) =>
        needle === "" ||
        article.title.toLowerCase().includes(needle) ||
        (article.summary ?? "").toLowerCase().includes(needle) ||
        article.tags.some((tag) => tag.includes(needle)),
    )
    .sort((a, b) =>
      sort === "title"
        ? a.title.localeCompare(b.title)
        : sort === "oldest"
          ? articleDate(a).localeCompare(articleDate(b))
          : articleDate(b).localeCompare(articleDate(a)),
    );

  return (
    <>
      <PageHeader
        title={t.title}
        description={t.description}
        actions={
          <>
            <ButtonLink variant="secondary" href="/articles">
              {t.browse}
            </ButtonLink>
            <ButtonLink href="/app/community/write">
              <Icon name="plus" size={18} />
              {t.write}
            </ButtonLink>
          </>
        }
      />
      <Suspense fallback={null}>
        <PostedNotice />
      </Suspense>
      {message ? (
        <Notice tone={message.ok ? "success" : "danger"} live="polite">
          <p>{message.text}</p>
        </Notice>
      ) : null}
      {data.status === "loading" ? <Loading /> : null}
      {data.status === "error" ? <ErrorNotice error={data.error} onRetry={data.reload} /> : null}
      {data.status === "ready" ? (
        <>
          {data.data.requests.length > 0 ? (
            <Panel id="friend-requests" title={t.friendRequests} icon="users">
              <RowList>
                {data.data.requests.map((request) => (
                  <Row
                    key={request.id}
                    media={
                      <span className={cls("avatar")} aria-hidden="true">
                        {initials(request.person.displayName)}
                      </span>
                    }
                    title={request.person.displayName}
                    trailing={
                      <span className="cluster">
                        <Button
                          onClick={() =>
                            void respond(
                              () => api.acceptFriendRequest(request.id),
                              fill(t.nowFriends, { name: request.person.displayName }),
                            )
                          }
                        >
                          {t.accept}
                        </Button>
                        <Button
                          variant="ghost"
                          onClick={() =>
                            void respond(() => api.declineFriendRequest(request.id), t.declined)
                          }
                        >
                          {t.decline}
                        </Button>
                      </span>
                    }
                  />
                ))}
              </RowList>
            </Panel>
          ) : null}

          <section className={cls("articles")} aria-labelledby="your-articles">
            <h2 id="your-articles" className={cls("sectionTitle")}>
              {t.yourArticles}
            </h2>
            {articles.length === 0 ? (
              <EmptyBox icon="file">
                <p>
                  {t.noArticles} <Link href="/app/community/write">{t.write}</Link>
                </p>
              </EmptyBox>
            ) : (
              <>
                <div className={cls("toolbar")}>
                  <div className={cls("chips")} role="group" aria-label={t.topicsLabel}>
                    {(["all", ...topics] as const).map((value) => (
                      <button
                        key={value}
                        type="button"
                        className={cls("chip")}
                        aria-pressed={topic === value}
                        onClick={() => {
                          setTopic(value);
                        }}
                      >
                        {value === "all" ? t.allTopics : titleCase(value)}
                      </button>
                    ))}
                  </div>
                  <div className={cls("controls")}>
                    <label className={cls("search")}>
                      <span className="visually-hidden">{t.searchLabel}</span>
                      <Icon name="search" size={18} />
                      <input
                        type="search"
                        className="input"
                        placeholder={t.searchLabel}
                        value={query}
                        maxLength={100}
                        onChange={(event) => {
                          setQuery(event.target.value);
                        }}
                      />
                    </label>
                    <label className={cls("sort")}>
                      <span>{t.sortLabel}</span>
                      <select
                        className="input"
                        value={sort}
                        onChange={(event) => {
                          setSort(SORTS.find((s) => s === event.target.value) ?? "newest");
                        }}
                      >
                        {SORTS.map((value) => (
                          <option key={value} value={value}>
                            {sortLabel(value)}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>
                {shown.length === 0 ? (
                  <EmptyBox icon="search">
                    <p>{t.noMatches}</p>
                  </EmptyBox>
                ) : (
                  <ul className={cls("grid")}>
                    {shown.map((article) => (
                      <ArticleCard key={article.id} article={article} />
                    ))}
                  </ul>
                )}
              </>
            )}
          </section>

          <div className={cls("columns")}>
            <Panel id="your-groups" title={t.yourGroups} icon="users">
              {data.data.groups.length === 0 ? (
                <EmptyBox icon="users">
                  <p>{t.noGroups}</p>
                </EmptyBox>
              ) : (
                <RowList>
                  {data.data.groups.map((group) => (
                    <Row
                      key={group.id}
                      icon="users"
                      title={group.name}
                      detail={plural(group.memberCount, t.members)}
                      trailing={
                        group.membership?.status === "pending" ? (
                          <Badge tone="caution">{t.waitingApproval}</Badge>
                        ) : null
                      }
                    />
                  ))}
                </RowList>
              )}
            </Panel>
            <Panel id="your-friends" title={t.friends} icon="user">
              {data.data.friends.length === 0 ? (
                <EmptyBox icon="user">
                  <p>{t.noFriends}</p>
                </EmptyBox>
              ) : (
                <RowList>
                  {data.data.friends.map((friend) => (
                    <Row
                      key={friend.userId}
                      media={
                        <span className={cls("avatar")} aria-hidden="true">
                          {initials(friend.displayName)}
                        </span>
                      }
                      title={friend.displayName}
                    />
                  ))}
                </RowList>
              )}
            </Panel>
          </div>
        </>
      ) : null}
    </>
  );
}
