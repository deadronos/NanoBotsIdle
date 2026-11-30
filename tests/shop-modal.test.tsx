// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ShopModal } from "../src/components/ui/ShopModal";
import { useUiStore } from "../src/ui/store";

const { enqueue } = vi.hoisted(() => ({ enqueue: vi.fn() }));

vi.mock("../src/simBridge/simBridge", () => ({
  getSimBridge: () => ({ enqueue }),
}));

const initialSnapshot = useUiStore.getState().snapshot;
let root: Root | undefined;
let container: HTMLDivElement;

describe("ShopModal underwater drone entry", () => {
  beforeEach(() => {
    enqueue.mockReset();
    container = document.createElement("div");
    useUiStore.getState().setSnapshot({
      ...initialSnapshot,
      credits: 750,
      underwaterDroneCount: 0,
      nextCosts: { underwater: 750 },
    });
  });

  afterEach(() => {
    act(() => root?.unmount());
    root = undefined;
    useUiStore.getState().setSnapshot(initialSnapshot);
  });

  it("shows and purchases an underwater drone upgrade", () => {
    root = createRoot(container);
    act(() => root?.render(<ShopModal onClose={vi.fn()} />));

    const hasUnderwaterHeading = Array.from(container.querySelectorAll("h3")).some(
      (heading) => heading.textContent === "Underwater Drone",
    );
    expect(hasUnderwaterHeading).toBe(true);
    const button = Array.from(container.querySelectorAll("button")).find(
      (candidate) => candidate.textContent === "Buy $750",
    );
    expect(button).toBeDefined();
    act(() => button?.click());

    expect(enqueue).toHaveBeenCalledWith({ t: "BUY_UPGRADE", id: "underwater", n: 1 });
  });
});
