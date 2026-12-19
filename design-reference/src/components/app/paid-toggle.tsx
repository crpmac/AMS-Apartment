import { toast } from "sonner";

import { setBillPaid } from "@/data/actions";
import { fmtDate, todayISO } from "@/data/format";
import { useStore } from "@/data/store";
import type { Bill } from "@/data/types";
import { cn } from "@/lib/utils";

export function PaidToggle({ bill }: { bill: Bill }) {
  const { mutate } = useStore();
  const paid = bill.status === "paid";
  return (
    <button
      type="button"
      title={paid ? "Click to mark as unpaid" : "Click to mark as paid"}
      aria-label={`${paid ? "Paid" : "Unpaid"}. Click to mark as ${paid ? "unpaid" : "paid"}.`}
      className={cn(
        "cursor-pointer rounded-full px-4 py-1.5 text-sm font-extrabold transition-colors",
        paid
          ? "bg-success-soft text-success-foreground hover:bg-success-soft/70"
          : "bg-blush text-blush-foreground hover:bg-blush/70",
      )}
      onClick={() => {
        mutate((d) => setBillPaid(d, bill.id, !paid, todayISO()));
        toast.success(paid ? "Marked as unpaid." : `Marked as paid on ${fmtDate(todayISO())}.`);
      }}
    >
      {paid ? "Paid" : "Unpaid"}
    </button>
  );
}
