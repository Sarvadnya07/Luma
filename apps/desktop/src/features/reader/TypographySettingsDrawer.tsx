import React from "react";
import { RotateCcw, AlignLeft, AlignJustify, MoveHorizontal, Info } from "lucide-react";
import { useReaderStore } from "../../state/readerContext";

export const TypographySettingsDrawer: React.FC = () => {
  const isTypographyOpen = useReaderStore((s) => s.isTypographyOpen);
  const toggleTypography = useReaderStore((s) => s.toggleTypography);
  const settings = useReaderStore((s) => s.settings);
  const updateSettings = useReaderStore((s) => s.updateSettings);
  const documentData = useReaderStore((s) => s.documentData);

  if (!isTypographyOpen) return null;

  const isFixedLayout =
    documentData?.file.format === "pdf" ||
    documentData?.file.format === "cbz" ||
    documentData?.file.format === "cbr";

  const themes = [
    { id: "light" as const, label: "Light", bg: "bg-[#FFFFFF]", border: "border-[#DDD5C7]" },
    { id: "sepia" as const, label: "Sepia", bg: "bg-[#F5EFE6]", border: "border-[#D8C7A5]" },
    { id: "paper" as const, label: "Misty", bg: "bg-[#EAEFEF]", border: "border-[#CCD6D6]" },
    { id: "eink" as const, label: "E-Ink", bg: "bg-[#FFFFFF]", border: "border-[#000000]" },
    { id: "dark" as const, label: "Dark", bg: "bg-[#18181B]", border: "border-[#27272A]" },
  ];

  const handleResetDefaults = () => {
    updateSettings({
      fontSize: 18,
      fontFamily: "serif",
      lineHeight: 1.5,
      theme: "light",
      layoutMode: "paginated",
    });
  };

  return (
    <div
      role="region"
      aria-label="Reader appearance settings"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          toggleTypography();
        }
      }}
      className="fixed right-6 top-14 z-50 w-72 bg-[#FAF7F2] dark:bg-[#18181B] border border-[#18181B]/20 dark:border-white/20 rounded-2xl shadow-[0_10px_35px_rgba(0,0,0,0.18)] p-5 space-y-4 animate-in slide-in-from-right duration-150 text-[#1C1917] dark:text-[#F5F1EA]"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#18181B]/15 dark:border-white/15 pb-2.5">
        <h3 className="text-[10px] font-bold uppercase tracking-widest text-[#78716C] dark:text-[#A1A1AA]">APPEARANCE</h3>
        <button
          type="button"
          onClick={toggleTypography}
          aria-label="Close appearance settings"
          className="text-xs text-[#78716C] dark:text-[#A1A1AA] hover:text-[#18181B] dark:hover:text-[#F5F1EA] font-medium"
        >
          close
        </button>
      </div>

      {isFixedLayout ? (
        <div className="p-3.5 bg-amber-500/10 border border-amber-500/20 rounded-xl space-y-1.5 text-xs text-[#78716C] dark:text-[#A1A1AA]">
          <div className="flex items-center gap-2 font-semibold text-[#1C1917] dark:text-[#F5F1EA]">
            <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0" />
            <span>Fixed Document Layout</span>
          </div>
          <p className="text-[11px] leading-relaxed">
            PDF documents have fixed vector typography. Typeface, font size, and text flow are governed by the document. Color themes and page zoom remain available.
          </p>
        </div>
      ) : (
        <>
          {/* TYPEFACE */}
          <div className="space-y-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#78716C] dark:text-[#A1A1AA] block">
              TYPEFACE
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              {/* Literata (Serif) */}
              <button
                onClick={() => updateSettings({ fontFamily: "serif" })}
                className={`p-3 rounded-xl border text-center transition-all flex flex-col items-center gap-1 ${
                  settings.fontFamily === "serif"
                    ? "bg-[#FFFFFF] dark:bg-[#27272A] border-teal-600 ring-1 ring-teal-600 shadow-xs"
                    : "bg-[#FFFFFF] dark:bg-[#27272A] border-[#E5DFD3] dark:border-[#3F3F46] hover:border-[#DDD5C7] dark:hover:border-[#52525B]"
                }`}
              >
                <span className="font-serif text-xl font-bold text-[#1C1917] dark:text-[#F5F1EA]">Ag</span>
                <span className={`text-[11px] ${settings.fontFamily === "serif" ? "font-bold text-teal-800 dark:text-teal-400" : "text-[#78716C] dark:text-[#A1A1AA]"}`}>
                  Literata
                </span>
              </button>

              {/* Inter (Sans) */}
              <button
                onClick={() => updateSettings({ fontFamily: "sans" })}
                className={`p-3 rounded-xl border text-center transition-all flex flex-col items-center gap-1 ${
                  settings.fontFamily === "sans"
                    ? "bg-[#FFFFFF] dark:bg-[#27272A] border-teal-600 ring-1 ring-teal-600 shadow-xs"
                    : "bg-[#FFFFFF] dark:bg-[#27272A] border-[#E5DFD3] dark:border-[#3F3F46] hover:border-[#DDD5C7] dark:hover:border-[#52525B]"
                }`}
              >
                <span className="font-sans text-xl font-bold text-[#1C1917] dark:text-[#F5F1EA]">Ag</span>
                <span className={`text-[11px] ${settings.fontFamily === "sans" ? "font-bold text-teal-800 dark:text-teal-400" : "text-[#78716C] dark:text-[#A1A1AA]"}`}>
                  Inter
                </span>
              </button>
            </div>
          </div>

          {/* SIZE Slider */}
          <div className="space-y-1.5">
            <div className="flex justify-between items-center text-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#78716C] dark:text-[#A1A1AA]">SIZE</span>
              <span className="font-mono text-[11px] text-[#78716C] dark:text-[#A1A1AA]">{settings.fontSize}px</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs font-serif text-[#78716C] dark:text-[#A1A1AA]">A</span>
              <input
                type="range"
                min={13}
                max={28}
                step={1}
                value={settings.fontSize}
                onChange={(e) => updateSettings({ fontSize: parseInt(e.target.value, 10) })}
                className="w-full h-1 bg-[#E5DFD3] dark:bg-[#3F3F46] rounded-lg appearance-none cursor-pointer accent-[#18181B] dark:accent-amber-400"
              />
              <span className="text-base font-serif font-bold text-[#1C1917] dark:text-[#F5F1EA]">A</span>
            </div>
          </div>

          {/* SPACING */}
          <div className="space-y-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#78716C] dark:text-[#A1A1AA] block">
              SPACING
            </span>
            <div className="grid grid-cols-3 gap-1.5 bg-[#EFEAE1] dark:bg-[#27272A] p-1 rounded-xl">
              {[
                { val: 1.3, label: "Tight", icon: AlignLeft },
                { val: 1.5, label: "Normal", icon: AlignJustify },
                { val: 1.8, label: "Relaxed", icon: MoveHorizontal },
              ].map((sp) => (
                <button
                  key={sp.val}
                  onClick={() => updateSettings({ lineHeight: sp.val })}
                  className={`py-1.5 px-2 rounded-lg text-xs font-medium flex items-center justify-center gap-1 transition-all ${
                    settings.lineHeight === sp.val
                      ? "bg-[#FFFFFF] dark:bg-[#3F3F46] text-[#1C1917] dark:text-[#F5F1EA] shadow-2xs font-semibold"
                      : "text-[#78716C] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F5F1EA]"
                  }`}
                >
                  <sp.icon className="w-3.5 h-3.5" />
                </button>
              ))}
            </div>
          </div>

          {/* WIDTH */}
          <div className="space-y-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#78716C] dark:text-[#A1A1AA] block">
              WIDTH
            </span>
            <div className="grid grid-cols-3 gap-1.5 bg-[#EFEAE1] dark:bg-[#27272A] p-1 rounded-xl text-xs">
              {[
                { id: "narrow", val: 64, label: "Narrow" },
                { id: "normal", val: 32, label: "Normal" },
                { id: "wide", val: 16, label: "Wide" },
              ].map((w) => (
                <button
                  key={w.id}
                  onClick={() => updateSettings({ marginHorizontal: w.val })}
                  className={`py-1.5 rounded-lg font-medium transition-all ${
                    settings.marginHorizontal === w.val || (!settings.marginHorizontal && w.id === "normal")
                      ? "bg-[#FFFFFF] dark:bg-[#3F3F46] text-[#1C1917] dark:text-[#F5F1EA] shadow-2xs font-semibold"
                      : "text-[#78716C] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F5F1EA]"
                  }`}
                >
                  {w.label}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {/* THEME Swatches */}
      <div className="space-y-1.5">
        <span className="text-[10px] font-bold uppercase tracking-wider text-[#78716C] dark:text-[#A1A1AA] block">
          THEME
        </span>
        <div className="grid grid-cols-5 gap-2">
          {themes.map((t) => {
            const isSelected = settings.theme === t.id;

            return (
              <button
                key={t.id}
                onClick={() => updateSettings({ theme: t.id })}
                className="flex flex-col items-center gap-1 group"
              >
                <div
                  className={`w-9 h-9 rounded-full border-2 transition-all flex items-center justify-center ${t.bg} ${t.border} ${
                    isSelected ? "ring-2 ring-[#18181B] dark:ring-white ring-offset-2 scale-105" : "hover:scale-105"
                  }`}
                />
                <span className={`text-[10px] ${isSelected ? "font-bold text-[#1C1917] dark:text-[#F5F1EA]" : "text-[#78716C] dark:text-[#A1A1AA]"}`}>
                  {t.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Reset to Defaults */}
      <div className="pt-2 border-t border-[#E5DFD3] dark:border-[#27272A]">
        <button
          onClick={handleResetDefaults}
          className="w-full py-2 px-3 bg-[#FFFFFF] dark:bg-[#27272A] border border-[#DDD5C7] dark:border-[#3F3F46] hover:bg-[#F5EFE6] dark:hover:bg-[#3F3F46] text-xs font-semibold text-[#57534E] dark:text-[#D4D4D8] hover:text-[#1C1917] dark:hover:text-[#F5F1EA] rounded-xl flex items-center justify-center gap-1.5 transition-colors shadow-2xs"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset to Defaults
        </button>
      </div>
    </div>
  );
};
