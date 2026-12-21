import { createFileRoute } from "@tanstack/react-router";
import { AuthForm } from "@/components/site/AuthForm";
import { pageHead } from "@/data/site";

export const Route = createFileRoute("/kayit")({
  head: () => pageHead("Kayıt Ol", "Ücretsiz OranRadar hesabı oluşturun ve analiz araçlarını kullanmaya başlayın."),
  component: Page,
});

function Page() {
  return <AuthForm mode="kayit" />;
}
