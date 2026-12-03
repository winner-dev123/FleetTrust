import type { Metadata } from "next";

import { serverLocale } from "@/lib/locale-server";

import { CONTENT } from "./content";

export async function generateMetadata(): Promise<Metadata> {
  return CONTENT[await serverLocale()].meta;
}

/** Terms of service: the document in the visitor's language. */
export default async function TermsPage() {
  const { Content } = CONTENT[await serverLocale()];
  return <Content />;
}
