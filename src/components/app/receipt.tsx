import { computeBill } from "@/data/billing";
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
    <section className="avoid-break border-b border-dashed border-black py-1.5">
      <div className="flex items-baseline justify-between gap-2 font-bold">
        <h3>{title}</h3>
        <span className="tabular-nums">{peso(charge)}</span>
      </div>
      <div className="mt-0.5 flex justify-between gap-2 text-[10px] tabular-nums">
        <span>Reading {num(prev)} → {num(curr)}</span>
        <span>{num(used)} {unit}</span>
      </div>
      <div className="flex justify-between gap-2 text-[10px] tabular-nums">
        <span>{num(used)} {unit} × {peso(rate)}</span>
        <span>{peso(raw)}</span>
      </div>
      {rounded && raw !== charge ? (
        <div className="flex justify-between gap-2 text-[10px]">
          <span>Rounded to nearest peso</span>
          <b>{peso(charge)}</b>
        </div>
      ) : null}
      {note ? <p className="mt-1 text-[10px]">{note}</p> : null}
    </section>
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
    <article
      className={cn(
        "receipt-sheet mx-auto box-border w-full max-w-[80mm] bg-white p-3 font-mono text-[11px] leading-snug text-black",
        className,
      )}
      aria-label="Bill receipt"
    >
      <header className="border-b border-dashed border-black pb-2 text-center">
        <p className="break-words text-base font-bold uppercase leading-tight">{businessName}</p>
        <p className="mt-1 text-[10px] font-bold tracking-widest">BILL / PAYMENT RECEIPT</p>
        <p className="mt-1 text-xs font-bold">{paid ? "PAID" : "UNPAID"}</p>
      </header>

      <dl className="my-2 space-y-1 border-b border-dashed border-black pb-2">
        <div className="grid grid-cols-[54px_1fr] gap-1">
          <dt className="font-bold">Tenant</dt>
          <dd className="break-words">{bill.tenantName || "—"}</dd>
        </div>
        <div className="grid grid-cols-[54px_1fr] gap-1">
          <dt className="font-bold">Unit</dt>
          <dd className="break-words">{bill.unitName || "—"}</dd>
        </div>
        <div className="grid grid-cols-[54px_1fr] gap-1">
          <dt className="font-bold">Period</dt>
          <dd className="break-words">
            {bill.periodFrom && bill.periodTo ? fmtPeriod(bill.periodFrom, bill.periodTo) : "—"}
          </dd>
        </div>
        <div className="grid grid-cols-[54px_1fr] gap-1">
          <dt className="font-bold">Issued</dt>
          <dd>{fmtDate(bill.issuedDate)}</dd>
        </div>
        {paid && bill.paidDate ? (
          <div className="grid grid-cols-[54px_1fr] gap-1">
            <dt className="font-bold">Paid</dt>
            <dd>{fmtDate(bill.paidDate)}</dd>
          </div>
        ) : null}
      </dl>

      <div>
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

      <table className="avoid-break mt-1 w-full table-fixed text-[11px] tabular-nums">
        <tbody>
          <tr>
            <td className="break-words py-0.5">Rent</td>
            <td className="w-24 py-0.5 text-right">{peso(bill.rent)}</td>
          </tr>
          <tr>
            <td className="break-words py-0.5">Electricity</td>
            <td className="py-0.5 text-right">{peso(c.elecCharge)}</td>
          </tr>
          <tr>
            <td className="break-words py-0.5">Water</td>
            <td className="py-0.5 text-right">{peso(c.waterCharge)}</td>
          </tr>
          {bill.extras.map((e) => (
            <tr key={e.id}>
              <td className="break-words py-0.5">{e.description || "Extra charge"}</td>
              <td className="py-0.5 text-right">{peso(e.amount)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t border-dashed border-black">
            <td className="pt-2 font-bold">TOTAL DUE</td>
            <td className="pt-2 text-right text-base font-black" data-testid="receipt-total">
              {peso(c.total)}
            </td>
          </tr>
        </tfoot>
      </table>
    </article>
  );
}
