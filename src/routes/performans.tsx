import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/site/PageHeader";
import { StormHub } from "@/components/site/StormHub";
import { pageHead } from "@/data/site";

export const Route = createFileRoute("/performans")({
  head: () =>
    pageHead(
      "Performans",
      "Storm, Gemini ve EVREN tahminlerinin gerçek sonuçları: başarı oranı, kâr / zarar ve piyasa favorisiyle kıyas.",
    ),
  component: Page,
});

function Page() {
  return (
    <>
      <PageHeader
        eyebrow="Tahminler"
        title="Yapay Zeka"
        description="Maç başlamadan kaydedilen tahminler gerçekte nasıl sonuçlandı?"
      />
      <section className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6">
        <StormHub initial="Karne" />
      </section>
    </>
  );
}
