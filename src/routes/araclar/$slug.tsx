import {
  createFileRoute,
  Link,
  notFound,
  redirect,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { OddsMovers } from "@/components/site/OddsMovers";
import { PageHeader } from "@/components/site/PageHeader";
import { OpenCloseList } from "@/components/site/OpenCloseList";
import { StandingsPanel } from "@/components/site/StandingsPanel";
import { StormHub } from "@/components/site/StormHub";
import { ToolCard } from "@/components/site/ToolCard";
import { BRAND, getCategory, getTool, toolsOf } from "@/data/site";

export const Route = createFileRoute("/araclar/$slug")({
  loader: ({ params }) => {
    if (params.slug === "gunun-tahminleri") throw redirect({ to: "/tahminler" });
    const tool = getTool(params.slug);
    if (!tool) throw notFound();
    return { title: tool.title, description: tool.description };
  },
  head: ({ loaderData }) => {
    if (!loaderData) {
      return {
        meta: [{ title: `Araç bulunamadı | ${BRAND}` }, { name: "robots", content: "noindex" }],
      };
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
  const related = toolsOf(tool.category).filter((t) => t.slug !== tool.slug);

  return (
    <>
      <PageHeader eyebrow={category.title} title={tool.title} description={tool.description}>
        <Button asChild variant="outline">
          <Link to={category.path}>← {category.title}</Link>
        </Button>
      </PageHeader>

      <section className="mx-auto w-full max-w-4xl px-4 py-14 sm:px-6">
        {tool.slug === "model-tahminleri" ? (
          <StormHub />
        ) : tool.slug === "puan-durumlari" ? (
          <StandingsPanel />
        ) : tool.slug === "acilis-kapanis" ? (
          <OpenCloseList />
        ) : (
          <>
            <p className="mb-4 text-xs font-bold uppercase tracking-widest text-muted-foreground">
              Yakında. Şimdilik güncel oran hareketleri:
            </p>
            <OddsMovers />
          </>
        )}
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
