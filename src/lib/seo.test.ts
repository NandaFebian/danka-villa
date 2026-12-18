// SEO M6 (PRD 9.7): metadata, JSON-LD LodgingBusiness, sitemap.

import { describe, expect, it } from "vitest";

import {
  absoluteUrl,
  buildSitemap,
  businessJsonLd,
  internationalPhone,
  jsonLdString,
  metaDescription,
  pageAlternates,
  priceRange,
  publicPageMetadata,
  villaJsonLd,
} from "./seo";

const SITE = "https://www.villa.test";

describe("absoluteUrl", () => {
  it("menggabungkan path dengan URL situs, dengan atau tanpa garis miring", () => {
    expect(absoluteUrl("/id/villa", SITE)).toBe("https://www.villa.test/id/villa");
    expect(absoluteUrl("/id/villa", `${SITE}/`)).toBe("https://www.villa.test/id/villa");
  });
});

describe("pageAlternates", () => {
  it("canonical ke bahasa halaman, hreflang ke kedua bahasa, x-default ke Indonesia", () => {
    expect(pageAlternates("en", "/villa/villa-kenanga")).toEqual({
      canonical: "/en/villa/villa-kenanga",
      languages: {
        id: "/id/villa/villa-kenanga",
        en: "/en/villa/villa-kenanga",
        "x-default": "/id/villa/villa-kenanga",
      },
    });
    expect(pageAlternates("id", "/").canonical).toBe("/id");
  });
});

describe("publicPageMetadata", () => {
  it("mengisi judul, deskripsi, Open Graph dan Twitter dengan foto", () => {
    const m = publicPageMetadata({
      lang: "id",
      path: "/villa/villa-kenanga",
      siteName: "Danka Villa",
      title: "Villa Kenanga",
      description: "Villa tiga kamar",
      images: ["a.jpg", "b.jpg", "c.jpg", "d.jpg", "e.jpg"],
    });
    expect(m.title).toBe("Villa Kenanga");
    expect(m.description).toBe("Villa tiga kamar");
    expect(m.openGraph).toMatchObject({
      siteName: "Danka Villa",
      locale: "id_ID",
      alternateLocale: ["en_US"],
      url: "/id/villa/villa-kenanga",
      title: "Villa Kenanga · Danka Villa",
    });
    expect((m.openGraph as { images: string[] }).images).toHaveLength(4);
    expect(m.twitter).toMatchObject({ card: "summary_large_image", images: ["a.jpg"] });
  });

  it("tanpa judul memakai judul default layout dan kartu kecil tanpa foto", () => {
    const m = publicPageMetadata({ lang: "en", path: "/faq", siteName: "Danka Villa" });
    expect(m.title).toBeUndefined();
    expect(m.twitter).toMatchObject({ card: "summary" });
    expect(m.openGraph).toMatchObject({ locale: "en_US", url: "/en/faq" });
  });
});

describe("metaDescription", () => {
  it("merapikan spasi dan membiarkan teks pendek", () => {
    expect(metaDescription("  Villa   tenang \n di Bali ")).toBe("Villa tenang di Bali");
    expect(metaDescription("")).toBeUndefined();
    expect(metaDescription(null)).toBeUndefined();
  });

  it("memotong teks panjang di batas kata dan menambahkan elipsis", () => {
    const text = "kata ".repeat(60);
    const out = metaDescription(text)!;
    expect(out.length).toBeLessThanOrEqual(160);
    expect(out.endsWith("kata…")).toBe(true);
  });
});

describe("priceRange & internationalPhone", () => {
  it("rentang dari harga biasa dan akhir pekan semua villa", () => {
    expect(
      priceRange([
        { basePrice: 900_000, weekendPrice: 1_100_000 },
        { basePrice: 1_500_000, weekendPrice: null },
      ]),
    ).toBe("Rp900.000–Rp1.500.000");
    expect(priceRange([{ basePrice: 900_000, weekendPrice: null }])).toBe("Rp900.000");
    expect(priceRange([])).toBeUndefined();
  });

  it("nomor WhatsApp jadi format internasional, nomor tidak sah diabaikan", () => {
    expect(internationalPhone("6281234567890")).toBe("+6281234567890");
    expect(internationalPhone("081234567890")).toBeUndefined();
    expect(internationalPhone(null)).toBeUndefined();
  });
});

const VILLA = {
  slug: "villa-kenanga",
  name: "Villa Kenanga",
  bedrooms: 3,
  amenities: ["Kolam renang", "Wi-Fi"],
  basePrice: 900_000,
  weekendPrice: 1_100_000,
  mapsUrl: null,
  photoUrls: ["https://cdn.test/1.jpg"],
};

