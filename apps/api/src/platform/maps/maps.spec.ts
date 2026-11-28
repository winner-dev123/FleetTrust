import { describe, expect, it, vi } from "vitest";

import { PhotonMapProvider } from "./maps.js";

const TILES = { tileUrl: null, attribution: null };

function photonResponse(features: object[]) {
  return new Response(JSON.stringify({ type: "FeatureCollection", features }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

const feature = (
  name: string,
  props: Record<string, string>,
  coordinates: [number, number] = [18.42, -33.92],
) => ({
  type: "Feature",
  geometry: { type: "Point", coordinates },
  properties: { name, ...props },
});

describe("PhotonMapProvider", () => {
  it("asks Photon for places only and labels them name, city, state, country", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      photonResponse([
        feature("Woodstock", {
          city: "Cape Town",
          state: "Western Cape",
          country: "South Africa",
          countrycode: "za",
        }),
        feature("Cape Town", { state: "Western Cape", country: "South Africa", countrycode: "ZA" }),
        // Duplicate label and a feature without coordinates are skipped.
        feature("Cape Town", { state: "Western Cape", country: "South Africa", countrycode: "ZA" }),
        { type: "Feature", properties: { name: "Nowhere" } },
      ]),
    );
    const photon = new PhotonMapProvider("https://photon.example", TILES, fetcher);

    const results = await photon.geocode(" wood ", { limit: 5 });

    expect(results).toEqual([
      {
        label: "Woodstock, Cape Town, Western Cape, South Africa",
        location: { lng: 18.42, lat: -33.92 },
        countryCode: "ZA",
      },
      {
        label: "Cape Town, Western Cape, South Africa",
        location: { lng: 18.42, lat: -33.92 },
        countryCode: "ZA",
      },
    ]);
    const url = fetcher.mock.calls[0]?.[0] as URL;
    expect(url.origin + url.pathname).toBe("https://photon.example/api/");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      q: "wood",
      limit: "5",
      lang: "en",
      osm_tag: "place",
    });
    expect(photon.placesAttribution).toBe("© OpenStreetMap contributors");
  });

  it("filters by country and caches answers for a day", async () => {
    let now = 0;
    const fetcher = vi
      .fn<typeof fetch>()
      .mockImplementation(() =>
        Promise.resolve(
          photonResponse([
            feature("London", { country: "United Kingdom", countrycode: "GB" }),
            feature("London", { state: "Ontario", country: "Canada", countrycode: "CA" }),
          ]),
        ),
      );
    const photon = new PhotonMapProvider("https://photon.example", TILES, fetcher, () => now);

    const first = await photon.geocode("london", { limit: 3, country: "CA" });
    expect(first.map((r) => r.label)).toEqual(["London, Ontario, Canada"]);
    // Asked for more, because the country filter runs afterwards.
    expect((fetcher.mock.calls[0]?.[0] as URL).searchParams.get("limit")).toBe("9");

    await photon.geocode("London", { limit: 3, country: "CA" });
    expect(fetcher).toHaveBeenCalledTimes(1);

    now = 25 * 60 * 60 * 1000;
    await photon.geocode("london", { limit: 3, country: "CA" });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("returns no places (and caches nothing) when Photon fails", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response("busy", { status: 503 }))
      .mockRejectedValueOnce(new Error("network"))
      .mockResolvedValueOnce(photonResponse([feature("Durban", { countrycode: "ZA" })]));
    const photon = new PhotonMapProvider("https://photon.example", TILES, fetcher);

    expect(await photon.geocode("durban", { limit: 5 })).toEqual([]);
    expect(await photon.geocode("durban", { limit: 5 })).toEqual([]);
    expect((await photon.geocode("durban", { limit: 5 }))[0]?.label).toBe("Durban");
  });
});
