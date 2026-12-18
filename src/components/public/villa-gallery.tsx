"use client";

import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

import { VillaPhoto } from "@/components/public/villa-photo";
import { cn } from "@/lib/utils";

export type GalleryPhoto = { url: string; alt: string };

export type GalleryLabels = {
  gallery: string;
  noPhoto: string;
  viewer: string;
  close: string;
  prev: string;
  next: string;
  zoomIn: string;
  zoomOut: string;
  /** "Lihat semua N foto" untuk ubin terakhir di desktop (hanya jika foto > 5). */
  showAll: string;
  /** Label tombol per foto, urutan sama dengan `photos`. */
  open: string[];
};

const MIN_SCALE = 1;
const MAX_SCALE = 4;
const STEP = 1.5;
/** Zoom saat foto diklik / diketuk dua kali. */
const TAP_SCALE = 2.5;
const SWIPE_PX = 50;
const TAP_SLOP_PX = 6;
const DOUBLE_TAP_MS = 300;

type View = { scale: number; x: number; y: number };
const RESET: View = { scale: 1, x: 0, y: 0 };

/**
 * Galeri foto halaman detail villa (minimal satu foto): grid foto (layout lama) yang tiap fotonya
 * bisa dibuka di penampil layar penuh (<dialog> bawaan: fokus terkunci, Esc
 * menutup, fokus kembali ke foto). Di penampil: geser foto (tombol, panah
 * kiri/kanan, usap), zoom (tombol, +/-, roda mouse, klik, ketuk dua kali,
 * cubit) dan geser foto yang sedang diperbesar.
 */
export function VillaGallery({ photos, labels }: { photos: GalleryPhoto[]; labels: GalleryLabels }) {
  const [index, setIndex] = useState<number | null>(null);
  const rest = photos.slice(1);

  const tile = (i: number, sizes: string, className: string, extra?: React.ReactNode, preload?: boolean) => (
    <div key={photos[i].url} className={cn("group relative overflow-hidden", className)}>
      <VillaPhoto
        photo={photos[i]}
        fallbackAlt={photos[i].alt}
        noPhotoLabel={labels.noPhoto}
        sizes={sizes}
        preload={preload}
        className="size-full transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none"
      />
      {extra}
      <button
        type="button"
        onClick={() => setIndex(i)}
        aria-label={labels.open[i]}
        className="absolute inset-0 cursor-zoom-in rounded-[inherit] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/60 focus-visible:ring-inset"
      />
    </div>
  );

  const hiddenOnDesktop = photos.length - 5;

  return (
    <section aria-label={labels.gallery} className="grid gap-2 sm:grid-cols-4 sm:grid-rows-2">
      {tile(
        0,
        "(min-width: 640px) 50vw, 100vw",
        "aspect-4/3 w-full rounded-xl sm:col-span-2 sm:row-span-2 sm:aspect-auto sm:h-full sm:min-h-80",
        undefined,
        true,
      )}
      {rest.slice(0, 4).map((_, j) =>
        tile(
          j + 1,
          "(min-width: 640px) 25vw, 100vw",
          "hidden aspect-4/3 w-full rounded-xl sm:block",
          j === 3 && hiddenOnDesktop > 0 ? (
            <span
              aria-hidden
              className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/45 px-3 text-center text-sm font-semibold text-white"
            >
              {labels.showAll}
            </span>
          ) : undefined,
        ),
      )}
      {rest.length > 0 ? (
        <div className="flex gap-2 overflow-x-auto sm:hidden">
          {rest.map((_, j) => tile(j + 1, "60vw", "aspect-4/3 w-3/5 shrink-0 rounded-lg"))}
        </div>
      ) : null}
      {index !== null ? (
        <Lightbox photos={photos} labels={labels} index={index} onIndex={setIndex} onClose={() => setIndex(null)} />
      ) : null}
    </section>
  );
}

