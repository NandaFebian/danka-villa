// Proxy M6: villa yang tidak ada/nonaktif mendapat HTTP 404 sungguhan.

import { describe, expect, it, vi } from "vitest";

import { checkVillaSlug, parseVillaDetailPath } from "./villa-route-check";

const env = { supabaseUrl: "https://abc.supabase.co", anonKey: "anon" };

function fakeFetch(response: Response | Error) {
  return vi.fn(async () => {
    if (response instanceof Error) throw response;
    return response;
  }) as unknown as typeof fetch;
}

describe("parseVillaDetailPath", () => {
  it("mengenali halaman detail villa dalam dua bahasa", () => {
    expect(parseVillaDetailPath("/id/villa/villa-kenanga")).toEqual({ lang: "id", slug: "villa-kenanga" });
    expect(parseVillaDetailPath("/en/villa/villa-kenanga/")).toEqual({ lang: "en", slug: "villa-kenanga" });
    expect(parseVillaDetailPath("/id/villa/BAD%20slug")).toEqual({ lang: "id", slug: "BAD slug" });
  });

  it("mengabaikan path lain", () => {
    expect(parseVillaDetailPath("/id/villa")).toBeNull();
    expect(parseVillaDetailPath("/fr/villa/villa-kenanga")).toBeNull();
    expect(parseVillaDetailPath("/id/villa/a/b")).toBeNull();
    expect(parseVillaDetailPath("/dashboard")).toBeNull();
  });
});

describe("checkVillaSlug", () => {
  it("villa aktif ditemukan, dengan query yang hanya membaca villa aktif", async () => {
    const fetchImpl = fakeFetch(Response.json([{ id: "1" }]));
    expect(await checkVillaSlug("villa-kenanga", { ...env, fetchImpl })).toBe("found");
    const url = new URL(String(vi.mocked(fetchImpl).mock.calls[0][0]));
    expect(url.pathname).toBe("/rest/v1/villas");
    expect(url.searchParams.get("slug")).toBe("eq.villa-kenanga");
    expect(url.searchParams.get("is_active")).toBe("eq.true");
  });

  it("tidak ada baris = missing (404)", async () => {
    expect(await checkVillaSlug("villa-hilang", { ...env, fetchImpl: fakeFetch(Response.json([])) })).toBe("missing");
  });

  it("slug tidak sah langsung missing tanpa memanggil database", async () => {
    const fetchImpl = fakeFetch(Response.json([]));
    expect(await checkVillaSlug("BAD slug", { ...env, fetchImpl })).toBe("missing");
    expect(await checkVillaSlug("a".repeat(81), { ...env, fetchImpl })).toBe("missing");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("gangguan tidak pernah membuat villa tampak hilang", async () => {
    expect(await checkVillaSlug("villa-kenanga", { ...env, fetchImpl: fakeFetch(new Error("timeout")) })).toBe(
      "unknown",
    );
    expect(
      await checkVillaSlug("villa-kenanga", { ...env, fetchImpl: fakeFetch(new Response("x", { status: 503 })) }),
    ).toBe("unknown");
    expect(await checkVillaSlug("villa-kenanga", { supabaseUrl: undefined, anonKey: undefined })).toBe("unknown");
  });
});
