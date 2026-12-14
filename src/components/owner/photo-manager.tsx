"use client";

import { ArrowDown, ArrowUp, ImagePlus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { PhotoError, compressPhoto } from "@/lib/owner/photo-compress";
import { MAX_ALT, MAX_PHOTOS_PER_VILLA, MAX_SOURCE_BYTES, photoStoragePath } from "@/lib/owner/photos";
import { createClient } from "@/lib/supabase/client";
import { VILLA_PHOTO_BUCKET } from "@/lib/villa-photos";

export type ManagedPhoto = { id: string; url: string; alt: string | null };

export type PhotoActions = {
  registerPhoto: (villaId: string, storagePath: string) => Promise<{ error?: string }>;
  updatePhotoAlt: (photoId: string, alt: string) => Promise<{ error?: string }>;
  movePhoto: (photoId: string, direction: "up" | "down") => Promise<{ error?: string }>;
  deletePhoto: (photoId: string) => Promise<{ error?: string }>;
};

/** Unggah sebelum disimpan: foto dikompres di browser lalu dikirim ke Storage. */
async function uploadOne(villaId: string, file: File, register: PhotoActions["registerPhoto"]) {
  if (file.size > MAX_SOURCE_BYTES) throw new PhotoError(`${file.name}: file terlalu besar (maks. 30 MB).`);
  const blob = await compressPhoto(file);
  const path = photoStoragePath(villaId, crypto.randomUUID(), blob.type);
  const storage = createClient().storage.from(VILLA_PHOTO_BUCKET);
  const { error } = await storage.upload(path, blob, {
    contentType: blob.type,
    cacheControl: "31536000",
    upsert: false,
  });
  if (error) throw new PhotoError(`${file.name}: gagal diunggah. Periksa sinyal lalu coba lagi.`);
  const result = await register(villaId, path);
  if (result.error) {
    await storage.remove([path]);
    throw new PhotoError(`${file.name}: ${result.error}`);
  }
}

/** Kelola foto villa: unggah (dikompres), teks alternatif, urutan, hapus. */
export function PhotoManager({
  villaId,
  photos,
  actions,
}: {
  villaId: string;
  photos: ManagedPhoto[];
  actions: PhotoActions;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [toDelete, setToDelete] = useState<ManagedPhoto | null>(null);
  const [pending, startTransition] = useTransition();

  async function onFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    const list = [...files].slice(0, Math.max(0, MAX_PHOTOS_PER_VILLA - photos.length));
    const problems: string[] = [];
    if (list.length < files.length) problems.push(`Maksimal ${MAX_PHOTOS_PER_VILLA} foto per villa.`);
    for (let i = 0; i < list.length; i++) {
      setProgress(`Mengompres & mengunggah foto ${i + 1} dari ${list.length}…`);
      try {
        await uploadOne(villaId, list[i], actions.registerPhoto);
      } catch (error) {
        problems.push(error instanceof PhotoError ? error.message : `${list[i].name}: gagal diunggah.`);
      }
    }
    setProgress(null);
    setErrors(problems);
    if (inputRef.current) inputRef.current.value = "";
    router.refresh();
  }

  function run(task: () => Promise<{ error?: string }>) {
    startTransition(async () => {
      const result = await task();
      setErrors(result.error ? [result.error] : []);
      router.refresh();
    });
  }

  const busy = progress !== null || pending;

  return (
    <section className="flex flex-col gap-4" aria-labelledby="foto-villa">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="foto-villa" className="text-lg font-semibold">
          Foto ({photos.length})
        </h2>
        <Button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy || photos.length >= MAX_PHOTOS_PER_VILLA}
          className="h-11 text-base"
        >
          <ImagePlus aria-hidden /> Tambah foto
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
          multiple
          hidden
          onChange={(e) => void onFiles(e.currentTarget.files)}
          aria-label="Pilih foto"
        />
      </div>
      <p className="text-sm text-muted-foreground">
        Foto otomatis dikecilkan (sisi terpanjang 1920 px) dan dikompres sebelum diunggah. Foto pertama
        menjadi foto utama.
      </p>

      {progress ? (
        <p role="status" className="rounded-md bg-sky-50 px-3 py-2 text-sm text-sky-900 dark:bg-sky-950 dark:text-sky-100">
          {progress}
        </p>
      ) : null}
      {errors.length > 0 ? (
        <ul role="alert" className="flex flex-col gap-1 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      ) : null}

      {photos.length === 0 ? (
        <p className="rounded-xl border-2 border-dashed p-6 text-center text-muted-foreground">
          Belum ada foto. Website memakai gambar pengganti sampai foto ditambahkan.
        </p>
      ) : (
        <ol className="grid gap-4 sm:grid-cols-2">
          {photos.map((photo, index) => (
            <li key={photo.id} className="flex flex-col gap-2 rounded-xl border p-3">
              <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-muted">
                {/* Pratinjau kecil di dashboard; halaman publik memakai next/image. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo.url} alt={photo.alt ?? ""} className="size-full object-cover" loading="lazy" />
                {index === 0 ? (
                  <span className="absolute left-2 top-2 rounded bg-background/90 px-2 py-0.5 text-xs font-medium">
                    Foto utama
                  </span>
                ) : null}
              </div>
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  const alt = String(new FormData(e.currentTarget).get("alt") ?? "");
                  run(() => actions.updatePhotoAlt(photo.id, alt));
                }}
              >
                <Input
                  name="alt"
                  defaultValue={photo.alt ?? ""}
                  maxLength={MAX_ALT}
                  placeholder="Keterangan foto, mis. Kolam renang"
                  aria-label={`Keterangan foto ${index + 1}`}
                  className="h-11 text-base"
                />
                <Button type="submit" variant="outline" disabled={busy} className="h-11">
                  Simpan
                </Button>
              </form>
              <div className="grid grid-cols-3 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-11"
                  disabled={busy || index === 0}
                  onClick={() => run(() => actions.movePhoto(photo.id, "up"))}
                  aria-label={`Geser foto ${index + 1} ke depan`}
                >
                  <ArrowUp aria-hidden /> Depan
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-11"
                  disabled={busy || index === photos.length - 1}
                  onClick={() => run(() => actions.movePhoto(photo.id, "down"))}
                  aria-label={`Geser foto ${index + 1} ke belakang`}
                >
                  <ArrowDown aria-hidden /> Belakang
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 text-destructive"
                  disabled={busy}
                  onClick={() => setToDelete(photo)}
                  aria-label={`Hapus foto ${index + 1}`}
                >
                  <Trash2 aria-hidden /> Hapus
                </Button>
              </div>
            </li>
          ))}
        </ol>
      )}

      {toDelete ? (
        <ConfirmDialog
          title="Hapus foto ini?"
          danger
          busy={pending}
          confirmLabel="Hapus"
          onCancel={() => setToDelete(null)}
          onConfirm={() => {
            const target = toDelete;
            setToDelete(null);
            run(() => actions.deletePhoto(target.id));
          }}
        >
          <p className="text-sm">Foto langsung hilang dari website dan tidak bisa dikembalikan.</p>
        </ConfirmDialog>
      ) : null}
    </section>
  );
}
