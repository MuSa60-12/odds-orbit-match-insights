import { createFileRoute } from "@tanstack/react-router";
import { CategoryPage } from "@/components/site/CategoryPage";
import { categoryHead } from "@/data/site";

export const Route = createFileRoute("/brans-analizleri")({
  head: () => categoryHead("brans-analizleri"),
  component: Page,
});

function Page() {
  return <CategoryPage slug="brans-analizleri" />;
}
