import { createFileRoute } from "@tanstack/react-router";
import { CategoryPage } from "@/components/site/CategoryPage";
import { categoryHead } from "@/data/site";

export const Route = createFileRoute("/oran-analizi")({
  head: () => categoryHead("oran-analizi"),
  component: Page,
});

function Page() {
  return <CategoryPage slug="oran-analizi" />;
}
