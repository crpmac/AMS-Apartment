import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CircleCheck, Download, ShieldCheck, Sparkles, Trash2, TriangleAlert, Upload } from "lucide-react";
import { toast } from "sonner";

import { useConfirm } from "@/components/app/confirm";
import { downloadFile, Field, NumField, PageHeader, Panel, PanelTitle, toNum } from "@/components/app/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { checkData, clearAll, parseBackup, restoreBackup, toBackup, updateSettings } from "@/data/actions";
import { fmtDate, todayISO } from "@/data/format";
import { sampleData } from "@/data/sample";
import { useStore } from "@/data/store";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/settings")({
  head: () => pageHead("Settings", "Password, default rates, business name and backups."),
  component: SettingsPage,
});

function SettingsPage() {
  const { data, mutate } = useStore();
  const confirm = useConfirm();
  const s = data.settings;

  const [business, setBusiness] = useState(s.businessName);
  const [elec, setElec] = useState(String(s.defaultElectricRate));
  const [water, setWater] = useState(String(s.defaultWaterRate));
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [problems, setProblems] = useState<string[] | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const saveGeneral = (e: FormEvent) => {
    e.preventDefault();
    const elecValue = toNum(elec);
    const waterValue = toNum(water);
    if (!business.trim() || elecValue === null || elecValue <= 0 || waterValue === null || waterValue <= 0) {
      toast.error("Please fill in the business name and both rates.");
      return;
    }
    mutate((d) =>
      updateSettings(d, { businessName: business.trim(), defaultElectricRate: elecValue, defaultWaterRate: waterValue }),
    );
    toast.success("Settings saved.");
  };

  const changePassword = (e: FormEvent) => {
    e.preventDefault();
    if (current !== s.password) return setPasswordError("The current password is not right.");
    if (next.length < 4) return setPasswordError("The new password needs at least 4 characters.");
    if (next !== again) return setPasswordError("The two new passwords are not the same.");
    mutate((d) => updateSettings(d, { password: next }));
    setCurrent("");
    setNext("");
    setAgain("");
    setPasswordError(null);
    toast.success("Password changed.");
  };

  const backup = () => {
    const now = new Date().toISOString();
    downloadFile(JSON.stringify(toBackup(data, now), null, 2), `ams-apartment-backup-${todayISO()}.json`, "application/json");
    mutate((d) => updateSettings(d, { lastBackupAt: now }));
    toast.success("Backup file saved to your Downloads folder. Keep a copy on a USB drive too.");
  };

  const restore = async (file: File) => {
    const parsed = parseBackup(await file.text());
    if (!parsed) {
      toast.error("That file is not an AMS Apartment backup.");
      return;
    }
    const ok = await confirm({
      title: "Restore from this backup?",
      message: `This replaces everything in the app now with the backup from ${fmtDate(parsed.exportedAt.slice(0, 10))} (${parsed.units.length} units, ${parsed.tenants.length} tenants, ${parsed.bills.length} bills, ${parsed.expenses.length} expenses). Your password stays the same.`,
      confirmLabel: "Replace my data",
      danger: true,
    });
    if (!ok) return;
    mutate((d) => restoreBackup(d, parsed));
    setProblems(null);
    toast.success("Backup restored.");
  };

  const clear = async () => {
    const ok = await confirm({
      title: "Delete all data?",
      message: "Every unit, tenant, bill and expense will be removed. Your password and settings stay. Save a backup file first if you might need them.",
      confirmLabel: "Delete all data",
      danger: true,
    });
    if (!ok) return;
    mutate(clearAll);
    setProblems(null);
    toast.success("All data cleared.");
  };

  const loadSample = async () => {
    const ok = await confirm({
      title: "Load sample data?",
      message: "This replaces everything in the app now with example units, tenants, bills and expenses.",
      confirmLabel: "Load sample data",
      danger: true,
    });
    if (!ok) return;
    mutate((d) => sampleData(d.settings));
    toast.success("Sample data loaded.");
  };

  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Panel>
          <PanelTitle>Business and default rates</PanelTitle>
          <form onSubmit={saveGeneral} className="grid gap-4">
            <Field label="Business name shown on receipts" htmlFor="set-business">
              <Input id="set-business" value={business} onChange={(e) => setBusiness(e.target.value)} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <NumField id="set-elec" label="Default electric rate (₱ per kWh)" value={elec} onChange={setElec} />
              <NumField id="set-water" label="Default water rate (₱ per m³)" value={water} onChange={setWater} />
            </div>
            <p className="text-sm text-muted-foreground">These rates are filled in for you when you add a new tenant.</p>
            <div>
              <Button type="submit">Save settings</Button>
            </div>
          </form>
        </Panel>

        <Panel>
          <PanelTitle>Change password</PanelTitle>
          <form onSubmit={changePassword} className="grid gap-4">
            <Field label="Current password" htmlFor="pw-current">
              <Input id="pw-current" type="password" autoComplete="off" value={current} onChange={(e) => setCurrent(e.target.value)} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="New password" htmlFor="pw-new">
                <Input id="pw-new" type="password" autoComplete="off" value={next} onChange={(e) => setNext(e.target.value)} />
              </Field>
              <Field label="Confirm new password" htmlFor="pw-again">
                <Input id="pw-again" type="password" autoComplete="off" value={again} onChange={(e) => setAgain(e.target.value)} />
              </Field>
            </div>
            {passwordError ? (
              <p role="alert" className="text-base font-semibold text-destructive">{passwordError}</p>
            ) : null}
            <div>
              <Button type="submit">Change password</Button>
            </div>
          </form>
        </Panel>

        <Panel className="lg:col-span-2">
          <PanelTitle>Data and backup</PanelTitle>
          <p className="text-base">
            <span className="text-muted-foreground">Last backup: </span>
            <b data-testid="last-backup">{s.lastBackupAt ? fmtDate(s.lastBackupAt.slice(0, 10)) : "Never"}</b>
          </p>
          <p className="mb-3 text-sm text-muted-foreground">
            Backups are not made automatically. Save a backup file every week or two and keep a copy somewhere safe.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={backup}>
              <Download /> Save backup file
            </Button>
            <Button variant="outline" onClick={() => fileInput.current?.click()}>
              <Upload /> Restore from backup
            </Button>
            <input
              ref={fileInput}
              type="file"
              accept="application/json,.json"
              className="hidden"
              aria-label="Backup file to restore"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void restore(file);
              }}
            />
            <Button variant="outline" onClick={() => setProblems(checkData(data))}>
              <ShieldCheck /> Check data
            </Button>
          </div>

          {problems === null ? null : problems.length === 0 ? (
            <p className="mt-4 flex items-center gap-2 rounded-xl bg-success-soft px-4 py-3 text-base font-bold text-success-foreground">
              <CircleCheck className="size-5" /> Everything looks good. No problems found.
            </p>
          ) : (
            <div className="mt-4 rounded-xl border border-warning-border bg-warning px-4 py-3 text-warning-foreground">
              <p className="flex items-center gap-2 text-base font-bold">
                <TriangleAlert className="size-5" /> {problems.length} {problems.length === 1 ? "problem" : "problems"} found
              </p>
              <ul className="mt-1 list-disc pl-6 text-base">
                {problems.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </div>
          )}
        </Panel>

        <Panel className="lg:col-span-2">
          <PanelTitle>Start over</PanelTitle>
          <p className="mb-3 text-base text-muted-foreground">
            {s.isSample
              ? "The app is showing sample data right now. Clear it when you are ready to add your own."
              : "Remove all records, or bring back the sample data to practise."}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="destructive" onClick={() => void clear()}>
              <Trash2 /> {s.isSample ? "Clear sample data" : "Delete all data"}
            </Button>
            <Button variant="outline" onClick={() => void loadSample()}>
              <Sparkles /> Load sample data
            </Button>
          </div>
        </Panel>
      </div>
    </>
  );
}
