import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CircleAlert, Copy, Eraser, FileDown, Plus, Printer, Save, Trash2, TriangleAlert } from "lucide-react";
import { toast } from "sonner";

import waving from "@/assets/cinna-wave.png";
import { useConfirm } from "@/components/app/confirm";
import { Choice, copyText, EmptyState, Field, NumField, PageHeader, Panel, PanelTitle, toNum } from "@/components/app/kit";
import { lastUsageFor } from "@/components/app/last-usage";
import { useOutput } from "@/components/app/output";
import { Receipt } from "@/components/app/receipt";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveBill } from "@/data/actions";
import { billText, computeBill, draftToInput, lastBillFor, validateBill } from "@/data/billing";
import type { BillDraft } from "@/data/billing";
import { addMonthsISO, firstOfMonthISO, newId, todayISO } from "@/data/format";
import { useStore } from "@/data/store";
import type { AppData, Bill } from "@/data/types";
import { pageHead } from "@/lib/head";

interface Search {
  edit?: string;
  tenant?: string;
}

export const Route = createFileRoute("/new-bill")({
  validateSearch: (search: Record<string, unknown>): Search => {
    const out: Search = {};
    const edit = search["edit"];
    const tenant = search["tenant"];
    if (typeof edit === "string" && edit) out.edit = edit;
    if (typeof tenant === "string" && tenant) out.tenant = tenant;
    return out;
  },
  head: () => pageHead("New Bill", "Make a rent, electricity and water bill with a live receipt preview."),
  component: NewBillPage,
});

interface ExtraRow {
  id: string;
  description: string;
  amount: string;
}

interface FormState {
  tenantId: string;
  from: string;
  to: string;
  elecPrev: string;
  elecCurr: string;
  elecRate: string;
  waterPrev: string;
  waterCurr: string;
  waterRate: string;
  rent: string;
  extras: ExtraRow[];
  round: boolean;
}

const blank = (): FormState => ({
  tenantId: "",
  from: firstOfMonthISO(-1),
  to: firstOfMonthISO(0),
  elecPrev: "",
  elecCurr: "",
  elecRate: "",
  waterPrev: "",
  waterCurr: "",
  waterRate: "",
  rent: "",
  extras: [],
  round: true,
});

/** Rent, rates, previous readings and period for a tenant's next bill. */
function forTenant(data: AppData, tenantId: string, base: FormState): FormState {
  const tenant = data.tenants.find((t) => t.id === tenantId);
  if (!tenant) return base;
  const last = lastBillFor(data.bills, tenantId);
  return {
    ...base,
    tenantId,
    rent: String(tenant.monthlyRent),
    elecRate: String(tenant.electricRate),
    waterRate: String(tenant.waterRate),
    elecPrev: last ? String(last.elecCurr) : "",
    waterPrev: last ? String(last.waterCurr) : "",
    elecCurr: "",
    waterCurr: "",
    from: last ? last.periodTo : base.from,
    to: last ? addMonthsISO(last.periodTo, 1) : base.to,
  };
}

function fromBill(bill: Bill): FormState {
  return {
    tenantId: bill.tenantId,
    from: bill.periodFrom,
    to: bill.periodTo,
    elecPrev: String(bill.elecPrev),
    elecCurr: String(bill.elecCurr),
    elecRate: String(bill.elecRate),
    waterPrev: String(bill.waterPrev),
    waterCurr: String(bill.waterCurr),
    waterRate: String(bill.waterRate),
    rent: String(bill.rent),
    extras: bill.extras.map((e) => ({ id: e.id, description: e.description, amount: String(e.amount) })),
    round: bill.roundUtilities,
  };
}

function NewBillPage() {
  const { edit, tenant } = Route.useSearch();
  const [round, setRound] = useState(0);
  return (
    <BillForm
      key={`${edit ?? "new"}-${round}`}
      editId={edit ?? null}
      tenantParam={tenant ?? null}
      onClear={() => setRound((n) => n + 1)}
    />
  );
}

