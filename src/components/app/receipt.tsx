import logo from "@/assets/cinna-crown.png";
import { computeBill, HOW_EN, HOW_TL } from "@/data/billing";
import { fmtDate, fmtPeriod, num, peso } from "@/data/format";
import type { Bill } from "@/data/types";
import { cn } from "@/lib/utils";

export type ReceiptBill = Pick<
  Bill,
  | "tenantName"
  | "unitName"
  | "periodFrom"
  | "periodTo"
  | "elecPrev"
  | "elecCurr"
  | "elecRate"
  | "waterPrev"
  | "waterCurr"
  | "waterRate"
  | "rent"
  | "extras"
  | "roundUtilities"
  | "status"
  | "paidDate"
  | "issuedDate"
>;

/** Usage of the bill before this one, to compare against. */
export interface LastUsage {
  elec: number;
  water: number;
}

function compareNote(used: number, last: number, unit: string) {
  const diff = Math.round((used - last) * 100) / 100;
  if (diff === 0) return `Same as the last bill (${num(last)} ${unit}).`;
  return `This bill is ${num(Math.abs(diff))} ${unit} ${diff > 0 ? "more" : "less"} than the last bill (${num(last)} ${unit}).`;
}

function Meter({
  title,
  prev,
  curr,
  rate,
  unit,
  raw,
  charge,
  rounded,
  note,
}: {
  title: string;
  prev: number;
  curr: number;
  rate: number;
  unit: string;
  raw: number;
  charge: number;
  rounded: boolean;
  note: string | null;
}) {
  const used = Math.round((curr - prev) * 100) / 100;
  return (
    <div className="avoid-break rounded-xl border border-border bg-muted/50 p-3">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-base font-extrabold">{title}</h3>
        <span className="text-lg font-extrabold tabular-nums">{peso(charge)}</span>
      </div>
      <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 text-sm tabular-nums">
        <dt className="text-muted-foreground">Used</dt>
        <dd>
          {num(curr)} − {num(prev)} = <b>{num(used)} {unit}</b>
        </dd>
        <dt className="text-muted-foreground">Charge</dt>
        <dd>
          {num(used)} {unit} × {peso(rate)} = <b>{peso(raw)}</b>
        </dd>
        {rounded && raw !== charge ? (
          <>
            <dt className="text-muted-foreground">Rounded</dt>
            <dd>
              <b>{peso(charge)}</b> (nearest peso)
            </dd>
          </>
        ) : null}
      </dl>
      {note ? <p className="mt-1 text-sm italic text-muted-foreground">{note}</p> : null}
    </div>
  );
}

export function Receipt({
  bill,
  businessName,
  last,
  className,
}: {
  bill: ReceiptBill;
  businessName: string;
  last?: LastUsage | null;
  className?: string;
}) {
  const c = computeBill(bill);
  const paid = bill.status === "paid";
  return (
    <article className={cn("relative bg-card text-foreground", className)} aria-label="Bill receipt">
      <header className="flex items-center gap-3 border-b-2 border-primary pb-3">
        <img src={logo} alt="" className="h-12 w-auto shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-xl font-extrabold leading-tight text-primary">{businessName}</p>
          <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
            Billing statement
          </p>
        </div>
        <div
          className={cn(
            "shrink-0 -rotate-6 rounded-lg border-[3px] px-2.5 py-0.5 text-lg font-black tracking-wider",
            paid ? "border-success text-success" : "border-destructive text-destructive",
          )}
        >
          {paid ? "PAID" : "UNPAID"}
        </div>
      </header>

      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-base">
        <div>
          <dt className="text-sm text-muted-foreground">Tenant</dt>
          <dd className="font-bold">{bill.tenantName || "—"}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Unit</dt>
          <dd className="font-bold">{bill.unitName || "—"}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Period</dt>
          <dd className="font-bold">
            {bill.periodFrom && bill.periodTo ? fmtPeriod(bill.periodFrom, bill.periodTo) : "—"}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Date issued</dt>
          <dd className="font-bold">
            {fmtDate(bill.issuedDate)}
            {paid && bill.paidDate ? ` · Paid ${fmtDate(bill.paidDate)}` : ""}
          </dd>
        </div>
      </dl>

      <div className="mt-3 grid gap-2">
        <Meter
          title="Electricity"
          prev={bill.elecPrev}
          curr={bill.elecCurr}
          rate={bill.elecRate}
          unit="kWh"
          raw={c.elecRaw}
          charge={c.elecCharge}
          rounded={bill.roundUtilities}
          note={last ? compareNote(c.elecUsed, last.elec, "kWh") : null}
        />
        <Meter
          title="Water"
          prev={bill.waterPrev}
          curr={bill.waterCurr}
          rate={bill.waterRate}
          unit="m³"
          raw={c.waterRaw}
          charge={c.waterCharge}
          rounded={bill.roundUtilities}
          note={last ? compareNote(c.waterUsed, last.water, "m³") : null}
        />
      </div>

      <table className="avoid-break mt-3 w-full text-base tabular-nums">
        <tbody>
          <tr>
            <td className="py-0.5">Rent</td>
            <td className="py-0.5 text-right">{peso(bill.rent)}</td>
          </tr>
          <tr>
            <td className="py-0.5">Electricity</td>
            <td className="py-0.5 text-right">{peso(c.elecCharge)}</td>
          </tr>
          <tr>
            <td className="py-0.5">Water</td>
            <td className="py-0.5 text-right">{peso(c.waterCharge)}</td>
          </tr>
          {bill.extras.map((e) => (
            <tr key={e.id}>
              <td className="py-0.5">{e.description || "Extra charge"}</td>
              <td className="py-0.5 text-right">{peso(e.amount)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t-2 border-primary">
            <td className="pt-2 text-lg font-extrabold">TOTAL DUE</td>
            <td className="pt-2 text-right text-2xl font-black text-primary" data-testid="receipt-total">
              {peso(c.total)}
            </td>
          </tr>
        </tfoot>
      </table>

      <footer className="mt-3 border-t border-dashed pt-2 text-xs leading-snug text-muted-foreground">
        <p>{HOW_EN}</p>
        <p>{HOW_TL}</p>
      </footer>
    </article>
  );
}
