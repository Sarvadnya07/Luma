import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { Search, BookOpen, Contrast, RefreshCw, CornerDownLeft } from "lucide-react";
import { useModalFocusTrap } from "@luma/ui";

import { LumaApi } from "../../lib/tauri";
import { Book } from "@luma/shared-types";

export interface CommandPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectAction: (actionId: string) => void;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  isOpen,
  onClose,
  onSelectAction,
}) => {
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [books, setBooks] = useState<Book[]>([]);
  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useModalFocusTrap({
    isOpen,
    containerRef: dialogRef,
    initialFocusRef: inputRef,
    onClose,
  });

  useEffect(() => {
    if (!isOpen) {
      setQuery("");
      setSelectedIndex(0);
      return;
    }
    let cancelled = false;
    LumaApi.listBooks()
      .then((b) => {
        if (!cancelled) setBooks(b);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  useEffect(() => {
    const handleGlobalShortcut = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (isOpen) onClose();
      }
    };
    window.addEventListener("keydown", handleGlobalShortcut);
    return () => window.removeEventListener("keydown", handleGlobalShortcut);
  }, [isOpen, onClose]);

  const items = useMemo(() => {
    const bookItems = books.slice(0, 5).map((b) => ({
      id: `open_book_${b.id}`,
      category: "LIBRARY" as const,
      icon: BookOpen,
      label: `Open Book: ${b.title}`,
    }));

    const systemItems = [
      {
        id: "search_annotations",
        category: "SYSTEM" as const,
        icon: Search,
        label: "Search Annotations...",
      },
      {
        id: "toggle_eink",
        category: "SYSTEM" as const,
        icon: Contrast,
        label: "Change Theme to E-Ink",
      },
      {
        id: "start_backup",
        category: "SYSTEM" as const,
        icon: RefreshCw,
        label: "Sync / Backup Library",
      },
    ];

    return [...bookItems, ...systemItems];
  }, [books]);

  const filteredItems = useMemo(
    () =>
      items.filter((item) =>
        item.label.toLowerCase().includes(query.toLowerCase())
      ),
    [items, query]
  );

  const activeIndex =
    filteredItems.length === 0
      ? -1
      : Math.min(selectedIndex, filteredItems.length - 1);

  useEffect(() => {
    if (activeIndex >= 0) {
      optionRefs.current[activeIndex]?.scrollIntoView?.({ block: "nearest" });
    }
  }, [activeIndex]);

  const activateItem = useCallback(
    (itemId: string) => {
      onSelectAction(itemId);
      onClose();
    },
    [onSelectAction, onClose]
  );

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (filteredItems.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % filteredItems.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) =>
        prev <= 0 ? filteredItems.length - 1 : prev - 1
      );
    } else if (e.key === "Home") {
      e.preventDefault();
      setSelectedIndex(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setSelectedIndex(filteredItems.length - 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const chosen = filteredItems[activeIndex];
      if (chosen) {
        activateItem(chosen.id);
      }
    }
  };

  if (!isOpen) return null;

  const activeOptionId =
    activeIndex >= 0 && filteredItems[activeIndex]
      ? `command-option-${filteredItems[activeIndex]!.id}`
      : undefined;

  let flatIndex = 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Command Palette"
        tabIndex={-1}
        className="bg-[#FAF7F2] dark:bg-[#1E1C1A] border border-[#18181B]/20 dark:border-white/20 rounded-2xl w-full max-w-xl shadow-[0_15px_40px_rgba(0,0,0,0.22)] overflow-hidden animate-in zoom-in-95 duration-150 text-[#1C1917] dark:text-[#F5F1EA] focus:outline-none"
      >
        {/* Search Header */}
        <div className="relative border-b border-[#18181B]/15 dark:border-white/15 flex items-center px-4 py-3.5">
          <Search className="w-4 h-4 text-[#78716C] mr-3 flex-shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-autocomplete="list"
            aria-controls="command-palette-listbox"
            aria-activedescendant={activeOptionId}
            aria-label="Search commands and books"
            placeholder="Type a command or search..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleInputKeyDown}
            className="w-full bg-transparent border-none text-xs text-[#1C1917] dark:text-[#F5F1EA] placeholder:text-[#A8A29E] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="px-1.5 py-0.5 text-[10px] font-mono text-[#78716C] bg-[#EFEAE1] dark:bg-[#27272A] border border-[#DDD5C7] dark:border-[#3F3F46] rounded hover:text-[#18181B] dark:hover:text-white"
          >
            Esc
          </button>
        </div>

        {/* Live status for screen readers */}
        <div className="sr-only" aria-live="polite">
          {filteredItems.length === 0
            ? "No commands found."
            : `${filteredItems.length} command${filteredItems.length === 1 ? "" : "s"} available.`}
        </div>

        {/* Results List */}
        <div
          id="command-palette-listbox"
          role="listbox"
          aria-label="Commands"
          className="p-3 space-y-4 max-h-80 overflow-y-auto"
        >
          {filteredItems.length === 0 ? (
            <p className="text-xs text-[#78716C] text-center py-6">No commands found.</p>
          ) : (
            <div className="space-y-3">
              {(["RECENT", "LIBRARY", "SYSTEM"] as const).map((cat) => {
                const group = filteredItems.filter((i) => i.category === cat);
                if (group.length === 0) return null;
                return (
                  <div key={cat} className="space-y-1" role="group" aria-label={cat}>
                    <span className="text-[9px] font-bold uppercase tracking-widest text-[#78716C] px-3 font-mono">
                      {cat}
                    </span>
                    <div className="space-y-0.5">
                      {group.map((item) => {
                        const currentIdx = flatIndex++;
                        const Icon = item.icon;
                        const isSelected = activeIndex === currentIdx;
                        const optionId = `command-option-${item.id}`;
                        return (
                          <button
                            key={item.id}
                            id={optionId}
                            ref={(el) => {
                              optionRefs.current[currentIdx] = el;
                            }}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            onMouseEnter={() => setSelectedIndex(currentIdx)}
                            onClick={() => activateItem(item.id)}
                            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium text-left transition-all ${
                              isSelected
                                ? "bg-[#EFEAE1] dark:bg-[#2E2A26] text-[#18181B] dark:text-white"
                                : "text-[#57534E] dark:text-[#D6CEC2] hover:bg-[#F5EFE6] dark:hover:bg-[#272420] hover:text-[#18181B] dark:hover:text-white"
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <Icon className="w-4 h-4 text-[#78716C]" aria-hidden="true" />
                              <span>{item.label}</span>
                            </div>
                            {isSelected && (
                              <CornerDownLeft className="w-3.5 h-3.5 text-[#78716C]" aria-hidden="true" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-4 py-2.5 bg-[#F5EFE6] dark:bg-[#181614] border-t border-[#E5DFD3] dark:border-[#332E2A] text-[10px] text-[#78716C]">
          <div className="flex items-center gap-3">
            <span>↑ ↓ Navigate</span>
            <span>Home / End</span>
            <span>↵ Select</span>
          </div>
          <span className="font-mono">Luma v0.1.0-alpha</span>
        </div>
      </div>
    </div>
  );
};
