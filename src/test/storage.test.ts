import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getAdapter, localAdapter, sqliteAdapter } from "@/data/storage";
import { emptyData } from "@/data/types";
import type { AppData } from "@/data/types";

describe("browser storage adapter", () => {
  const originalAmsDescriptor = Object.getOwnPropertyDescriptor(window, "ams");

  beforeEach(() => {
    localStorage.clear();
    Reflect.deleteProperty(window, "ams");
  });

  afterEach(() => {
    if (originalAmsDescriptor) {
      Object.defineProperty(window, "ams", originalAmsDescriptor);
    } else {
      Reflect.deleteProperty(window, "ams");
    }
  });

  it("uses the localStorage adapter when the Electron bridge is absent", () => {
    expect(getAdapter()).toBe(localAdapter);
  });

  it("continues to save and load data through the legacy browser key", async () => {
    const data = emptyData();
    await getAdapter().save(data);

    expect(localStorage.getItem("ams-apartment-data-v1")).toBe(JSON.stringify(data));
    expect(await getAdapter().load()).toEqual(data);
  });

  it("imports legacy data once without deleting the browser copy", async () => {
    const data = emptyData({ ...emptyData().settings, businessName: "Legacy apartment" });
    await localAdapter.save(data);
    const save = vi.fn(async (_data: AppData) => {});
    Object.defineProperty(window, "ams", {
      configurable: true,
      value: {
        platform: "win32",
        version: "1.0.0",
        db: {
          load: vi.fn(async () => null),
          save,
          getPath: vi.fn(async () => "database.sqlite"),
        },
      },
    });

    expect(getAdapter()).toBe(sqliteAdapter);
    expect(await sqliteAdapter.load()).toEqual(data);
    expect(save).toHaveBeenCalledWith(data);
    expect(localStorage.getItem("ams-apartment-data-v1")).toBe(JSON.stringify(data));
  });
});
