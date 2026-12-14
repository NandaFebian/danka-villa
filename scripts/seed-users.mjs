// Membuat akun contoh: 1 owner + 2 pegawai (PRD 9.7 M1).
//
// Password tidak disimpan di repo: diambil dari env SEED_USER_PASSWORD.
// Butuh NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY (hanya di server).
// Aman dijalankan berulang: akun yang sudah ada tidak dibuat ulang.
//
// Pakai: npm run seed:users

import { createClient } from "@supabase/supabase-js";

const USERS = [
  { email: "owner@example.com", full_name: "Owner Contoh", role: "owner" },
  { email: "pegawai1@example.com", full_name: "Pegawai Satu", role: "staff" },
  { email: "pegawai2@example.com", full_name: "Pegawai Dua", role: "staff" },
];

function requireEnv(name) {
  const value = process.env[name];
  if (!value) {
    console.error(`Env ${name} belum diisi di .env.local.`);
    process.exit(1);
  }
  return value;
}

const url = requireEnv("NEXT_PUBLIC_SUPABASE_URL");
const serviceKey = requireEnv("SUPABASE_SERVICE_ROLE_KEY");
const password = requireEnv("SEED_USER_PASSWORD");

if (password.length < 8) {
  console.error("SEED_USER_PASSWORD minimal 8 karakter.");
  process.exit(1);
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function findUserIdByEmail(email) {
  for (let page = 1; ; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const match = data.users.find((u) => u.email?.toLowerCase() === email);
    if (match) return match.id;
    if (data.users.length < 200) return null;
  }
}

async function ensureUser({ email, full_name }) {
  const existingId = await findUserIdByEmail(email);
  if (existingId) {
    console.log(`- ${email}: sudah ada, dilewati`);
    return existingId;
  }
  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name },
  });
  if (error) throw error;
  console.log(`- ${email}: dibuat`);
  return data.user.id;
}

async function main() {
  for (const user of USERS) {
    const id = await ensureUser(user);
    const { error } = await supabase
      .from("profiles")
      .upsert(
        { id, full_name: user.full_name, role: user.role, is_active: true },
        { onConflict: "id" },
      );
    if (error) throw error;
  }
  console.log("Selesai: 1 owner, 2 pegawai.");
}

main().catch((err) => {
  console.error("Gagal membuat akun contoh:", err.message ?? err);
  process.exit(1);
});
