import { describe, expect, it } from "vitest";

import {
  parseBackup,
  restoreBackup,
  serializeBackup,
  toBackup,
} from "@/data/actions";
import { sampleData } from "@/data/sample";
import { DEFAULT_SETTINGS, emptyData } from "@/data/types";

const exportedAt = "2026-12-19T12:00:00.000Z";

describe("backup format", () => {
  it("creates a checksummed backup and restores sample records", async () => {
    const data = sampleData();
    const text = await serializeBackup(data, exportedAt);
    const parsed = await parseBackup(text);

    expect(parsed).not.toBeNull();
    expect(parsed?.checksum).toMatch(/^sha256:[a-f0-9]{64}$/);
    expect(JSON.parse(text).settings).not.toHaveProperty("password");
    const restored = restoreBackup(
      emptyData({ ...DEFAULT_SETTINGS, password: "current-password" }),
      parsed!,
    );
    expect(restored.units).toEqual(data.units);
    expect(restored.tenants).toEqual(data.tenants);
    expect(restored.bills).toEqual(data.bills);
    expect(restored.expenses).toEqual(data.expenses);
    expect(restored.settings).toEqual({ ...data.settings, password: "current-password", isSample: false });
  });

  it("rejects a backup whose content no longer matches its checksum", async () => {
    const text = await serializeBackup(sampleData(), exportedAt);
    const edited = JSON.parse(text);
    edited.units[0].name = "Edited after export";

    expect(await parseBackup(JSON.stringify(edited))).toBeNull();
  });

  it("rejects empty files and files from another app", async () => {
    const text = await serializeBackup(sampleData(), exportedAt);
    const wrongApp = JSON.parse(text);
    wrongApp.app = "Another application";
    wrongApp.checksum = undefined;

    expect(await parseBackup("")).toBeNull();
    expect(await parseBackup(JSON.stringify(wrongApp))).toBeNull();
  });

  it("accepts the old design v1 format without a checksum", async () => {
    const oldDesignBackup = JSON.stringify(toBackup(sampleData(), exportedAt));

    const parsed = await parseBackup(oldDesignBackup);

    expect(parsed).not.toBeNull();
    expect(parsed?.checksum).toBeUndefined();
    expect(parsed?.units).toHaveLength(3);
  });

  it("replaces every record collection with no rows left over from current data", async () => {
    const before = sampleData();
    const backupData = sampleData({
      ...DEFAULT_SETTINGS,
      businessName: "Restored building",
      isSample: false,
    });
    const backup = await parseBackup(await serializeBackup(backupData, exportedAt));
    expect(backup).not.toBeNull();

    const restored = restoreBackup(
      {
        ...before,
        units: [...before.units, { ...before.units[0]!, id: "extra-unit", name: "Old extra unit" }],
        expenses: [...before.expenses, { ...before.expenses[0]!, id: "extra-expense" }],
        settings: { ...before.settings, password: "kept-password" },
      },
      backup!,
    );

    expect(restored.units).toEqual(backupData.units);
    expect(restored.tenants).toEqual(backupData.tenants);
    expect(restored.bills).toEqual(backupData.bills);
    expect(restored.expenses).toEqual(backupData.expenses);
    expect(restored.settings.businessName).toBe("Restored building");
    expect(restored.settings.password).toBe("kept-password");
  });
});
