import { createFileRoute, Link, notFound, type ErrorComponentProps } from "@tanstack/react-router";
import { Crown, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OddsMovers } from "@/components/site/OddsMovers";
import { PageHeader } from "@/components/site/PageHeader";
import { TagBadge } from "@/components/site/TagBadge";
import { ToolCard } from "@/components/site/ToolCard";
import { BRAND, getCategory, getTool, toolsOf } from "@/data/site";

export const Route = createFileRoute("/araclar/$slug")({
  loader: ({ params }) => {
    const tool = getTool(params.slug);
    if (!tool) throw notFound();
    return { title: tool.title, description: tool.description };
  },
  head: ({ loaderData }) => {
    if (!loaderData) {
      return { meta: [{ title: `Araç bulunamadı | ${BRAND}` }, { name: "robots", content: "noindex" }] };
    }
    const title = `${loaderData.title} | ${BRAND}`;
    return {
      meta: [
        { title },
        { name: "description", content: loaderData.description },
        { property: "og:title", content: title },
        { property: "og:description", content: loaderData.description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  component: Page,
  notFoundComponent: Missing,
  errorComponent: Failed,
});

function Missing() {
  return (
    <div className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center px-4 py-24 text-center">
      <h1 className="font-display text-5xl font-bold text-foreground">Araç bulunamadı</h1>
      <p className="mt-3 text-sm text-muted-foreground">Aradığınız analiz aracı mevcut değil.</p>
      <Button asChild className="mt-6">
        <Link to="/akilli-araclar">Tüm araçlara dön</Link>
      </Button>
    </div>
  );
}

function Failed({ error }: ErrorComponentProps) {
  console.error(error);
  return (
    <div className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center px-4 py-24 text-center">
      <h1 className="font-display text-5xl font-bold text-foreground">Sayfa yüklenemedi</h1>
      <Button asChild className="mt-6">
        <Link to="/">Ana sayfaya dön</Link>
      </Button>
    </div>
  );
}

function Page() {
  const { slug } = Route.useParams();
  const tool = getTool(slug);
  if (!tool) return <Missing />;
  const category = getCategory(tool.category);
  const vip = tool.tag === "VIP";
  const related = toolsOf(tool.category).filter((t) => t.slug !== tool.slug);

  return (
    <>
      <PageHeader eyebrow={category.title} title={tool.title} description={tool.description}>
        <TagBadge tag={tool.tag} className="self-center px-3 py-1 text-xs" />
        <Button asChild variant="outline">
          <Link to={category.path}>← {category.title}</Link>
        </Button>
      </PageHeader>

      <section className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
        <p className="mb-4 text-xs font-bold uppercase tracking-widest text-muted-foreground">
          Örnek görünüm
        </p>
        <div className="relative">
          <div className={vip ? "pointer-events-none select-none blur-sm" : ""} aria-hidden={vip}>
            <OddsMovers live={!vip} />
          </div>
          {vip && (
            <div className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl bg-background/70 p-6 text-center">
              <span className="flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <Lock className="size-6" />
              </span>
              <h2 className="mt-4 font-display text-3xl font-bold text-foreground">
                Bu araç VIP üyelere özel
              </h2>
              <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                VIP üyelikle {tool.title} ve diğer tüm gelişmiş analizlere erişin.
              </p>
              <Button asChild size="lg" className="mt-5 font-bold uppercase tracking-wide">
                <Link to="/vip">
                  <Crown /> VIP Ol
                </Link>
              </Button>
            </div>
          )}
        </div>
      </section>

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
