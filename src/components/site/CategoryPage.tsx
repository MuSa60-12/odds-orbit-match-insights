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
      </section>
    </>
  );
}
