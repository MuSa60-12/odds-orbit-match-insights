import { createFileRoute } from "@tanstack/react-router";
import { CategoryPage } from "@/components/site/CategoryPage";
import { categoryHead } from "@/data/site";

export const Route = createFileRoute("/istatistik-maclar")({
  head: () => categoryHead("istatistik-maclar"),
  component: Page,
});

function Page() {
  return <CategoryPage slug="istatistik-maclar" />;
}
