import { describe, expect, it } from "vitest";

import { MAX_ALT, photoKey, planPhotos } from "./photo-plan.mjs";

describe("photoKey", () => {
  it("membuat nama objek dari nama file", () => {
    expect(photoKey("Dankalih Building 1.png")).toBe("dankalih-building-1");
    expect(photoKey("romantic-villa-danka-2.jpg")).toBe("romantic-villa-danka-2");
  });
});

describe("planPhotos tanpa manifest", () => {
  it("mengikuti urutan lama dan mengabaikan file non-gambar", () => {
    const files = ["Bedroom 1.jpeg", "notes.txt", "Pool 2.jpeg", "Dankalih Building 1.png", "Pool 10.png", "zz.webp"];
    expect(planPhotos(files).map((p) => p.file)).toEqual([
      "Dankalih Building 1.png",
      "Pool 2.jpeg",
      "Pool 10.png",
      "Bedroom 1.jpeg",
      "zz.webp",
    ]);
    expect(planPhotos(files).every((p) => p.alt === null)).toBe(true);
  });

  it("menolak dua file yang jadi key sama", () => {
    expect(() => planPhotos(["Bathroom 1.jpeg", "bathroom-1.jpg"])).toThrow(/bathroom-1\.webp/);
  });
});

describe("planPhotos dengan manifest", () => {
  const files = ["a.jpg", "b.png", "c.jpg", "manifest.json"];

  it("memakai urutan & alt manifest dan hanya file yang terdaftar", () => {
    const plan = planPhotos(files, [
      { file: "c.jpg", alt: " Sampul " },
      { file: "a.jpg", alt: "Kamar" },
    ]);
    expect(plan).toEqual([
      { file: "c.jpg", key: "c", alt: "Sampul" },
      { file: "a.jpg", key: "a", alt: "Kamar" },
    ]);
  });

  it("menolak manifest yang tidak valid", () => {
    expect(() => planPhotos(files, {})).toThrow(/array/);
    expect(() => planPhotos(files, [{ file: "x.jpg", alt: "X" }])).toThrow(/tidak ada di folder/);
    expect(() => planPhotos(files, [{ file: "a.jpg" }])).toThrow(/wajib/);
    expect(() => planPhotos(files, [{ file: "a.jpg", alt: "x".repeat(MAX_ALT + 1) }])).toThrow(/160/);
    expect(() => planPhotos(files, [{ file: "manifest.json", alt: "X" }])).toThrow(/JPEG/);
    expect(() =>
      planPhotos(files, [
        { file: "a.jpg", alt: "A" },
        { file: "a.jpg", alt: "A lagi" },
      ]),
    ).toThrow(/sama-sama/);
  });
});
