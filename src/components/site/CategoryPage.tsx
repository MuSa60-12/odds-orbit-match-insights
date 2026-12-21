import { Link } from "@tanstack/react-router";
import { Crown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getCategory, toolsOf, type CategorySlug } from "@/data/site";
import { PageHeader } from "./PageHeader";
import { ToolCard } from "./ToolCard";

export function CategoryPage({ slug }: { slug: CategorySlug }) {
  const category = getCategory(slug);
  const list = toolsOf(slug);
  return (
    <>
      <PageHeader eyebrow={category.title} title={category.title} description={category.description} />
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {list.map((t) => (
            <ToolCard key={t.slug} tool={t} />
          ))}
        </div>
        <div className="mt-12 grid grid-cols-1 items-center gap-5 rounded-2xl border bg-card p-7 sm:grid-cols-[minmax(0,1fr)_auto]">
          <div className="min-w-0">
            <h2 className="font-display text-3xl font-bold text-card-foreground">
              Tüm araçların kilidini açın
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              VIP üyelikle bu bölümdeki bütün analizlere sınırsız erişin.
            </p>
          </div>
          <Button asChild size="lg" className="font-bold uppercase tracking-wide">
            <Link to="/vip">
              <Crown /> VIP Ol
            </Link>
          </Button>
        </div>
      </section>
    </>
  );
}
