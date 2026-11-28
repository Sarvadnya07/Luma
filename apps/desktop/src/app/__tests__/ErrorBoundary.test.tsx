// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { ErrorBoundary } from "../ErrorBoundary";

describe("ErrorBoundary", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.restoreAllMocks();
  });

  it("catches render errors, displays alert fallback, and resets on retry", () => {
    let shouldThrow = true;

    const Bomb: React.FC = () => {
      if (shouldThrow) {
        throw new Error("Simulated render crash");
      }
      return <p>Recovered content</p>;
    };

    const onReset = vi.fn(() => {
      shouldThrow = false;
    });

    act(() => {
      root.render(
        <ErrorBoundary fallbackTitle="Reader crashed" onReset={onReset}>
          <Bomb />
        </ErrorBoundary>
      );
    });

    const alert = container.querySelector('[role="alert"]');
    expect(alert).not.toBeNull();
    expect(alert?.textContent).toContain("Reader crashed");
    expect(alert?.textContent).toContain("Simulated render crash");

    const retryBtn = container.querySelector("button");
    expect(retryBtn).not.toBeNull();

    act(() => {
      retryBtn?.click();
    });

    expect(onReset).toHaveBeenCalledTimes(1);
    expect(container.querySelector('[role="alert"]')).toBeNull();
    expect(container.textContent).toContain("Recovered content");
  });
});