function BillForm({
  editId,
  tenantParam,
  onClear,
}: {
  editId: string | null;
  tenantParam: string | null;
  onClear: () => void;
}) {
  const { data, mutate } = useStore();
  const confirm = useConfirm();
  const output = useOutput();
  const navigate = Route.useNavigate();
  const editing = editId ? (data.bills.find((b) => b.id === editId) ?? null) : null;

  const [form, setForm] = useState<FormState>(() =>
    editing ? fromBill(editing) : tenantParam ? forTenant(data, tenantParam, blank()) : blank(),
  );
  const [tried, setTried] = useState(false);
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const tenantChoices = data.tenants.filter(
    (t) => (t.status === "active" && t.unitId) || t.id === form.tenantId,
  );
  const unitName = (unitId: string | null) => data.units.find((u) => u.id === unitId)?.name ?? "No unit";
  const tenant = data.tenants.find((t) => t.id === form.tenantId) ?? null;

  const draft = useMemo<BillDraft>(
    () => ({
      tenantId: form.tenantId,
      periodFrom: form.from,
      periodTo: form.to,
      elecPrev: toNum(form.elecPrev),
      elecCurr: toNum(form.elecCurr),
      elecRate: toNum(form.elecRate),
      waterPrev: toNum(form.waterPrev),
      waterCurr: toNum(form.waterCurr),
      waterRate: toNum(form.waterRate),
      rent: toNum(form.rent),
      extras: form.extras.map((e) => ({ id: e.id, description: e.description, amount: toNum(e.amount) })),
      roundUtilities: form.round,
    }),
    [form],
  );
  const { errors, warnings } = useMemo(
    () => validateBill(draft, data.bills, editing?.id),
    [draft, data.bills, editing?.id],
  );
  const shownErrors = errors.filter((e) => tried || !e.missing);
  const err = (field: string) => shownErrors.find((e) => e.field === field)?.message;
  const warn = (field: string) => warnings.find((w) => w.field === field)?.message;

  /** The bill as it would be saved right now. */
  const buildBill = (): Bill => {
    const input = draftToInput(draft);
    const c = computeBill(input);
    const sameTenant = editing?.tenantId === form.tenantId;
    return {
      id: editing?.id ?? newId(),
      tenantId: form.tenantId,
      unitId: sameTenant ? (editing?.unitId ?? null) : (tenant?.unitId ?? null),
      tenantName: sameTenant ? (editing?.tenantName ?? "") : (tenant?.name ?? ""),
      unitName: sameTenant ? (editing?.unitName ?? "") : tenant ? unitName(tenant.unitId) : "",
      periodFrom: form.from,
      periodTo: form.to,
      elecPrev: input.elecPrev,
      elecCurr: input.elecCurr,
      elecRate: input.elecRate,
      waterPrev: input.waterPrev,
      waterCurr: input.waterCurr,
      waterRate: input.waterRate,
      rent: input.rent,
      extras: draft.extras
        .filter((e) => e.description.trim() || e.amount !== null)
        .map((e) => ({ id: e.id, description: e.description.trim(), amount: e.amount ?? 0 })),
      roundUtilities: form.round,
      elecCharge: c.elecCharge,
      waterCharge: c.waterCharge,
      total: c.total,
      status: editing?.status ?? "unpaid",
      paidDate: editing?.paidDate ?? null,
      issuedDate: editing?.issuedDate ?? todayISO(),
      createdAt: editing?.createdAt ?? todayISO(),
    };
  };

  const ready = () => {
    setTried(true);
    if (errors.length > 0) {
      toast.error("Please fix the items in red first.");
      return false;
    }
    return true;
  };

  const save = async () => {
    if (!ready()) return;
    if (warnings.length > 0) {
      const ok = await confirm({
        title: "Save anyway?",
        message: (
          <ul className="list-disc space-y-1 pl-5">
            {warnings.map((w) => (
              <li key={w.field + w.message}>{w.message}</li>
            ))}
          </ul>
        ),
        confirmLabel: "Save anyway",
        cancelLabel: "Go back and check",
      });
      if (!ok) return;
    }
    const bill = buildBill();
    mutate((d) => saveBill(d, bill));
    toast.success(editing ? "Bill saved." : `Bill saved for ${bill.tenantName}.`);
    if (!editing) void navigate({ to: "/new-bill", search: { edit: bill.id } });
  };

  const clear = async () => {
    if (editId) await navigate({ to: "/new-bill", search: {} });
    onClear();
  };

  if (data.tenants.length === 0) {
    return (
      <>
        <PageHeader title="New Bill" />
        <EmptyState image={waving} title="No tenants yet. Add a tenant before making a bill.">
          <Button asChild size="lg">
            <Link to="/tenants">Go to Tenants</Link>
          </Button>
        </EmptyState>
      </>
    );
  }

  const preview = buildBill();

  return (
    <>
      <PageHeader
        title={editing ? "Edit Bill" : "New Bill"}
        description={
          editing
            ? `Saved bill for ${editing.tenantName}. Change anything, then press Save bill.`
            : "Pick a tenant, type the meter readings, and the receipt fills itself in."
        }
      />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(380px,460px)]">
        <div className="grid gap-5">
          <Panel>
            <PanelTitle>1. Tenant and period</PanelTitle>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Tenant" htmlFor="bill-tenant" error={err("tenantId")} className="sm:col-span-2">
                <Choice
                  id="bill-tenant"
                  value={form.tenantId}
                  placeholder="Choose a tenant"
                  onChange={(id) => setForm((f) => forTenant(data, id, f))}
                  options={tenantChoices.map((t) => ({
                    value: t.id,
                    label: `${t.name} — ${unitName(t.unitId)}`,
                  }))}
                />
              </Field>
              <Field label="Period from" htmlFor="bill-from" error={err("periodFrom")} warning={warn("periodFrom")}>
                <Input id="bill-from" type="date" value={form.from} onChange={(e) => set("from", e.target.value)} />
              </Field>
              <Field label="Period to" htmlFor="bill-to" error={err("periodTo")}>
                <Input id="bill-to" type="date" value={form.to} onChange={(e) => set("to", e.target.value)} />
              </Field>
            </div>
          </Panel>

          <Panel>
            <PanelTitle>2. Electricity</PanelTitle>
            <div className="grid gap-4 sm:grid-cols-3">
              <NumField id="elec-prev" label="Previous reading" value={form.elecPrev} onChange={(v) => set("elecPrev", v)} error={err("elecPrev")} warning={warn("elecPrev")} />
              <NumField id="elec-curr" label="Current reading" value={form.elecCurr} onChange={(v) => set("elecCurr", v)} error={err("elecCurr")} warning={warn("elecCurr")} />
              <NumField id="elec-rate" label="Rate (₱ per kWh)" value={form.elecRate} onChange={(v) => set("elecRate", v)} error={err("elecRate")} />
            </div>
          </Panel>

          <Panel>
            <PanelTitle>3. Water</PanelTitle>
            <div className="grid gap-4 sm:grid-cols-3">
              <NumField id="water-prev" label="Previous reading" value={form.waterPrev} onChange={(v) => set("waterPrev", v)} error={err("waterPrev")} warning={warn("waterPrev")} />
              <NumField id="water-curr" label="Current reading" value={form.waterCurr} onChange={(v) => set("waterCurr", v)} error={err("waterCurr")} warning={warn("waterCurr")} />
              <NumField id="water-rate" label="Rate (₱ per m³)" value={form.waterRate} onChange={(v) => set("waterRate", v)} error={err("waterRate")} />
            </div>
            <div className="mt-4 flex items-center gap-3">
              <Checkbox
                id="bill-round"
                className="size-6"
                checked={form.round}
                onCheckedChange={(v) => set("round", v === true)}
              />
              <Label htmlFor="bill-round" className="cursor-pointer leading-snug">
                Round electricity and water to the nearest peso
              </Label>
            </div>
          </Panel>

          <Panel>
            <PanelTitle>4. Rent and extra charges</PanelTitle>
            <NumField id="bill-rent" label="Rent (₱)" value={form.rent} onChange={(v) => set("rent", v)} error={err("rent")} className="max-w-xs" />
            <div className="mt-4 grid gap-3">
              {form.extras.map((row, i) => (
                <div key={row.id} className="grid gap-1">
                  <div className="grid grid-cols-[minmax(0,1fr)_9rem_auto] items-end gap-2">
                    <Field label={i === 0 ? "Extra charge" : ""} htmlFor={`extra-desc-${row.id}`}>
                      <Input
                        id={`extra-desc-${row.id}`}
                        aria-label={`Extra charge ${i + 1} description`}
                        placeholder="e.g. Internet, Garbage"
                        value={row.description}
                        onChange={(e) =>
                          set("extras", form.extras.map((x) => (x.id === row.id ? { ...x, description: e.target.value } : x)))
                        }
                      />
                    </Field>
                    <Field label={i === 0 ? "Amount (₱)" : ""} htmlFor={`extra-amt-${row.id}`}>
                      <Input
                        id={`extra-amt-${row.id}`}
                        aria-label={`Extra charge ${i + 1} amount`}
                        type="number"
                        inputMode="decimal"
                        step="any"
                        value={row.amount}
                        onChange={(e) =>
                          set("extras", form.extras.map((x) => (x.id === row.id ? { ...x, amount: e.target.value } : x)))
                        }
                      />
                    </Field>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label={`Remove extra charge ${i + 1}`}
                      onClick={() => set("extras", form.extras.filter((x) => x.id !== row.id))}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                  {warn(`extra-${row.id}`) ? (
                    <p className="rounded-md bg-warning px-2 py-1 text-sm font-semibold text-warning-foreground">
                      {warn(`extra-${row.id}`)}
                    </p>
                  ) : null}
                </div>
              ))}
              <div>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => set("extras", [...form.extras, { id: newId(), description: "", amount: "" }])}
                >
                  <Plus /> Add extra charge
                </Button>
              </div>
            </div>
          </Panel>

          {shownErrors.length > 0 ? (
            <div role="alert" className="rounded-2xl border border-destructive bg-destructive-soft p-4 text-destructive">
              <p className="flex items-center gap-2 text-lg font-bold">
                <CircleAlert className="size-5" /> Please fix before saving
              </p>
              <ul className="mt-1 list-disc pl-6 text-base">
                {shownErrors.map((e) => (
                  <li key={e.field + e.message}>{e.message}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {warnings.length > 0 ? (
            <div className="rounded-2xl border border-warning-border bg-warning p-4 text-warning-foreground">
              <p className="flex items-center gap-2 text-lg font-bold">
                <TriangleAlert className="size-5" /> Please double-check
              </p>
              <ul className="mt-1 list-disc pl-6 text-base">
                {warnings.map((w) => (
                  <li key={w.field + w.message}>{w.message}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <Button size="lg" onClick={() => void save()}>
              <Save /> Save bill
            </Button>
            <Button size="lg" variant="outline" onClick={() => ready() && void output.pdfBill(buildBill())}>
              <FileDown /> Save as PDF
            </Button>
            <Button size="lg" variant="outline" onClick={() => ready() && void output.printBill(buildBill())}>
              <Printer /> Print
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={async () => {
                if (!ready()) return;
                const ok = await copyText(billText(buildBill(), data.settings.businessName));
                if (ok) toast.success("Bill text copied. Paste it into Messenger or SMS.");
                else toast.error("Could not copy the bill text.");
              }}
            >
              <Copy /> Copy bill text
            </Button>
            <Button size="lg" variant="ghost" onClick={() => void clear()}>
              <Eraser /> Clear / new bill
            </Button>
          </div>
        </div>

        <aside className="lg:sticky lg:top-20">
          <p className="mb-2 text-base font-bold text-muted-foreground">Receipt preview</p>
          <div className="rounded-2xl border bg-card p-5 shadow-soft">
            <Receipt
              bill={preview}
              businessName={data.settings.businessName}
              last={form.tenantId ? lastUsageFor(data.bills, form.tenantId, editing?.id) : null}
            />
          </div>
        </aside>
      </div>
    </>
  );
}
