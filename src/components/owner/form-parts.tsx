"use client";

import { useId, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { FormState } from "@/lib/owner/forms";
import { cn } from "@/lib/utils";

// Potongan form menu owner: label + petunjuk + pesan error di bawah kolom.

type FieldProps = {
  name: string;
  label: string;
  state: FormState;
  defaults?: Record<string, string>;
  hint?: ReactNode;
  className?: string;
};

function valueOf(name: string, state: FormState, defaults?: Record<string, string>) {
  return state.values?.[name] ?? defaults?.[name] ?? "";
}

function FieldShell({
  id,
  label,
  hint,
  error,
  className,
  children,
}: {
  id: string;
  label: string;
  hint?: ReactNode;
  error?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint ? (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function TextField({
  name,
  label,
  state,
  defaults,
  hint,
  className,
  ...input
}: FieldProps & Omit<React.ComponentProps<"input">, "name" | "defaultValue">) {
  const id = useId();
  const error = state.errors?.[name];
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} className={className}>
      <Input
        id={id}
        name={name}
        defaultValue={valueOf(name, state, defaults)}
        aria-invalid={error ? true : undefined}
        aria-describedby={[hint ? `${id}-hint` : "", error ? `${id}-error` : ""].join(" ").trim() || undefined}
        className="h-11 text-base"
        {...input}
      />
    </FieldShell>
  );
}

export function TextAreaField({
  name,
  label,
  state,
  defaults,
  hint,
  className,
  ...area
}: FieldProps & Omit<React.ComponentProps<"textarea">, "name" | "defaultValue">) {
  const id = useId();
  const error = state.errors?.[name];
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} className={className}>
      <Textarea
        id={id}
        name={name}
        defaultValue={valueOf(name, state, defaults)}
        aria-invalid={error ? true : undefined}
        aria-describedby={[hint ? `${id}-hint` : "", error ? `${id}-error` : ""].join(" ").trim() || undefined}
        className="min-h-24 text-base"
        {...area}
      />
    </FieldShell>
  );
}

export function FormMessage({ state }: { state: FormState }) {
  if (!state.message) return null;
  return (
    <p
      role={state.ok ? "status" : "alert"}
      className={cn(
        "rounded-md px-3 py-2 text-sm",
        state.ok
          ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
          : "bg-destructive/10 text-destructive",
      )}
    >
      {state.message}
    </p>
  );
}

export function SubmitButton({
  children,
  pendingLabel = "Menyimpan…",
  variant,
  className,
}: {
  children: ReactNode;
  pendingLabel?: string;
  variant?: React.ComponentProps<typeof Button>["variant"];
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} variant={variant} className={cn("h-11 text-base", className)}>
      {pending ? pendingLabel : children}
    </Button>
  );
}
