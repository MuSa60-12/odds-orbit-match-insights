import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";

export function PageHeader({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <section className="hero-backdrop border-b">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 md:py-20">
        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          <Link to="/" className="hover:text-foreground">
            Ana Sayfa
          </Link>{" "}
          / <span className="text-brand">{eyebrow}</span>
        </p>
        <h1 className="mt-4 max-w-3xl font-display text-4xl font-bold leading-[1.05] text-foreground sm:text-6xl">
          {title}
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
          {description}
        </p>
        {children && <div className="mt-8 flex flex-wrap gap-3">{children}</div>}
      </div>
    </section>
  );
}
