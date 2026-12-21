import { createFileRoute } from "@tanstack/react-router";
import { CategoryPage } from "@/components/site/CategoryPage";
import { categoryHead } from "@/data/site";

export const Route = createFileRoute("/spor-toto")({
  head: () => categoryHead("spor-toto"),
  component: Page,
});

function Page() {
  return <CategoryPage slug="spor-toto" />;
}
