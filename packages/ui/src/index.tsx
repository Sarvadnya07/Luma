import React, { useEffect, useRef } from "react";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(", ");

export interface UseModalFocusTrapOptions {
  isOpen: boolean;
  containerRef: React.RefObject<HTMLElement | null>;
  onClose?: () => void;
  initialFocusRef?: React.RefObject<HTMLElement | null>;
  disableEscape?: boolean;
}

/**
 * Manages modal focus entry, Tab/Shift+Tab containment, Escape dismissal,
 * and focus restoration to the invoking element when the modal closes.
 */
export function useModalFocusTrap({
  isOpen,
  containerRef,
  onClose,
  initialFocusRef,
  disableEscape = false,
}: UseModalFocusTrapOptions): void {
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const timer = window.setTimeout(() => {
      const container = containerRef.current;
      if (!container) return;
      const target =
        initialFocusRef?.current ??
        container.querySelector<HTMLElement>(FOCUSABLE_SELECTOR) ??
        container;
      if (target && typeof target.focus === "function") {
        target.focus();
      }
    }, 0);

    const handleKeyDown = (e: KeyboardEvent) => {
      const container = containerRef.current;
      if (!container) return;

      if (e.key === "Escape" && !disableEscape) {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current?.();
        return;
      }

      if (e.key === "Tab") {
        const focusable = Array.from(
          container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        ).filter((el) => el.offsetParent !== null || el === document.activeElement);

        if (focusable.length === 0) {
          e.preventDefault();
          container.focus();
          return;
        }

        const first = focusable[0]!;
        const last = focusable[focusable.length - 1]!;
        const active = document.activeElement as HTMLElement | null;

        if (!active || !container.contains(active)) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
          return;
        }

        if (e.shiftKey && active === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown, true);

    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("keydown", handleKeyDown, true);
      const prev = previousFocusRef.current;
      if (prev && prev.isConnected && typeof prev.focus === "function") {
        prev.focus();
      }
      previousFocusRef.current = null;
    };
  }, [isOpen, containerRef, initialFocusRef, disableEscape]);
}

export function cn(...inputs: (string | undefined | null | false)[]) {
  return twMerge(clsx(inputs));
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger";
  size?: "xs" | "sm" | "md" | "lg";
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", type = "button", children, ...props }, ref) => {
    const base =
      "inline-flex items-center justify-center font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-400/60 disabled:opacity-50 disabled:pointer-events-none select-none";
    const variants = {
      primary:
        "bg-[#18181B] hover:bg-[#27272A] active:bg-[#09090B] text-white dark:bg-[#F2C14E] dark:text-[#141312] dark:hover:bg-[#FFD66E] shadow-sm border border-black/80 dark:border-transparent rounded-lg",
      secondary:
        "bg-[#EFEAE1] hover:bg-[#E5DFD4] text-[#1C1917] dark:bg-[#27272A] dark:hover:bg-[#3F3F46] dark:text-[#F5F1EA] border border-[#18181B]/15 dark:border-white/15 shadow-2xs rounded-lg",
      outline:
        "bg-transparent hover:bg-[#EFEAE1] text-[#1C1917] dark:hover:bg-[#27272A] dark:text-[#F5F1EA] border border-[#18181B]/20 dark:border-white/20 shadow-2xs rounded-lg",
      ghost:
        "hover:bg-[#EFEAE1] text-[#57534E] hover:text-[#1C1917] dark:hover:bg-[#27272A] dark:text-[#A8A29E] dark:hover:text-[#F5F1EA] rounded-lg",
      danger:
        "bg-rose-600 hover:bg-rose-700 text-white border border-rose-700 shadow-sm rounded-lg",
    };
    const sizes = {
      xs: "px-2 py-1 text-[11px]",
      sm: "px-3 py-1.5 text-xs",
      md: "px-4 py-2 text-sm",
      lg: "px-5 py-2.5 text-base",
    };

    return (
      <button
        ref={ref}
        type={type}
        className={cn(base, variants[variant], sizes[size], className)}
        {...props}
      >
        {children}
      </button>
    );
  }
);
Button.displayName = "Button";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "stone" | "success" | "warning" | "error";
}

export const Badge: React.FC<BadgeProps> = ({
  className,
  variant = "default",
  children,
  ...props
}) => {
  const variants = {
    default: "bg-[#EFEAE1] text-[#57534E] border-[#18181B]/15 dark:bg-[#27272A] dark:text-[#D4D4D8] dark:border-white/15 shadow-2xs",
    stone: "bg-[#E5DFD4] text-[#292524] border-[#18181B]/20 dark:bg-[#3F3F46] dark:text-[#F5F1EA] dark:border-white/20 shadow-2xs",
    success: "bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800 shadow-2xs",
    warning: "bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800 shadow-2xs",
    error: "bg-rose-50 text-rose-700 border-rose-300 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800 shadow-2xs",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium border font-mono tracking-tight",
        variants[variant],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
};

export * from "./LumaLogo";
