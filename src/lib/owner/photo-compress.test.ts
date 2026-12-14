// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";

import { PhotoError, compressPhoto } from "./photo-compress";
import { MAX_PHOTO_BYTES } from "./photos";

// jsdom tidak punya canvas sungguhan: decode & toBlob dipalsukan, yang diuji
// adalah keputusan ukuran, format, dan kualitas.

type BlobPlan = (type: string, quality: number) => { type: string; size: number } | null;

function setup(width: number, height: number, plan: BlobPlan) {
  const calls: { type: string; quality: number }[] = [];
  const drawn: number[][] = [];
  const close = vi.fn();
  vi.stubGlobal("createImageBitmap", vi.fn(async () => ({ width, height, close })));
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (this: HTMLCanvasElement) {
    return {
      fillRect: () => {},
      drawImage: (_src: unknown, _x: number, _y: number, w: number, h: number) => drawn.push([w, h]),
      fillStyle: "",
    } as unknown as CanvasRenderingContext2D;
  } as unknown as HTMLCanvasElement["getContext"]);
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((cb, type = "image/png", quality = 0.92) => {
    calls.push({ type, quality });
    const out = plan(type, quality as number);
    cb(out ? new Blob([new Uint8Array(out.size)], { type: out.type }) : null);
  });
  return { calls, drawn, close };
}

const file = new File([new Uint8Array(10)], "foto.jpg", { type: "image/jpeg" });

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("compressPhoto", () => {
  it("foto HP 4032×3024 dikecilkan ke 1920×1440 dan dijadikan WebP", async () => {
    const { calls, drawn, close } = setup(4032, 3024, (type) => ({ type, size: 400_000 }));
    const blob = await compressPhoto(file);
    expect(blob.type).toBe("image/webp");
    expect(blob.size).toBeLessThanOrEqual(MAX_PHOTO_BYTES);
    expect(drawn).toEqual([[1920, 1440]]);
    expect(calls).toEqual([{ type: "image/webp", quality: 0.82 }]);
    expect(close).toHaveBeenCalled();
  });

  it("browser tanpa WebP → JPEG", async () => {
    const { calls } = setup(1000, 800, (type) =>
      type === "image/webp" ? { type: "image/png", size: 3_000_000 } : { type, size: 300_000 },
    );
    const blob = await compressPhoto(file);
    expect(blob.type).toBe("image/jpeg");
    expect(calls.map((c) => c.type)).toEqual(["image/webp", "image/jpeg"]);
  });

  it("kualitas diturunkan sampai ≤ 1,5 MB", async () => {
    const { calls } = setup(1920, 1080, (type, q) => ({ type, size: q > 0.6 ? 2_000_000 : 1_000_000 }));
    const blob = await compressPhoto(file);
    expect(blob.size).toBe(1_000_000);
    expect(calls.map((c) => c.quality)).toEqual([0.82, 0.7, 0.58]);
  });

  it("menyerah dengan pesan jelas jika tetap terlalu besar", async () => {
    setup(1920, 1080, (type) => ({ type, size: 5_000_000 }));
    await expect(compressPhoto(file)).rejects.toThrow(PhotoError);
  });
});