describe("JSON-LD LodgingBusiness", () => {
  it("usaha di beranda berisi daftar villa dan rentang harga", () => {
    const ld = businessJsonLd({
      siteUrl: SITE,
      lang: "id",
      name: "Danka Villa",
      telephone: "+6281234567890",
      villas: [VILLA],
    });
    expect(ld).toMatchObject({
      "@context": "https://schema.org",
      "@type": "LodgingBusiness",
      "@id": "https://www.villa.test/#business",
      url: "https://www.villa.test/id",
      priceRange: "Rp900.000–Rp1.100.000",
      currenciesAccepted: "IDR",
      image: ["https://cdn.test/1.jpg"],
    });
    expect(ld.containsPlace).toEqual([
      expect.objectContaining({ name: "Villa Kenanga", url: "https://www.villa.test/id/villa/villa-kenanga" }),
    ]);
    // Kunci kosong tidak ikut.
    expect(ld).not.toHaveProperty("address");
    expect(ld).not.toHaveProperty("hasMap");
  });

  it("usaha dengan beberapa properti: alamat per villa dan profil sameAs", () => {
    const ld = businessJsonLd({
      siteUrl: SITE,
      lang: "en",
      name: "Danka Villa",
      address: ["Jl. Danau Poso 113", "Jl. Tunggak Bingin 9D"],
      sameAs: ["https://www.instagram.com/x/"],
      villas: [{ ...VILLA, address: "Jl. Danau Poso 113", mapsUrl: "https://maps.test/a" }],
    });
    expect(ld.address).toEqual(["Jl. Danau Poso 113", "Jl. Tunggak Bingin 9D"]);
    expect(ld.sameAs).toEqual(["https://www.instagram.com/x/"]);
    expect(ld.containsPlace).toEqual([
      expect.objectContaining({ address: "Jl. Danau Poso 113", hasMap: "https://maps.test/a" }),
    ]);
    // Satu alamat ditulis sebagai teks biasa, bukan daftar.
    expect(businessJsonLd({ siteUrl: SITE, lang: "id", name: "X", address: ["Jl. Satu"], villas: [] }).address).toBe(
      "Jl. Satu",
    );
  });

  it("villa detail berisi kamar dan fasilitas, tanpa rating buatan", () => {
    const ld = villaJsonLd({ siteUrl: SITE, lang: "en", siteName: "Danka Villa", villa: VILLA });
    expect(ld).toMatchObject({
      "@type": "LodgingBusiness",
      "@id": "https://www.villa.test/en/villa/villa-kenanga#villa",
      name: "Villa Kenanga",
      numberOfRooms: 3,
      brand: { "@type": "Brand", name: "Danka Villa" },
    });
    expect(ld.amenityFeature).toEqual([
      { "@type": "LocationFeatureSpecification", name: "Kolam renang", value: true },
      { "@type": "LocationFeatureSpecification", name: "Wi-Fi", value: true },
    ]);
    expect(ld).not.toHaveProperty("aggregateRating");
  });

  it("jsonLdString tidak bisa menutup tag script", () => {
    const out = jsonLdString({ name: "</script><script>alert(1)</script> &  " });
    expect(out).not.toContain("<");
    expect(out).not.toContain(">");
    expect(out).not.toContain(" ");
    expect(JSON.parse(out)).toEqual({ name: "</script><script>alert(1)</script> &  " });
  });
});

describe("buildSitemap", () => {
  it("halaman statis dan villa aktif, masing-masing dua bahasa dengan hreflang", () => {
    const entries = buildSitemap(SITE, [{ slug: "villa-kenanga", updatedAt: "2026-12-01T00:00:00Z" }]);
    expect(entries).toHaveLength(12);
    expect(entries.map((e) => e.url)).toContain("https://www.villa.test/en/paket");
    expect(entries.map((e) => e.url)).toContain("https://www.villa.test/en/villa/villa-kenanga");
    expect(entries.some((e) => e.url.includes("/dashboard"))).toBe(false);
    const villa = entries.find((e) => e.url === "https://www.villa.test/id/villa/villa-kenanga")!;
    expect(villa.lastModified).toBe("2026-12-01T00:00:00.000Z");
    expect(villa.alternates.languages).toEqual({
      id: "https://www.villa.test/id/villa/villa-kenanga",
      en: "https://www.villa.test/en/villa/villa-kenanga",
      "x-default": "https://www.villa.test/id/villa/villa-kenanga",
    });
    expect(entries.find((e) => e.url === "https://www.villa.test/id")!.priority).toBe(1);
  });
});
