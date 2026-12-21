import { createFileRoute, redirect } from "@tanstack/react-router";

// Menüdeki "Performans" aracı Performans sayfasına gider.
export const Route = createFileRoute("/araclar/tahmin-performansi")({
  beforeLoad: () => {
    throw redirect({ to: "/performans" });
  },
});
