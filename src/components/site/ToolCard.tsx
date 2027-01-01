import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { SOON, type Tool } from "@/data/site";

export function ToolCard({ tool }: { tool: Tool }) {
  const Icon = tool.icon;
  return (
    <Link
      to="/araclar/$slug"
      params={{ slug: tool.slug }}
      className="group relative flex flex-col rounded-xl border bg-card p-5 transition-all hover:-translate-y-0.5 hover:border-primary/60 hover:shadow-glow focus-visible:outline-2 focus-visible:outline-ring"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="flex size-11 items-center justify-center rounded-lg bg-primary/12 text-brand">
          <Icon className="size-5" />
        </span>
        {SOON.has(tool.slug) && (
          <span className="rounded-full border border-border px-2 py-0.5 text-xs font-bold text-muted-foreground">
            Yakında
          </span>
        )}
      </div>
      <h3 className="mt-4 text-base font-bold text-card-foreground">{tool.title}</h3>
      <p className="mt-1.5 flex-1 text-sm leading-relaxed text-muted-foreground">
        {tool.description}
      </p>
      <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand">
        {SOON.has(tool.slug) ? "İncele" : "Aracı aç"}
        <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
      </span>
    </Link>
  );
}
