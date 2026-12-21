import { createFileRoute } from "@tanstack/react-router";
import { CategoryPage } from "@/components/site/CategoryPage";
import { categoryHead } from "@/data/site";

export const Route = createFileRoute("/akilli-araclar")({
  head: () => categoryHead("akilli-araclar"),
  component: Page,
});

function Page() {
  return <CategoryPage slug="akilli-araclar" />;
}
