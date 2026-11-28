// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { Book } from "@luma/shared-types";
import { SettingsModal } from "../../features/settings/SettingsModal";
import { CommandPaletteModal } from "../../features/palette/CommandPaletteModal";
import { TextSelectionToolbar } from "../../features/reader/TextSelectionToolbar";
import { SyncDeviceCenter } from "../../features/devices/SyncDeviceCenter";
import { BookTable } from "@luma/library-ui";
import { LumaApi } from "../tauri";

describe("RC-03 Accessibility & Interaction Completeness", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    vi.useFakeTimers();
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("SettingsModal exposes dialog semantics, traps focus, and restores focus on Escape", () => {
    const trigger = document.createElement("button");
    trigger.textContent = "Open Settings";
    document.body.appendChild(trigger);
    trigger.focus();

    const onClose = vi.fn();

    act(() => {
      root.render(<SettingsModal isOpen={true} onClose={onClose} />);
    });
    act(() => {
      vi.runAllTimers();
    });

    const dialog = container.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog?.getAttribute("aria-modal")).toBe("true");
    expect(dialog?.getAttribute("aria-labelledby")).toBe("settings-modal-title");
    expect(dialog?.contains(document.activeElement)).toBe(true);

    // Escape triggers onClose
    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(onClose).toHaveBeenCalledTimes(1);

    // Unmount restores focus to trigger
    act(() => {
      root.render(<SettingsModal isOpen={false} onClose={onClose} />);
    });
    expect(document.activeElement).toBe(trigger);
    trigger.remove();
  });

  it("CommandPaletteModal supports ArrowDown, ArrowUp, Home, End, Enter, and empty search", async () => {
    vi.spyOn(LumaApi, "listBooks").mockResolvedValue([]);
    const onClose = vi.fn();
    const onSelectAction = vi.fn();

    await act(async () => {
      root.render(
        <CommandPaletteModal isOpen={true} onClose={onClose} onSelectAction={onSelectAction} />
      );
      vi.runAllTimers();
    });

    const dialog = container.querySelector('[role="dialog"]');
    expect(dialog?.getAttribute("aria-modal")).toBe("true");

    const input = container.querySelector('input[role="combobox"]') as HTMLInputElement;
    expect(input).not.toBeNull();

    const getSelectedText = () =>
      container.querySelector('[role="option"][aria-selected="true"]')?.textContent ?? "";

    expect(getSelectedText()).toContain("Search Annotations...");

    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    });
    expect(getSelectedText()).toContain("Change Theme to E-Ink");

    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true }));
    });
    expect(getSelectedText()).toContain("Sync / Backup Library");

    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true }));
    });
    expect(getSelectedText()).toContain("Search Annotations...");

    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    });
    expect(onSelectAction).toHaveBeenCalledWith("search_annotations");
    expect(onClose).toHaveBeenCalledTimes(1);

    // Empty search results
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      setter?.call(input, "zzzz_nonexistent_cmd");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(container.textContent).toContain("No commands found.");
    expect(container.querySelectorAll('[role="option"]').length).toBe(0);
  });

  it("TextSelectionToolbar provides accessible buttons, Arrow navigation, and note submission", () => {
    const onHighlight = vi.fn();
    const onBookmark = vi.fn();
    const onClose = vi.fn();

    act(() => {
      root.render(
        <TextSelectionToolbar
          position={{ top: 120, left: 240 }}
          selectedText="Selected passage"
          onHighlight={onHighlight}
          onBookmark={onBookmark}
          onClose={onClose}
        />
      );
    });

    const toolbar = container.querySelector('[role="toolbar"]');
    expect(toolbar?.getAttribute("aria-label")).toBe("Text selection actions");

    const buttons = Array.from(
      container.querySelectorAll<HTMLButtonElement>('[data-toolbar-btn="true"]')
    );
    expect(buttons.length).toBeGreaterThanOrEqual(4);
    for (const btn of buttons) {
      expect(btn.getAttribute("aria-label")).toBeTruthy();
    }

    // Roving ArrowRight focus
    act(() => {
      buttons[0]!.focus();
      buttons[0]!.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    });
    expect(document.activeElement).toBe(buttons[1]);

    // Open note dialog via button and save note
    const noteBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Add note to selection"]'
    );
    act(() => {
      noteBtn?.click();
    });
    const textarea = container.querySelector<HTMLTextAreaElement>("#selection-note-textarea");
    expect(textarea).not.toBeNull();
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set;
      setter?.call(textarea, "Key insight");
      textarea?.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const saveBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Save Note")
    );
    act(() => {
      saveBtn?.click();
    });
    expect(onHighlight).toHaveBeenCalledWith(expect.any(String), "Key insight");
    expect(onClose).toHaveBeenCalled();
  });

  it("BookTable rows are keyboard-focusable and activate on Enter and Space", () => {
    const book: Book = {
      id: "book_1",
      title: "Architecture Patterns",
      author_ids: [],
      reading_status: "reading",
      library_state: "active",
      sync: {
        version: 1,
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
        device_id: "dev_1",
        is_deleted: false,
      },
    };
    const onSelectBook = vi.fn();

    act(() => {
      root.render(
        <BookTable books={[book]} onSelectBook={onSelectBook} selectedBookId="book_1" />
      );
    });

    const row = container.querySelector("tbody tr") as HTMLTableRowElement;
    expect(row.getAttribute("tabindex")).toBe("0");
    expect(row.getAttribute("aria-selected")).toBe("true");

    act(() => {
      row.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      row.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
    });
    expect(onSelectBook).toHaveBeenCalledTimes(2);
    expect(onSelectBook).toHaveBeenCalledWith(book);
  });

  it("SyncDeviceCenter renders honest unavailable state when syncAvailable is false", () => {
    act(() => {
      root.render(<SyncDeviceCenter devices={[]} />);
    });

    expect(container.textContent).toContain("Multi-Device Sync Is Not Available Yet");
    expect(container.textContent).toContain("Local-Only Release");
    const syncAllBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Sync All")
    );
    expect(syncAllBtn).toBeUndefined();
  });
});
