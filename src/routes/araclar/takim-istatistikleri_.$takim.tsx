import { createFileRoute, redirect } from "@tanstack/react-router";

// Takım sayfası liste sayfasının içinde açılır; eski örnek bağlantılar oraya gider.
export const Route = createFileRoute("/araclar/takim-istatistikleri_/$takim")({
  beforeLoad: () => {
    throw redirect({ to: "/araclar/takim-istatistikleri", search: {} });
  },
});
