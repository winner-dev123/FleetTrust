import { copy } from "@fleettrust/copy";
import type { Metadata } from "next";
import { Suspense } from "react";

import { Loading } from "@/components/feedback";
import { serverLocale } from "@/lib/locale-server";

import { SearchView } from "./search-view";

export async function generateMetadata(): Promise<Metadata> {
  await serverLocale();
  return {
    title: copy.web.searchPage.title,
    description: copy.web.searchPage.description,
  };
}

export default async function SearchPage() {
  await serverLocale();
  return (
    <Suspense fallback={<Loading />}>
      <SearchView />
    </Suspense>
  );
}
