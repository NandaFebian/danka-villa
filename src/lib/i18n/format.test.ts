import { describe, expect, it } from "vitest";

import { splitRating } from "./format";

describe("splitRating", () => {
  it("memisah nilai & skala, desimal mengikuti bahasa", () => {
    expect(splitRating("9,2/10", "id")).toEqual({ score: "9,2", scale: "10" });
    expect(splitRating("9,2/10", "en")).toEqual({ score: "9.2", scale: "10" });
    expect(splitRating("9/10", "id")).toEqual({ score: "9", scale: "10" });
    expect(splitRating("4.9 / 5", "id")).toEqual({ score: "4,9", scale: "5" });
  });

  it("format tak dikenal: null", () => {
    expect(splitRating("bagus", "id")).toBeNull();
    expect(splitRating("", "en")).toBeNull();
  });
});
