import { Link } from "@tanstack/react-router";
import { BRAND } from "@/data/site";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="var(--primary)" />
      <path
        d="M7 21l6-6 4 4 8-9"
        fill="none"
        stroke="var(--primary-foreground)"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="25" cy="10" r="2.4" fill="var(--primary-foreground)" />
    </svg>
  );
}

export function Logo({ onClick }: { onClick?: () => void }) {
  return (
    <Link
      to="/"
      {...(onClick ? { onClick } : {})}
      className="flex shrink-0 items-center gap-2"
      aria-label={`${BRAND} ana sayfa`}
    >
      <LogoMark className="size-8" />
      <span className="font-display text-lg font-bold uppercase tracking-wide text-foreground min-[380px]:text-xl sm:text-2xl">
        Oran<span className="text-brand">Radar</span>
      </span>
    </Link>
  );
}
