import "@fleettrust/sdk";

import { en } from "@fleettrust/copy";
import { CATALOGS } from "@fleettrust/copy/locales";
import { registeredEnglish } from "@fleettrust/types";
import { describe, expect, it } from "vitest";

describe("interface languages (RFC-0006)", () => {
  it("the catalog mirrors the labels and error messages used by @fleettrust/types and the SDK", () => {
    const english = registeredEnglish()["copy"] as Record<string, unknown>;
    expect(en.labels).toEqual(english["labels"]);
    expect(en.errors).toEqual(english["errors"]);
  });

  it("offers every language in the picker", () => {
    expect(Object.keys(CATALOGS).sort()).toEqual(["de", "es", "it", "pt"]);
  });
});
