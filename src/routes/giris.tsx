import { createFileRoute } from "@tanstack/react-router";
import { AuthForm } from "@/components/site/AuthForm";
import { pageHead } from "@/data/site";

export const Route = createFileRoute("/giris")({
  head: () => pageHead("Giriş", "OranRadar hesabınıza giriş yapın."),
  component: Page,
});

function Page() {
  return <AuthForm mode="giris" />;
}
