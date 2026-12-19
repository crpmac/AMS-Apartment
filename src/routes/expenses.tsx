import { useState } from "react";
import type { FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import napping from "@/assets/cinna-sleep.png";
import { useConfirm } from "@/components/app/confirm";
import { Choice, EmptyState, Field, NumField, PageHeader, Panel, toNum } from "@/components/app/kit";
import { PaginationControls } from "@/components/app/pagination";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { deleteExpense, saveExpense } from "@/data/actions";
import { fmtDate, fmtMonth, monthKey, newId, peso, todayISO } from "@/data/format";
import { useStore } from "@/data/store";
import { EXPENSE_CATEGORIES } from "@/data/types";
import type { Expense, ExpenseCategory } from "@/data/types";
import { pageHead } from "@/lib/head";
import { usePaginatedItems } from "@/hooks/use-pagination";

interface Search {
  month?: string;
}

export const Route = createFileRoute("/expenses")({
  validateSearch: (search: Record<string, unknown>): Search => {
    const month = search["month"];
    return typeof month === "string" && month ? { month } : {};
  },
  head: () => pageHead("Expenses", "Repairs, maintenance and the main electric and water bills."),
  component: ExpensesPage,
});

const BUILDING = "building";

function ExpensesPage() {
  const { data, mutate } = useStore();
  const { month } = Route.useSearch();
  const navigate = Route.useNavigate();
  const confirm = useConfirm();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);

  const unitName = (id: string | null) =>
    id ? (data.units.find((u) => u.id === id)?.name ?? "—") : "Whole building";
  const expenses = data.expenses
    .filter((e) => !month || monthKey(e.date) === month)
    .sort((a, b) => b.date.localeCompare(a.date));
  const expensePages = usePaginatedItems(expenses, month ?? "");
  const total = expenses.reduce((s, e) => s + e.amount, 0);

  const openForm = (expense: Expense | null) => {
    setEditing(expense);
    setFormOpen(true);
  };

  const remove = async (expense: Expense) => {
    const ok = await confirm({
      title: "Delete this expense?",
      message: `${expense.description || expense.category} (${peso(expense.amount)}, ${fmtDate(expense.date)}) will be removed for good.`,
      confirmLabel: "Delete expense",
      danger: true,
    });
    if (!ok) return;
    mutate((d) => deleteExpense(d, expense.id));
    toast.success("Expense deleted.");
  };

  return (
    <>
      <PageHeader title="Expenses" description="Money you spent on the apartment.">
        <Button size="lg" onClick={() => openForm(null)}>
          <Plus /> Add expense
        </Button>
      </PageHeader>

      {data.expenses.length === 0 ? (
        <EmptyState image={napping} title="No expenses yet. Add your first expense.">
          <Button size="lg" onClick={() => openForm(null)}>
            <Plus /> Add expense
          </Button>
        </EmptyState>
      ) : (
        <Panel>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
            <div className="flex items-end gap-2">
              <div className="grid gap-1.5">
                <Label htmlFor="expense-month">Month</Label>
                <Input
                  id="expense-month"
                  type="month"
                  className="w-52"
                  value={month ?? ""}
                  onChange={(e) => void navigate({ to: ".", search: e.target.value ? { month: e.target.value } : {} })}
                />
              </div>
              <Button variant="ghost" disabled={!month} onClick={() => void navigate({ to: ".", search: {} })}>
                Show all
              </Button>
            </div>
            <p className="text-lg">
              <span className="text-muted-foreground">{month ? `Total for ${fmtMonth(month)}: ` : "Total of all expenses: "}</span>
              <b className="text-2xl font-extrabold tabular-nums" data-testid="expense-total">{peso(total)}</b>
            </p>
          </div>

          {expenses.length === 0 ? (
            <p className="py-8 text-center text-lg text-muted-foreground">No expenses in this month.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Unit</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {expensePages.items.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell className="whitespace-nowrap">{fmtDate(e.date)}</TableCell>
                    <TableCell className="font-bold">{e.category}</TableCell>
                    <TableCell>{unitName(e.unitId)}</TableCell>
                    <TableCell>{e.description || "—"}</TableCell>
                    <TableCell className="text-right font-extrabold tabular-nums">{peso(e.amount)}</TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button variant="outline" size="sm" aria-label={`Edit expense ${e.description || e.category}`} onClick={() => openForm(e)}>
                          <Pencil /> Edit
                        </Button>
                        <Button variant="outline" size="sm" className="text-destructive" aria-label={`Delete expense ${e.description || e.category}`} onClick={() => void remove(e)}>
                          <Trash2 />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          {expenses.length > 0 ? (
            <PaginationControls
              page={expensePages.page}
              pageCount={expensePages.pageCount}
              totalItems={expensePages.totalItems}
              onPageChange={expensePages.setPage}
            />
          ) : null}
        </Panel>
      )}

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit expense" : "Add expense"}</DialogTitle>
            <DialogDescription>Write down what you paid for and how much.</DialogDescription>
          </DialogHeader>
          <ExpenseForm expense={editing} onDone={() => setFormOpen(false)} />
        </DialogContent>
      </Dialog>
    </>
  );
}

function ExpenseForm({ expense, onDone }: { expense: Expense | null; onDone: () => void }) {
  const { data, mutate } = useStore();
  const [date, setDate] = useState(expense?.date ?? todayISO());
  const [category, setCategory] = useState<ExpenseCategory>(expense?.category ?? "Repairs");
  const [unitId, setUnitId] = useState(expense?.unitId ?? BUILDING);
  const [description, setDescription] = useState(expense?.description ?? "");
  const [amount, setAmount] = useState(expense ? String(expense.amount) : "");
  const [tried, setTried] = useState(false);

  const value = toNum(amount);
  const amountError = value === null || value <= 0 ? "Please enter the amount." : undefined;
  const dateError = date ? undefined : "Please enter the date.";

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (value === null || amountError || dateError) return;
    const saved: Expense = {
      id: expense?.id ?? newId(),
      date,
      category,
      unitId: unitId === BUILDING ? null : unitId,
      description: description.trim(),
      amount: value,
    };
    mutate((d) => saveExpense(d, saved));
    toast.success(expense ? "Expense saved." : "Expense added.");
    onDone();
  };

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <Field label="Date" htmlFor="expense-date" error={tried ? dateError : undefined}>
        <Input id="expense-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </Field>
      <NumField id="expense-amount" label="Amount (₱)" value={amount} onChange={setAmount} error={tried ? amountError : undefined} />
      <Field label="Category" htmlFor="expense-category">
        <Choice
          id="expense-category"
          value={category}
          onChange={(v) => setCategory(EXPENSE_CATEGORIES.find((c) => c === v) ?? "Other")}
          options={EXPENSE_CATEGORIES.map((c) => ({ value: c, label: c }))}
        />
      </Field>
      <Field label="Unit (optional)" htmlFor="expense-unit">
        <Choice
          id="expense-unit"
          value={unitId}
          onChange={setUnitId}
          options={[
            { value: BUILDING, label: "Whole building" },
            ...data.units.filter((u) => !u.archived || u.id === expense?.unitId).map((u) => ({ value: u.id, label: u.name })),
          ]}
        />
      </Field>
      <Field label="Description" htmlFor="expense-description" className="sm:col-span-2">
        <Input id="expense-description" value={description} placeholder="e.g. Fixed leaking faucet" onChange={(e) => setDescription(e.target.value)} />
      </Field>
      <DialogFooter className="sm:col-span-2">
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit">{expense ? "Save expense" : "Add expense"}</Button>
      </DialogFooter>
    </form>
  );
}
