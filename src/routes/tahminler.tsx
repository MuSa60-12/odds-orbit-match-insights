import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/site/PageHeader";
import { StormHub } from "@/components/site/StormHub";
import { categoryHead } from "@/data/site";

export const Route = createFileRoute("/tahminler")({
  head: () => categoryHead("tahminler"),
  component: Page,
});

function Page() {
  return (
    <>
      <PageHeader
        eyebrow="Tahminler"
        title="Yapay Zeka"
        description="Storm seçimleri, karne ve pazar bazında lider tek yerde."
      />
      <section className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6">
        <StormHub />
      </section>
    </>
  );
}
