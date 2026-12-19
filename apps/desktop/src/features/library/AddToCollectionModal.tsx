import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { X, Check, FolderPlus, Tag as TagIcon } from "lucide-react";
import { Collection, Tag } from "@luma/shared-types";

export interface AddToCollectionModalProps {
  isOpen: boolean;
  bookTitle: string;
  collections: Collection[];
  /** Collection ids the current book belongs to. */
  bookCollectionIds: string[];
  tags: Tag[];
  /** Tag ids the current book has. */
  bookTagIds: string[];
  onToggleCollection: (collectionId: string, isMember: boolean) => void;
  onToggleTag: (tagId: string, isMember: boolean) => void;
  onCreateCollection: () => void;
  onClose: () => void;
}

export const AddToCollectionModal: React.FC<AddToCollectionModalProps> = ({
  isOpen,
  bookTitle,
  collections,
  bookCollectionIds,
  tags,
  bookTagIds,
  onToggleCollection,
  onToggleTag,
  onCreateCollection,
  onClose,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const rowClass = (isMember: boolean) =>
    `w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left text-xs transition-colors ${
      isMember
        ? "bg-[#E4DED3] text-[#1C1917] font-medium dark:bg-[#38332B] dark:text-[#F5F1EA]"
        : "text-[#57534E] hover:bg-[#EFEAE1] dark:text-[#C7BEB2] dark:hover:bg-[#2A2622]"
    }`;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Add ${bookTitle} to a collection or tag`}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl border border-[#DDD5C7] bg-[#FAF7F2] p-5 shadow-xl dark:border-[#3B3630] dark:bg-[#1E1B18]"
      >
        <div className="flex items-center justify-between pb-3">
          <h2 className="font-serif text-base font-bold text-[#1C1917] dark:text-[#F5F1EA]">
            Add to collection or tag
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-md p-1 text-[#78716C] hover:bg-[#EFEAE1] hover:text-[#18181B] dark:text-[#A8A29E] dark:hover:bg-[#2A2622] dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="pb-3 text-xs text-[#78716C] dark:text-[#B8AEA2]">{bookTitle}</p>

        <div className="max-h-[55vh] space-y-4 overflow-y-auto pr-1">
          <section aria-label="Collections" className="space-y-1">
            <div className="flex items-center gap-1.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#8C8275] dark:text-[#B8AEA2]">
              <FolderPlus className="h-3 w-3" />
              <span>Collections</span>
            </div>
            {collections.length === 0 && (
              <p className="px-1 text-xs text-[#78716C] dark:text-[#A8A29E]">No collections yet.</p>
            )}
            {collections.map((collection) => {
              const isMember = bookCollectionIds.includes(collection.id);
              return (
                <button
                  key={collection.id}
                  type="button"
                  aria-pressed={isMember}
                  onClick={() => onToggleCollection(collection.id, isMember)}
                  className={rowClass(isMember)}
                >
                  <span className="truncate">{collection.name}</span>
                  <Check
                    className={`h-3.5 w-3.5 flex-shrink-0 ${isMember ? "opacity-100" : "opacity-0"}`}
                  />
                </button>
              );
            })}
            <button
              type="button"
              onClick={onCreateCollection}
              className="w-full rounded-lg px-3 py-2 text-left text-xs text-[#78716C] hover:bg-[#EFEAE1] hover:text-[#18181B] dark:text-[#A8A29E] dark:hover:bg-[#2A2622] dark:hover:text-white"
            >
              + New Collection
            </button>
          </section>

          <section aria-label="Tags" className="space-y-1">
            <div className="flex items-center gap-1.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#8C8275] dark:text-[#B8AEA2]">
              <TagIcon className="h-3 w-3" />
              <span>Tags</span>
            </div>
            {tags.length === 0 && (
              <p className="px-1 text-xs text-[#78716C] dark:text-[#A8A29E]">No tags yet.</p>
            )}
            {tags.map((tag) => {
              const isMember = bookTagIds.includes(tag.id);
              return (
                <button
                  key={tag.id}
                  type="button"
                  aria-pressed={isMember}
                  onClick={() => onToggleTag(tag.id, isMember)}
                  className={rowClass(isMember)}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 flex-shrink-0 rounded-full"
                      style={{ backgroundColor: tag.color_hex ?? undefined }}
                    />
                    <span className="truncate">{tag.name}</span>
                  </span>
                  <Check
                    className={`h-3.5 w-3.5 flex-shrink-0 ${isMember ? "opacity-100" : "opacity-0"}`}
                  />
                </button>
              );
            })}
          </section>
        </div>
      </div>
    </div>,
    document.body
  );
};
