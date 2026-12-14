"use client";

import Link from "next/link";
import React from "react";
import { useLocale } from "@/lib/i18n/I18nProvider";
import { localizePath } from "@/lib/i18n/routing";

export type IconButtonProps = {
  icon: React.ReactNode;
  active?: boolean;
  onClick?: () => void;
  ariaLabel?: string;
  className?: string;
  href?: string;
  disabled?: boolean;
  type?: "button" | "submit" | "reset";
};

// The round 40px control of the header; also for buttons that can't be an IconButton (a sheet's trigger).
export const iconButtonClass =
  "relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-tone-white/10 text-tone-200/80 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-300/70 focus-visible:ring-offset-2 focus-visible:ring-offset-tone-950";

export function IconButton({
  icon,
  active = false,
  onClick,
  ariaLabel,
  className = "",
  href,
  disabled = false,
  type = "button",
}: IconButtonProps) {
  const locale = useLocale();
  const stateClasses = active
    ? "bg-emerald-400/20 text-accent-100"
    : "bg-transparent hover:bg-tone-white/5 hover:text-tone-100";
  const disabledClasses = disabled ? "pointer-events-none opacity-60" : "cursor-pointer";
  const combinedClasses = `${iconButtonClass} ${stateClasses} ${disabledClasses} ${className}`;

  if (href) {
    const localizedHref = href.startsWith("/") ? localizePath(href, locale) : href;
    return (
      <Link href={localizedHref} aria-label={ariaLabel} className={combinedClasses}>
        {icon}
      </Link>
    );
  }

  return (
    <button
      type={type}
      onClick={onClick}
      aria-label={ariaLabel}
      aria-pressed={active}
      disabled={disabled}
      className={combinedClasses}
    >
      {icon}
    </button>
  );
}

export default IconButton;
