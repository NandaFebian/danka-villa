// Validasi file content/*.json (PRD 9.8): ulasan, lokasi, kontak, paket, badge.

import { existsSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import badgesData from "../../content/badges.json";
import contactData from "../../content/contact.json";
import locationData from "../../content/location.json";
import packagesData from "../../content/packages.json";
import reviewsData from "../../content/reviews.json";
import {
  httpUrl,
  parseBadges,
  parseContact,
  parseLocation,
  parsePackages,
  parseReviews,
  telHref,
} from "./content-schema";

describe("parseReviews", () => {
  it("rating opsional, sumber & negara ikut, lang bebas BCP-47", () => {
    const reviews = parseReviews(
      {
        reviews: [
          {
            name: "Jannick",
            text: "Sehr schöne kleine Villa.",
            lang: "de",
            source: "Expedia",
            country: { id: "Jerman", en: "Germany" },
          },
        ],
      },
      "id",
    );
    expect(reviews).toEqual([
      { name: "Jannick", text: "Sehr schöne kleine Villa.", lang: "de", source: "Expedia", country: "Jerman" },
    ]);
    expect(reviews[0]).not.toHaveProperty("rating");
  });

  it("negara memakai teks Indonesia jika bahasa halaman kosong", () => {
    const [r] = parseReviews({ reviews: [{ name: "A", text: "B", country: { id: "Belanda" } }] }, "en");
    expect(r.country).toBe("Belanda");
  });

  it("melewati ulasan rusak: tanpa nama/teks, rating di luar 1-5, tanggal atau lang tidak sah", () => {
    const reviews = parseReviews(
      {
        reviews: [
          { name: "", text: "x" },
          { name: "A", text: "" },
          { name: "A", text: "x", rating: 6 },
          { name: "A", text: "x", rating: 4.5 },
          { name: "A", text: "x", date: "2026-13-01" },
          { name: "A", text: "x", lang: "bukan bahasa!" },
          null,
          { name: "Sah", text: "x", rating: 5 },
        ],
      },
      "id",
    );
    expect(reviews.map((r) => r.name)).toEqual(["Sah"]);
  });

  it("ulasan bertanggal terbaru dulu; data bukan objek = kosong", () => {
    const reviews = parseReviews(
      {
        reviews: [
          { name: "Lama", text: "x", date: "2025-01-01" },
          { name: "Baru", text: "x", date: "2026-01-01" },
        ],
      },
      "id",
    );
    expect(reviews.map((r) => r.name)).toEqual(["Baru", "Lama"]);
    expect(parseReviews(null, "id")).toEqual([]);
    expect(parseReviews({ reviews: "x" }, "id")).toEqual([]);
  });
});

describe("parseLocation", () => {
  it("daftar properti dengan link & embed Google Maps, teks per bahasa", () => {
    const loc = parseLocation(
      {
        properties: [
          { villa: "villa-a", name: "Villa A", address: "Jl. Satu", mapsQuery: "Villa A Sanur" },
          { name: "Tanpa peta", address: "Jl. Dua", mapsQuery: "" },
          { name: "Tanpa alamat" },
        ],
        access: { id: ["Dekat bandara"], en: [] },
        nearby: { id: ["Pantai"], en: ["Beach"] },
      },
      "en",
    );
    expect(loc.properties).toEqual([
      {
        villa: "villa-a",
        name: "Villa A",
        address: "Jl. Satu",
        mapsUrl: "https://www.google.com/maps/search/?api=1&query=Villa%20A%20Sanur",
        embedUrl: "https://www.google.com/maps?q=Villa%20A%20Sanur&output=embed",
      },
      { name: "Tanpa peta", address: "Jl. Dua", mapsUrl: null, embedUrl: null },
    ]);
    // Daftar Inggris kosong: memakai daftar Indonesia.
    expect(loc.access).toEqual(["Dekat bandara"]);
    expect(loc.nearby).toEqual(["Beach"]);
  });
});

describe("parseContact", () => {
  it("telepon jadi link tel:, email & link sosial yang tidak sah dibuang", () => {
    const contact = parseContact({
      phone: "+62 361 6201177",
      emails: ["a@b.id", "bukan-email", "x@y.com<script>"],
      social: [
        { label: "Instagram", url: "https://www.instagram.com/x/" },
        { label: "Jahat", url: "javascript:alert(1)" },
        { label: "", url: "https://kosong.test" },
      ],
    });
    expect(contact.phone).toEqual({ display: "+62 361 6201177", href: "tel:+623616201177" });
    expect(contact.emails).toEqual(["a@b.id"]);
    expect(contact.social).toEqual([{ label: "Instagram", url: "https://www.instagram.com/x/" }]);
  });

  it("telHref menolak isi yang bukan nomor telepon", () => {
    expect(telHref("0361 620 1177")).toBe("tel:03616201177");
    expect(telHref("123")).toBeNull();
    expect(telHref("tel:123456;x")).toBeNull();
  });

  it("httpUrl hanya menerima http/https", () => {
    expect(httpUrl("https://a.test/x")).toBe("https://a.test/x");
    expect(httpUrl("ftp://a.test")).toBeNull();
    expect(httpUrl("bukan url")).toBeNull();
    expect(httpUrl(5)).toBeNull();
  });
});

describe("parsePackages", () => {
  it("paket valid per bahasa; slug ganda, tanpa isi, atau gambar luar dilewati", () => {
    const { packages, gallery } = parsePackages(
      {
        packages: [
          {
            slug: "honeymoon",
            villa: "villa-a",
            title: { id: "Paket Honeymoon", en: "Honeymoon Package" },
            subtitle: { id: "Berdua" },
            items: { id: ["Sarapan"], en: ["Breakfast"] },
            image: { src: "/images/packages/honeymoon.webp", width: 600, height: 900 },
            alt: { id: "Kamar", en: "Room" },
          },
          { slug: "honeymoon", title: { id: "Ganda" }, items: { id: ["x"] } },
          { slug: "Bukan Slug", title: { id: "x" }, items: { id: ["x"] } },
          { slug: "kosong", title: { id: "Kosong" }, items: { id: [] } },
          {
            slug: "luar",
            title: { id: "Gambar luar" },
            items: { id: ["x"] },
            image: { src: "https://evil.test/a.webp", width: 1, height: 1 },
          },
        ],
        gallery: [
          { image: { src: "/images/packages/a.webp", width: 800, height: 600 }, alt: { id: "Foto" } },
          { image: { src: "/../secret.webp", width: 800, height: 600 }, alt: { id: "x" } },
          { image: { src: "/images/packages/b.webp", width: 800, height: 600 } },
        ],
      },
      "en",
    );
    expect(packages).toEqual([
      {
        slug: "honeymoon",
        villa: "villa-a",
        title: "Honeymoon Package",
        subtitle: "Berdua",
        items: ["Breakfast"],
        image: { src: "/images/packages/honeymoon.webp", width: 600, height: 900 },
        alt: "Room",
      },
      { slug: "luar", title: "Gambar luar", subtitle: "", items: ["x"], image: null, alt: "Gambar luar" },
    ]);
    expect(gallery).toEqual([{ image: { src: "/images/packages/a.webp", width: 800, height: 600 }, alt: "Foto" }]);
  });
});

describe("parseBadges", () => {
  it("badge tanpa nama atau gambar sah dilewati; url hanya http/https", () => {
    const badges = parseBadges({
      platforms: [
        { name: "Agoda", rating: "9,3/10", image: { src: "/images/badges/agoda.webp", width: 480, height: 152 } },
        { name: "Expedia", image: { src: "/images/badges/expedia.webp", width: 374, height: 105 }, url: "javascript:x" },
        { name: "", image: { src: "/images/badges/x.webp", width: 1, height: 1 } },
        { name: "Rusak", image: { src: "/images/badges/x.webp", width: 0, height: 1 } },
      ],
      chse: { image: { src: "/images/badges/chse.webp", width: 300, height: 150 } },
    });
    expect(badges.platforms).toEqual([
      { name: "Agoda", rating: "9,3/10", image: { src: "/images/badges/agoda.webp", width: 480, height: 152 } },
      { name: "Expedia", image: { src: "/images/badges/expedia.webp", width: 374, height: 105 } },
    ]);
    expect(badges.chse).toEqual({ src: "/images/badges/chse.webp", width: 300, height: 150 });
    expect(parseBadges({}).chse).toBeNull();
  });
});

describe("file content/ yang dipakai situs", () => {
  it("semua entri lolos validasi di kedua bahasa", () => {
    for (const lang of ["id", "en"] as const) {
      expect(parseReviews(reviewsData, lang)).toHaveLength(reviewsData.reviews.length);
      const loc = parseLocation(locationData, lang);
      expect(loc.properties).toHaveLength(locationData.properties.length);
      expect(loc.access.length).toBeGreaterThan(0);
      expect(loc.nearby.length).toBeGreaterThan(0);
      const { packages, gallery } = parsePackages(packagesData, lang);
      expect(packages).toHaveLength(packagesData.packages.length);
      expect(packages.every((p) => p.image !== null)).toBe(true);
      expect(gallery).toHaveLength(packagesData.gallery.length);
    }
    const contact = parseContact(contactData);
    expect(contact.phone).not.toBeNull();
    expect(contact.emails).toHaveLength(contactData.emails.length);
    expect(contact.social).toHaveLength(contactData.social.length);
    const badges = parseBadges(badgesData);
    expect(badges.platforms).toHaveLength(badgesData.platforms.length);
    expect(badges.chse).not.toBeNull();
  });

  it("setiap gambar yang dirujuk ada di public/", () => {
    const { packages, gallery } = parsePackages(packagesData, "id");
    const { platforms, chse } = parseBadges(badgesData);
    const srcs = [
      ...packages.flatMap((p) => (p.image ? [p.image.src] : [])),
      ...gallery.map((g) => g.image.src),
      ...platforms.map((b) => b.image.src),
      ...(chse ? [chse.src] : []),
    ];
    for (const src of srcs) {
      expect(existsSync(path.join(process.cwd(), "public", src)), src).toBe(true);
    }
  });

  it("slug paket sama dengan anchor redirect URL lama", () => {
    expect(parsePackages(packagesData, "en").packages.map((p) => p.slug)).toEqual([
      "honeymoon",
      "intimate",
      "lovecation",
      "romantic-dinner",
    ]);
  });
});
