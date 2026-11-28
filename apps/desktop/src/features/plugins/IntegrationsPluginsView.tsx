import React from "react";
import { Plug, ShieldCheck, BookOpen } from "lucide-react";

const PLANNED_INTEGRATIONS = [
  {
    name: "Readwise",
    description:
      "Highlight and note export to Readwise is not yet implemented. Your annotations remain stored locally in SQLite.",
  },
  {
    name: "Zotero",
    description:
      "Reference manager synchronization with Zotero is not yet implemented.",
  },
  {
    name: "OPDS Catalogs",
    description:
      "Remote OPDS catalog browsing and acquisition are not yet implemented.",
  },
  {
    name: "Plugin Runtime",
    description:
      "Third-party plugin hosting and sandboxed extension APIs are not available in this local-first release.",
  },
];

export const IntegrationsPluginsView: React.FC = () => {
  return (
    <div className="flex-1 flex flex-col h-full bg-[#FAF7F2] dark:bg-[#141312] text-[#1C1917] dark:text-[#F5F1EA] overflow-y-auto px-8 py-6 justify-between">
      <div className="max-w-5xl mx-auto w-full space-y-8 pb-12">
        {/* Main Heading */}
        <div className="space-y-1 border-b border-[#E5DFD3] dark:border-[#332E2A] pb-6">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="font-serif text-3xl font-bold text-[#1C1917] dark:text-[#F5F1EA] tracking-tight">
              Integrations &amp; Plugins
            </h1>
            <span className="px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider rounded bg-[#EFEAE1] dark:bg-[#27272A] text-[#57534E] dark:text-[#D4D4D8] border border-[#DDD5C7] dark:border-[#3F3F46]">
              Not Available in This Release
            </span>
          </div>
          <p className="text-xs text-[#78716C] dark:text-[#A8A29E] leading-relaxed max-w-2xl">
            Luma currently operates strictly local-first with no external network connectors or third-party plugin runtime enabled.
          </p>
        </div>

        {/* Privacy-first notice */}
        <section
          aria-labelledby="integrations-status-heading"
          className="bg-white dark:bg-[#1E1C1A] border border-[#E5DFD3] dark:border-[#38332E] rounded-2xl p-6 space-y-3"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A] border border-[#E5DFD3] dark:border-[#3F3F46] flex items-center justify-center flex-shrink-0">
              <ShieldCheck className="w-5 h-5 text-[#78716C]" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h2
                id="integrations-status-heading"
                className="font-serif text-base font-bold text-[#1C1917] dark:text-[#F5F1EA]"
              >
                Zero External Data Transfers
              </h2>
              <p className="text-xs text-[#57534E] dark:text-[#A8A29E] leading-relaxed">
                No external credentials, background sync workers, or third-party API calls are active. All books, highlights, notes, flashcards, and research drafts stay on your machine.
              </p>
            </div>
          </div>
        </section>

        {/* Planned Capabilities */}
        <section aria-labelledby="planned-integrations-heading" className="space-y-4">
          <h2
            id="planned-integrations-heading"
            className="text-[10px] font-bold uppercase tracking-widest text-[#78716C] font-mono"
          >
            UNIMPLEMENTED INTEGRATIONS
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {PLANNED_INTEGRATIONS.map((item) => (
              <div
                key={item.name}
                className="bg-white dark:bg-[#1E1C1A] border border-[#E5DFD3] dark:border-[#38332E] rounded-2xl p-5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Plug className="w-4 h-4 text-[#78716C]" aria-hidden="true" />
                    <h3 className="font-serif text-sm font-bold text-[#1C1917] dark:text-[#F5F1EA]">
                      {item.name}
                    </h3>
                  </div>
                  <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-[#FAF7F2] dark:bg-[#27272A] text-[#78716C] border border-[#E5DFD3] dark:border-[#3F3F46]">
                    Unavailable
                  </span>
                </div>
                <p className="text-xs text-[#57534E] dark:text-[#A8A29E] leading-relaxed">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Footer */}
      <footer className="max-w-5xl mx-auto w-full pt-4 border-t border-[#E5DFD3] dark:border-[#332E2A] flex items-center justify-between text-[11px] text-[#78716C]">
        <span className="font-mono text-[10px] flex items-center gap-1.5">
          <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
          LUMA LOCAL-FIRST ARCHITECTURE — NO EXTERNAL PLUGINS ACTIVE
        </span>
      </footer>
    </div>
  );
};
