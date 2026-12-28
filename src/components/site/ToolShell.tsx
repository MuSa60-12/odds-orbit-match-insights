import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/site/PageHeader";
import { ToolCard } from "@/components/site/ToolCard";
import { getCategory, getTool, toolsOf } from "@/data/site";

/** Çalışan araç sayfalarının ortak çerçevesi: başlık, kategoriye dönüş ve ilgili araçlar. */
export function ToolShell({ slug, children }: { slug: string; children: ReactNode }) {
  const tool = getTool(slug);
  if (!tool) return null;
  const category = getCategory(tool.category);
  const related = toolsOf(tool.category).filter((t) => t.slug !== tool.slug);
  return (
    <>
      <PageHeader eyebrow={category.title} title={tool.title} description={tool.description}>
        <Button asChild variant="outline">
          <Link to={category.path}>← {category.title}</Link>
        </Button>
      </PageHeader>

      <div className="mx-auto grid w-full max-w-6xl gap-6 px-4 py-12 sm:px-6">{children}</div>

      {related.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
          <h2 className="font-display text-3xl font-bold text-foreground">
            {category.title} bölümündeki diğer araçlar
          </h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((t) => (
              <ToolCard key={t.slug} tool={t} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
