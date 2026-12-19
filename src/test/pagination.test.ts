import { describe, expect, it } from "vitest";

import { getPageWindow } from "@/lib/pagination";

describe("list pagination", () => {
  const records = Array.from({ length: 25 }, (_, index) => index + 1);

  it("shows ten records at a time and advances through the remaining records", () => {
    expect(getPageWindow(records, 1).items).toEqual(records.slice(0, 10));
    expect(getPageWindow(records, 2).items).toEqual(records.slice(10, 20));
    expect(getPageWindow(records, 3).items).toEqual(records.slice(20));
  });

  it("clamps page numbers when the list shrinks or a page is out of range", () => {
    expect(getPageWindow(records, 99)).toEqual({
      items: records.slice(20),
      page: 3,
      pageCount: 3,
    });
    expect(getPageWindow([], 2)).toEqual({ items: [], page: 1, pageCount: 1 });
  });
});
