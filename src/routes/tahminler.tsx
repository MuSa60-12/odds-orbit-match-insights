import { createFileRoute } from "@tanstack/react-router";
import { CategoryPage } from "@/components/site/CategoryPage";
import { categoryHead } from "@/data/site";

export const Route = createFileRoute("/tahminler")({
  head: () => categoryHead("tahminler"),
  component: Page,
});

function Page() {
  return <CategoryPage slug="tahminler" />;
}
