import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createPortal, flushSync } from "react-dom";
import { toast } from "sonner";

import { lastUsageFor } from "@/components/app/last-usage";
import { Receipt } from "@/components/app/receipt";
import { useStore } from "@/data/store";
import type { Bill } from "@/data/types";

interface Output {
  /** Print any sheet as a clean A4 page. */
  print: (sheet: ReactNode) => Promise<void>;
  printBill: (bill: Bill) => Promise<void>;
  pdfBill: (bill: Bill) => Promise<void>;
}

const OutputContext = createContext<Output | null>(null);

async function imagesReady(el: HTMLElement) {
  await Promise.all(
    Array.from(el.querySelectorAll("img")).map((img) => img.decode().catch(() => undefined)),
  );
}

export function billFileName(bill: Bill) {
  const safe = (s: string) => s.replace(/[^\w-]+/g, "-").replace(/^-|-$/g, "");
  return `Bill-${safe(bill.tenantName)}-${bill.periodFrom}-to-${bill.periodTo}.pdf`;
}

export function OutputProvider({ children }: { children: ReactNode }) {
  const { data } = useStore();
  const [sheet, setSheet] = useState<ReactNode>(null);
  const [printFormat, setPrintFormat] = useState<"page" | "receipt">("page");
  const root = useRef<HTMLDivElement>(null);

  const show = useCallback(async (node: ReactNode, format: "page" | "receipt" = "page") => {
    flushSync(() => {
      setSheet(node);
      setPrintFormat(format);
    });
    const el = root.current;
    if (!el) throw new Error("Print sheet is not ready");
    await imagesReady(el);
    return el;
  }, []);

  const output = useMemo<Output>(() => {
    const billSheet = (bill: Bill) => (
      <Receipt
        bill={bill}
        businessName={data.settings.businessName}
        last={lastUsageFor(data.bills, bill.tenantId, bill.id, bill.periodFrom)}
      />
    );
    return {
      async print(node) {
        await show(node);
        window.print();
      },
      async printBill(bill) {
        await show(billSheet(bill), "receipt");
        window.print();
      },
      async pdfBill(bill) {
        try {
          const el = await show(billSheet(bill), "receipt");
          await document.fonts.ready;
          const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
            import("html2canvas-pro"),
            import("jspdf"),
          ]);
          const canvas = await html2canvas(el, { scale: 2, backgroundColor: "#ffffff" });
          const widthMm = 80;
          const heightMm = (canvas.height / canvas.width) * widthMm;
          const pdf = new jsPDF({ unit: "mm", format: [widthMm, heightMm], compress: true });
          pdf.addImage(canvas.toDataURL("image/png"), "PNG", 0, 0, widthMm, heightMm);
          pdf.save(billFileName(bill));
          toast.success("PDF saved to your Downloads folder.");
        } catch (error) {
          console.error(error);
          toast.error("Could not make the PDF. Please try Print instead.");
        }
      },
    };
  }, [data.bills, data.settings.businessName, show]);

  return (
    <OutputContext.Provider value={output}>
      {children}
      {createPortal(
        <div id="print-root" ref={root} data-print-format={printFormat} aria-hidden="true">
          {sheet}
        </div>,
        document.body,
      )}
    </OutputContext.Provider>
  );
}

export function useOutput() {
  const output = useContext(OutputContext);
  if (!output) throw new Error("useOutput must be used inside OutputProvider");
  return output;
}
