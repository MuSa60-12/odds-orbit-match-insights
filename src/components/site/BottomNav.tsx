import { Link, useRouterState } from "@tanstack/react-router";
import { BarChart3, Brain, CalendarDays, Database } from "lucide-react";
import { useEffect, useState } from "react";

const items = [
  { to: "/bulten", label: "Bülten", icon: CalendarDays },
  { to: "/oran-analizi", label: "Oran Analizi", icon: BarChart3 },
  { to: "/araclar/$slug", label: "Yapay Zeka", icon: Brain },
  { to: "/veri", label: "Veri", icon: Database },
] as const;

export function BottomNav() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  // SPA kabuğu "/" için önceden üretilir; etkin sekme menü yalnızca tarayıcıda çizilir.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;
  const isActive = (to: string) =>
    (to === "/araclar/$slug" ? path === "/araclar/model-tahminleri" : path === to);

  return (
    <nav
      aria-label="Alt menü"
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-border bg-background pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      {items.map(({ to, label, icon: Icon }) => (
        <Link
          key={label}
          to={to}
          params={to === "/araclar/$slug" ? { slug: "model-tahminleri" } : {}}
          activeOptions={{ exact: true }}
          aria-current={isActive(to) ? "page" : undefined}
          className={`flex h-16 flex-col items-center justify-center gap-1 text-xs font-bold ${
            isActive(to) ? "text-primary" : "text-muted-foreground"
          }`}
        >
          <Icon className="size-5" aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  );
}
