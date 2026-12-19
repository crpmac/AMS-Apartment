import type { ReactNode } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

export function PageHeader({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-3xl font-extrabold tracking-tight text-foreground">{title}</h1>
        {description ? <p className="mt-1 text-lg text-muted-foreground">{description}</p> : null}
      </div>
      {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
    </div>
  );
}

export function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <section className={cn("min-w-0 rounded-2xl border bg-card p-5 shadow-soft", className)}>
      {children}
    </section>
  );
}

export function PanelTitle({ children }: { children: ReactNode }) {
  return <h2 className="mb-3 text-xl font-bold text-foreground">{children}</h2>;
}

export function EmptyState({
  image,
  title,
  children,
}: {
  image: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed bg-card px-6 py-10 text-center">
      <img src={image} alt="" className="h-28 w-auto" />
      <p className="text-xl font-bold text-foreground">{title}</p>
      {children}
    </div>
  );
}

type Tone = "default" | "good" | "bad" | "warn";
const toneText: Record<Tone, string> = {
  default: "text-foreground",
  good: "text-success-foreground",
  bad: "text-destructive",
  warn: "text-warning-foreground",
};

export function StatCard({
  label,
  value,
  note,
  tone = "default",
  icon,
}: {
  label: string;
  value: string;
  note?: string;
  tone?: Tone;
  icon?: ReactNode;
}) {
  return (
    <div className="rounded-2xl border bg-card p-4 shadow-soft">
      <div className="flex items-center justify-between gap-2 text-base font-semibold text-muted-foreground">
        <span>{label}</span>
        {icon ? <span className="text-primary [&_svg]:size-5">{icon}</span> : null}
      </div>
      <p className={cn("mt-1 text-2xl font-extrabold tabular-nums", toneText[tone])}>{value}</p>
      {note ? <p className="text-sm text-muted-foreground">{note}</p> : null}
    </div>
  );
}

export function Pill({ tone, children }: { tone: "good" | "bad" | "muted" | "info"; children: ReactNode }) {
  const tones = {
    good: "bg-success-soft text-success-foreground",
    bad: "bg-blush text-blush-foreground",
    muted: "bg-muted text-muted-foreground",
    info: "bg-primary-soft text-secondary-foreground",
  };
  return (
    <span className={cn("inline-flex items-center whitespace-nowrap rounded-full px-3 py-1 text-sm font-bold", tones[tone])}>
      {children}
    </span>
  );
}

export function Field({
  label,
  htmlFor,
  error,
  warning,
  hint,
  className,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string | undefined;
  warning?: string | undefined;
  hint?: string | undefined;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("grid gap-1.5", className)}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error ? (
        <p className="text-sm font-semibold text-destructive">{error}</p>
      ) : warning ? (
        <p className="rounded-md bg-warning px-2 py-1 text-sm font-semibold text-warning-foreground">
          {warning}
        </p>
      ) : hint ? (
        <p className="text-sm text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

export function NumField({
  id,
  label,
  value,
  onChange,
  error,
  warning,
  hint,
  className,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string | undefined;
  warning?: string | undefined;
  hint?: string | undefined;
  className?: string;
}) {
  return (
    <Field label={label} htmlFor={id} error={error} warning={warning} hint={hint} {...(className ? { className } : {})}>
      <Input
        id={id}
        type="number"
        inputMode="decimal"
        step="any"
        min="0"
        value={value}
        aria-invalid={error ? true : undefined}
        className={cn(error && "border-destructive", !error && warning && "border-warning-border")}
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  );
}

/** Text typed in a number box -> number, or null while it is empty. */
export function toNum(text: string): number | null {
  if (text.trim() === "") return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
}

export function Choice({
  id,
  value,
  onChange,
  options,
  placeholder,
  label,
  className,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  placeholder?: string;
  label?: string;
  className?: string;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger {...(id ? { id } : {})} {...(label ? { "aria-label": label } : {})} className={className}>
        <SelectValue placeholder={placeholder ?? "Choose"} />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  }
}

export function downloadFile(content: string | Blob, filename: string, type: string) {
  const blob = typeof content === "string" ? new Blob([content], { type }) : content;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
