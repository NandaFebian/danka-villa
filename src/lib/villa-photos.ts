/**
 * Bucket Supabase Storage untuk foto villa (`villa_photos.storage_path` relatif
 * terhadap bucket ini). Bucket & policy-nya dibuat di migrasi M5
 * (`20261214000500_owner_menu.sql`); owner mengunggah lewat /dashboard/villa.
 */
export const VILLA_PHOTO_BUCKET = "villa-photos";
