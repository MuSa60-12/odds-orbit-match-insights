import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/site/PageHeader";
import { Pricing } from "@/components/site/Pricing";
import { ToolCard } from "@/components/site/ToolCard";
import { pageHead, tools } from "@/data/site";

export const Route = createFileRoute("/vip")({
  head: () =>
    pageHead("VIP Üyelik Paketleri", "VIP üyelikle tüm oran analiz araçlarına sınırsız erişin."),
  component: Page,
});

function Page() {
  const vipTools = tools.filter((t) => t.tag === "VIP");
  return (
    <>
      <PageHeader
        eyebrow="VIP Üyelik"
        title="Verinin tamamına eriş."
        description="VIP üyeler bütün analiz araçlarını, oran hareketi bildirimlerini ve model tahminlerini sınırsız kullanır."
      />
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <Pricing />
      </section>
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
        <h2 className="font-display text-4xl font-bold text-foreground">VIP ile açılan araçlar</h2>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {vipTools.map((t) => (
            <ToolCard key={t.slug} tool={t} />
          ))}
        </div>
      </section>
    </>
  );
}
