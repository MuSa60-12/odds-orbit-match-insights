import { createFileRoute, redirect } from "@tanstack/react-router";

// Skor Analizi ile birleştirildi; eski bağlantılar oraya gider.
export const Route = createFileRoute("/araclar/benzer-oranli-maclar")({
  beforeLoad: ({ search }) => {
    throw redirect({ to: "/araclar/skor-analiz", search });
  },
});