function Lightbox({
  photos,
  labels,
  index,
  onIndex,
  onClose,
}: {
  photos: GalleryPhoto[];
  labels: GalleryLabels;
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [view, setViewState] = useState<View>(RESET);
  const [gesturing, setGesturing] = useState(false);
  // Salinan `view` untuk handler gestur yang berjalan beruntun dalam satu frame.
  const viewRef = useRef(view);
  const setView = useCallback((next: View) => {
    viewRef.current = next;
    setViewState(next);
  }, []);

  // Status gestur penunjuk (mouse/jari) yang sedang aktif.
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{
    startX: number;
    startY: number;
    moved: boolean;
    pinchDist: number;
    pinchScale: number;
    lastTap: { t: number; x: number; y: number } | null;
  }>({ startX: 0, startY: 0, moved: false, pinchDist: 0, pinchScale: 1, lastTap: null });

  const count = photos.length;
  const photo = photos[index];
  // Foto lain: kembali ke ukuran awal.
  const go = useCallback(
    (delta: number) => {
      setView(RESET);
      onIndex((index + delta + count) % count);
    },
    [count, index, onIndex, setView],
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  /** Batasi skala & geseran agar foto tidak lari keluar layar. */
  const clamp = useCallback((next: View): View => {
    const stage = stageRef.current;
    const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, next.scale));
    if (!stage || scale === 1) return RESET;
    const maxX = (stage.clientWidth * (scale - 1)) / 2;
    const maxY = (stage.clientHeight * (scale - 1)) / 2;
    return {
      scale,
      x: Math.min(maxX, Math.max(-maxX, next.x)),
      y: Math.min(maxY, Math.max(-maxY, next.y)),
    };
  }, []);

  /** Zoom ke `scale` dengan titik layar (clientX/Y) tetap di tempatnya; tanpa titik = tengah. */
  const zoomTo = useCallback(
    (scale: number, clientX?: number, clientY?: number) => {
      const stage = stageRef.current;
      const v = viewRef.current;
      let px = 0;
      let py = 0;
      if (stage && clientX !== undefined && clientY !== undefined) {
        const r = stage.getBoundingClientRect();
        px = clientX - (r.left + r.width / 2);
        py = clientY - (r.top + r.height / 2);
      }
      const s = Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));
      const k = s / v.scale;
      setView(clamp({ scale: s, x: px - (px - v.x) * k, y: py - (py - v.y) * k }));
    },
    [clamp, setView],
  );

  // Roda mouse = zoom. Listener non-pasif agar halaman di belakang tidak ikut
  // tergulir (termasuk Lenis).
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    function onWheel(event: WheelEvent) {
      event.preventDefault();
      const factor = Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.002));
      zoomTo(viewRef.current.scale * factor, event.clientX, event.clientY);
    }
    stage.addEventListener("wheel", onWheel, { passive: false });
    return () => stage.removeEventListener("wheel", onWheel);
  }, [zoomTo]);

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === "ArrowRight" && count > 1) go(1);
    else if (event.key === "ArrowLeft" && count > 1) go(-1);
    else if (event.key === "+" || event.key === "=") zoomTo(viewRef.current.scale * STEP);
    else if (event.key === "-") zoomTo(viewRef.current.scale / STEP);
    else if (event.key === "0") setView(RESET);
    else return;
    event.preventDefault();
  }

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const g = gesture.current;
    if (pointers.current.size === 1) {
      g.startX = event.clientX;
      g.startY = event.clientY;
      g.moved = false;
    } else if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      g.pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
      g.pinchScale = viewRef.current.scale;
      g.moved = true;
    }
    setGesturing(true);
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const prev = pointers.current.get(event.pointerId);
    if (!prev) return;
    const g = gesture.current;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (Math.hypot(event.clientX - g.startX, event.clientY - g.startY) > TAP_SLOP_PX) g.moved = true;

    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (g.pinchDist > 0) zoomTo((g.pinchScale * dist) / g.pinchDist, (a.x + b.x) / 2, (a.y + b.y) / 2);
    } else if (viewRef.current.scale > 1) {
      const v = viewRef.current;
      setView(clamp({ ...v, x: v.x + event.clientX - prev.x, y: v.y + event.clientY - prev.y }));
    }
  }

  function onPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (!pointers.current.has(event.pointerId)) return;
    const wasSingle = pointers.current.size === 1;
    pointers.current.delete(event.pointerId);
    if (pointers.current.size > 0) return;
    setGesturing(false);
    if (!wasSingle || event.type === "pointercancel") return;

    const g = gesture.current;
    const dx = event.clientX - g.startX;
    const zoomed = viewRef.current.scale > 1;

    if (!g.moved) {
      // Mouse: klik = zoom masuk/keluar. Sentuh: ketuk dua kali.
      const now = event.timeStamp;
      const last = g.lastTap;
      const isDoubleTap =
        event.pointerType !== "mouse" &&
        last !== null &&
        now - last.t < DOUBLE_TAP_MS &&
        Math.hypot(event.clientX - last.x, event.clientY - last.y) < 30;
      if (event.pointerType === "mouse" || isDoubleTap) {
        if (zoomed) setView(RESET);
        else zoomTo(TAP_SCALE, event.clientX, event.clientY);
        g.lastTap = null;
      } else {
        g.lastTap = { t: now, x: event.clientX, y: event.clientY };
      }
    } else if (!zoomed && count > 1 && Math.abs(dx) > SWIPE_PX) {
      go(dx < 0 ? 1 : -1);
    }
  }

  const zoomed = view.scale > 1;
  const iconButton =
    "inline-flex size-11 items-center justify-center rounded-full text-white outline-none hover:bg-white/15 focus-visible:ring-[3px] focus-visible:ring-white/60 disabled:opacity-40 disabled:hover:bg-transparent";

  return (
    <dialog
      ref={dialogRef}
      aria-label={labels.viewer}
      data-lenis-prevent
      onClose={onClose}
      onKeyDown={onKeyDown}
      className="m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden bg-black p-0 text-white backdrop:bg-black"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between gap-2 px-2 py-2 sm:px-4">
          <p className="px-2 text-sm font-semibold tabular-nums" aria-live="polite">
            {index + 1} / {count}
          </p>
          <div className="flex items-center gap-1">
            <button
              type="button"
              className={iconButton}
              onClick={() => zoomTo(view.scale / STEP)}
              disabled={!zoomed}
              aria-label={labels.zoomOut}
              title={labels.zoomOut}
            >
              <ZoomOut className="size-5" aria-hidden />
            </button>
            <button
              type="button"
              className={iconButton}
              onClick={() => zoomTo(view.scale * STEP)}
              disabled={view.scale >= MAX_SCALE}
              aria-label={labels.zoomIn}
              title={labels.zoomIn}
            >
              <ZoomIn className="size-5" aria-hidden />
            </button>
            <button
              type="button"
              className={iconButton}
              onClick={() => dialogRef.current?.close()}
              aria-label={labels.close}
              title={labels.close}
              autoFocus
            >
              <X className="size-6" aria-hidden />
            </button>
          </div>
        </div>

        <div className="relative min-h-0 flex-1">
          <div
            ref={stageRef}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            className={cn(
              "absolute inset-0 touch-none overflow-hidden select-none",
              zoomed ? (gesturing ? "cursor-grabbing" : "cursor-grab") : "cursor-zoom-in",
            )}
          >
            <div
              className={cn(
                "absolute inset-0 will-change-transform",
                !gesturing && "motion-safe:transition-transform motion-safe:duration-200",
              )}
              style={{ transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.scale})` }}
            >
              <Image
                key={photo.url}
                src={photo.url}
                alt={photo.alt}
                fill
                // Diperbesar: minta versi beresolusi lebih tinggi agar tetap tajam.
                sizes={zoomed ? "300vw" : "100vw"}
                draggable={false}
                className="object-contain"
              />
            </div>
          </div>

          {count > 1 ? (
            <>
              <button
                type="button"
                onClick={() => go(-1)}
                aria-label={labels.prev}
                title={labels.prev}
                className={cn(iconButton, "absolute top-1/2 left-2 -translate-y-1/2 bg-black/40 sm:left-4")}
              >
                <ChevronLeft className="size-6" aria-hidden />
              </button>
              <button
                type="button"
                onClick={() => go(1)}
                aria-label={labels.next}
                title={labels.next}
                className={cn(iconButton, "absolute top-1/2 right-2 -translate-y-1/2 bg-black/40 sm:right-4")}
              >
                <ChevronRight className="size-6" aria-hidden />
              </button>
            </>
          ) : null}
        </div>

        <p className="min-h-10 px-4 py-2 text-center text-sm text-white/80">{photo.alt}</p>
      </div>
    </dialog>
  );
}
