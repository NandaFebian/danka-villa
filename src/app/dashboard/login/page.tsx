import type { Metadata } from "next";
import { Suspense } from "react";

import { safeNextPath } from "@/lib/auth/access";
import { MESSAGES } from "@/lib/auth/messages";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Masuk Dashboard",
  robots: { index: false, follow: false },
};

export default function LoginPage({ searchParams }: PageProps<"/dashboard/login">) {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm rounded-xl border bg-card p-6 shadow-sm">
        <h1 className="text-2xl font-semibold tracking-tight">Masuk Dashboard</h1>
        <p className="mt-1 mb-6 text-sm text-muted-foreground">
          Khusus owner dan pegawai villa.
        </p>
        <Suspense fallback={<LoginForm next="/dashboard" />}>
          <LoginFormWithParams searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

async function LoginFormWithParams({
  searchParams,
}: Pick<PageProps<"/dashboard/login">, "searchParams">) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : undefined;
  const notice = params.error === "nonaktif" ? MESSAGES.inactive : undefined;
  return <LoginForm next={safeNextPath(next)} notice={notice} />;
}
