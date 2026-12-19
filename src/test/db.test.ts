// @vitest-environment node

import { createRequire } from "node:module";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { sampleData } from "@/data/sample";
import type { AppData } from "@/data/types";

interface Database {
  load(): Promise<AppData | null>;
  save(data: unknown): Promise<void>;
  getPath(): string;
  close(): Promise<void>;
  recoveredFrom: string | null;
}

interface SqlJsDatabase {
  exec(sql: string): Array<{ values: unknown[][] }>;
  close(): void;
}

interface SqlJsModule {
  Database: new (data?: Uint8Array) => SqlJsDatabase;
}

const require = createRequire(import.meta.url);
const { openDatabase } = require("../../electron/db.cjs") as {
  openDatabase(filePath: string): Promise<Database>;
};
const initSqlJs = require("sql.js") as (options: {
  locateFile(fileName: string): string;
}) => Promise<SqlJsModule>;

describe("SQLite database", () => {
  let directory: string;
  let database: Database | null = null;

  beforeEach(async () => {
    directory = await mkdtemp(path.join(tmpdir(), "ams-apartment-db-"));
  });

  afterEach(async () => {
    if (database) await database.close();
    database = null;
    await rm(directory, { recursive: true, force: true });
  });

  async function open(fileName = "ams-apartment.sqlite") {
    database = await openDatabase(path.join(directory, fileName));
    return database;
  }

  it("creates the schema and returns null until data is saved", async () => {
    const db = await open();
    expect(await db.load()).toBeNull();

    const SQL = await initSqlJs({
      locateFile: (fileName) => require.resolve(`sql.js/dist/${fileName}`),
    });
    const file = new SQL.Database(new Uint8Array(await readFile(db.getPath())));
    try {
      const tables = file.exec(
        "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name",
      )[0]?.values.flat() ?? [];
      expect(tables).toEqual([
        "bill_charges",
        "bills",
        "expenses",
        "meta",
        "settings",
        "tenants",
        "units",
      ]);
    } finally {
      file.close();
    }
  });

  it("round-trips every sample field", async () => {
    const db = await open();
    const data = sampleData();
    await db.save(data);
    expect(await db.load()).toEqual(data);
  });

  it("matches edited and removed records exactly after saving", async () => {
    const db = await open();
    const original = sampleData();
    await db.save(original);
    const expected: AppData = {
      ...original,
      units: original.units
        .filter((unit) => unit.id !== "unit-3")
        .map((unit) => (unit.id === "unit-1" ? { ...unit, notes: "Updated notes" } : unit)),
      tenants: original.tenants.filter((tenant) => tenant.id !== "tenant-3"),
      bills: original.bills.filter((bill) => bill.id !== "bill-1"),
      expenses: original.expenses.filter((expense) => expense.id !== "exp-4"),
      settings: { ...original.settings, lastBackupAt: "2026-12-19T12:00:00.000Z" },
    };

    await db.save(expected);
    expect(await db.load()).toEqual(expected);
  });

  it("restricts deleting units and tenants that still have bills", async () => {
    const db = await open();
    const data = sampleData();
    await db.save(data);

    const unitStillInBill: AppData = {
      ...data,
      tenants: data.tenants.map((tenant) =>
        tenant.id === "tenant-3" ? { ...tenant, unitId: null } : tenant,
      ),
      units: data.units.filter((unit) => unit.id !== "unit-3"),
    };
    await expect(db.save(unitStillInBill)).rejects.toThrow(/FOREIGN KEY constraint failed/i);
    expect(await db.load()).toEqual(data);

    const tenantStillInBill: AppData = {
      ...data,
      tenants: data.tenants.filter((tenant) => tenant.id !== "tenant-1"),
    };
    await expect(db.save(tenantStillInBill)).rejects.toThrow(/FOREIGN KEY constraint failed/i);
    expect(await db.load()).toEqual(data);
  });

  it("rejects invalid data without changing the saved database", async () => {
    const db = await open();
    const data = sampleData();
    await db.save(data);
    const invalid = {
      ...data,
      settings: { ...data.settings, password: 1234 },
    };

    expect(() => db.save(invalid)).toThrow("AppData.settings.password must be a string.");
    expect(await db.load()).toEqual(data);
  });

  it("serializes repeated writes and reloads the file on reopen", async () => {
    const db = await open();
    const first = sampleData();
    const second: AppData = {
      ...first,
      settings: { ...first.settings, businessName: "AMS Apartments" },
    };
    await Promise.all([db.save(first), db.save(second)]);
    expect(await db.load()).toEqual(second);

    const filePath = db.getPath();
    await db.close();
    database = await openDatabase(filePath);
    expect(await database.load()).toEqual(second);
  });

  it("moves a damaged file aside and creates a fresh database", async () => {
    const filePath = path.join(directory, "ams-apartment.sqlite");
    await writeFile(filePath, Buffer.from("not a SQLite database"));

    const db = await open();
    expect(db.recoveredFrom).toBeTruthy();
    expect(await readFile(db.recoveredFrom!)).toEqual(Buffer.from("not a SQLite database"));
    expect((await readdir(directory)).some((name) => name.includes(".corrupt-"))).toBe(true);
    expect(await db.load()).toBeNull();
  });
});
