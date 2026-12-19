import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { LockScreen } from "@/components/app/lock-screen";
import { DataProvider, useStore } from "@/data/store";
import type { StorageAdapter } from "@/data/storage";
import { DEFAULT_SETTINGS, emptyData } from "@/data/types";

const emptyAdapter: StorageAdapter = {
  async load() {
    return null;
  },
  async save() {},
};

function FirstRunSummary() {
  const { data, locked } = useStore();
  return (
    <output data-testid="first-run-state">
      {JSON.stringify({ ...data, locked })}
    </output>
  );
}

describe("first run", () => {
  it("starts empty with default settings and displays the default-password reminder", async () => {
    render(
      <DataProvider adapter={emptyAdapter} fallback={<p>Loading</p>}>
        <LockScreen />
        <FirstRunSummary />
      </DataProvider>,
    );

    expect(await screen.findByText("Default password is 1111. Please change it.")).toBeInTheDocument();
    expect(JSON.parse(screen.getByTestId("first-run-state").textContent ?? "")).toEqual({
      ...emptyData(DEFAULT_SETTINGS),
      locked: true,
    });
  });
});
