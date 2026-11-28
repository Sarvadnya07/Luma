import React, { useState, useRef } from "react";
import { Copy, MessageSquare, Bookmark, Check } from "lucide-react";
import { ANNOTATION_HIGHLIGHT_COLORS } from "@luma/design-system";

export interface TextSelectionToolbarProps {
  position: { top: number; left: number } | null;
  selectedText: string;
  onHighlight: (colorHex: string, note?: string) => void;
  onBookmark?: () => void;
  onClose: () => void;
}

export const TextSelectionToolbar: React.FC<TextSelectionToolbarProps> = ({
  position,
  selectedText,
  onHighlight,
  onBookmark,
  onClose,
}) => {
  const [isNoteInputOpen, setIsNoteInputOpen] = useState(false);
  const [noteText, setNoteText] = useState("");
  const [selectedColor, setSelectedColor] = useState<string>(ANNOTATION_HIGHLIGHT_COLORS[0].hex);
  const [copied, setCopied] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const toolbarRef = useRef<HTMLDivElement>(null);

  if (!position || !selectedText) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(selectedText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard write may be unavailable in restricted contexts
    }
  };

  const handleHighlightAction = (colorHex: string) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setSelectedColor(colorHex);
    try {
      onHighlight(colorHex);
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveNote = () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      onHighlight(selectedColor, noteText.trim() || undefined);
      setIsNoteInputOpen(false);
      setNoteText("");
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToolbarKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      if (isNoteInputOpen) {
        setIsNoteInputOpen(false);
      } else {
        onClose();
      }
      return;
    }

    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      const target = e.target as HTMLElement;
      if (target.tagName === "TEXTAREA") return;
      const buttons = Array.from(
        toolbarRef.current?.querySelectorAll<HTMLButtonElement>('[data-toolbar-btn="true"]:not([disabled])') ?? []
      );
      if (buttons.length === 0) return;
      const idx = buttons.indexOf(target as HTMLButtonElement);
      if (idx === -1) return;
      e.preventDefault();
      const nextIdx =
        e.key === "ArrowRight"
          ? (idx + 1) % buttons.length
          : (idx - 1 + buttons.length) % buttons.length;
      buttons[nextIdx]?.focus();
    }
  };

  return (
    <div
      ref={toolbarRef}
      data-selection-toolbar="true"
      role="toolbar"
      aria-label="Text selection actions"
      onKeyDown={handleToolbarKeyDown}
      style={{
        top: `${Math.max(10, position.top - 50)}px`,
        left: `${Math.max(10, position.left)}px`,
      }}
      className="fixed z-50 transform -translate-x-1/2 bg-[#FAF7F2] dark:bg-[#1E1C1A] border border-[#E5DFD3] dark:border-[#38332E] rounded-full shadow-xl p-1.5 flex items-center gap-1.5 text-[#1C1917] dark:text-[#F5F1EA] animate-in fade-in zoom-in-95 duration-150 select-none"
    >
      <span className="sr-only" aria-live="polite">
        {copied ? "Copied selected text to clipboard" : ""}
      </span>

      {/* Color Pills for Instant Highlight */}
      <div className="flex items-center gap-1.5 px-1.5 border-r border-[#E5DFD3] dark:border-[#38332E]">
        {ANNOTATION_HIGHLIGHT_COLORS.map((c) => (
          <button
            key={c.hex}
            type="button"
            data-toolbar-btn="true"
            disabled={isSubmitting}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleHighlightAction(c.hex)}
            className="w-5 h-5 rounded-full border border-[#D6CEC2] hover:scale-125 transition-transform shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18181B]"
            style={{ backgroundColor: c.hex }}
            title={`Highlight ${c.name}`}
            aria-label={`Highlight ${c.name}`}
          />
        ))}
      </div>

      {/* Add Note Button */}
      <button
        type="button"
        data-toolbar-btn="true"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => setIsNoteInputOpen(!isNoteInputOpen)}
        aria-expanded={isNoteInputOpen}
        aria-label="Add note to selection"
        className={`p-1.5 rounded-full hover:bg-[#EFEAE1] dark:hover:bg-[#2D2824] transition-colors ${
          isNoteInputOpen ? "text-[#18181B] dark:text-white bg-[#EFEAE1] dark:bg-[#2D2824]" : "text-[#78716C]"
        }`}
        title="Add Note"
      >
        <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
      </button>

      {/* Copy Button */}
      <button
        type="button"
        data-toolbar-btn="true"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => void handleCopy()}
        aria-label={copied ? "Copied text" : "Copy selected text"}
        className="p-1.5 rounded-full hover:bg-[#EFEAE1] dark:hover:bg-[#2D2824] text-[#78716C] transition-colors"
        title="Copy text"
      >
        {copied ? (
          <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
        ) : (
          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
        )}
      </button>

      {/* Bookmark Action */}
      {onBookmark && (
        <button
          type="button"
          data-toolbar-btn="true"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            onBookmark();
            onClose();
          }}
          aria-label="Add bookmark at selection"
          className="p-1.5 rounded-full hover:bg-[#EFEAE1] dark:hover:bg-[#2D2824] text-[#78716C] transition-colors"
          title="Add bookmark here"
        >
          <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}

      {/* Note Input Popover */}
      {isNoteInputOpen && (
        <div
          role="dialog"
          aria-label="Add note to highlight"
          className="absolute top-full left-1/2 transform -translate-x-1/2 mt-2 w-72 bg-[#FAF7F2] dark:bg-[#1E1C1A] border border-[#E5DFD3] dark:border-[#38332E] rounded-xl p-3 shadow-2xl z-50 text-xs"
        >
          <label htmlFor="selection-note-textarea" className="sr-only">
            Annotation note
          </label>
          <textarea
            id="selection-note-textarea"
            autoFocus
            rows={3}
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="Write your note or insight..."
            className="w-full bg-[#FFFFFF] dark:bg-[#27272A] border border-[#E5DFD3] dark:border-[#3F3F46] rounded-lg p-2 text-[#1C1917] dark:text-[#F5F1EA] placeholder-[#A8A29E] focus:outline-none focus:border-[#18181B]"
          />
          <div className="flex justify-between items-center mt-2">
            <div className="flex gap-1.5" role="radiogroup" aria-label="Highlight color">
              {ANNOTATION_HIGHLIGHT_COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  role="radio"
                  aria-checked={selectedColor === c.hex}
                  aria-label={`Select ${c.name} highlight color`}
                  onClick={() => setSelectedColor(c.hex)}
                  className={`w-4 h-4 rounded-full ${
                    selectedColor === c.hex ? "ring-2 ring-[#18181B] dark:ring-white" : ""
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleSaveNote}
              className="px-3 py-1 bg-[#18181B] hover:bg-[#27272A] text-white dark:bg-[#F2C14E] dark:text-[#141312] rounded-lg font-medium transition-colors text-xs disabled:opacity-50"
            >
              Save Note
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

