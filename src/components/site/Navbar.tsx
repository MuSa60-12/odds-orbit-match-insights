import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronDown, Crown, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { categories, toolsOf, type CategorySlug } from "@/data/site";
import { cn } from "@/lib/utils";
import { AnalysisTable } from "./AnalysisTable";
import { Logo } from "./Logo";
import { SearchDialog } from "./SearchDialog";
import { TagBadge } from "./TagBadge";
import { ThemeToggle } from "./ThemeToggle";

export function Navbar() {
  const [open, setOpen] = useState<CategorySlug | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const active = categories.find((c) => c.slug === open);
  const close = () => setOpen(null);

  return (
    <header
      className="sticky top-0 z-50 border-b bg-background/85 backdrop-blur-md"
      onMouseLeave={close}
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
    >
      <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-3 px-4 sm:px-6">
        <Logo onClick={close} />

        <nav
          aria-label="Ana menü"
          className="hidden h-full min-w-0 flex-1 items-center justify-center xl:flex"
        >
          {categories.map((c) => (
            <Link
              key={c.slug}
              to={c.path}
              onMouseEnter={() => setOpen(c.slug)}
              onFocus={() => setOpen(c.slug)}
              onClick={close}
              aria-expanded={open === c.slug}
              className={cn(
                "flex h-full items-center gap-0.5 whitespace-nowrap border-b-2 border-transparent px-2 text-[13px] font-semibold text-muted-foreground transition-colors hover:text-foreground",
                open === c.slug && "border-primary text-foreground",
              )}
              activeProps={{ className: "text-brand" }}
            >
              {c.title}
              <ChevronDown
                className={cn("size-3 transition-transform", open === c.slug && "rotate-180")}
              />
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-1 xl:ml-0">
          <SearchDialog />
          <ThemeToggle />
          <AnalysisTable />
          <Button asChild size="sm" variant="ghost" className="hidden font-semibold sm:inline-flex">
            <Link to="/giris" onClick={close}>
              Giriş
            </Link>
          </Button>
          <Button asChild size="sm" variant="outline" className="hidden font-semibold sm:inline-flex">
            <Link to="/kayit" onClick={close}>
              Kayıt Ol
            </Link>
          </Button>
          <Button asChild size="sm" className="ml-1 font-bold">
            <Link to="/vip" onClick={close}>
              <Crown /> VIP Ol
            </Link>
          </Button>

          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="xl:hidden" aria-label="Menüyü aç">
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-80 overflow-y-auto">
              <SheetHeader>
                <SheetTitle className="font-display text-2xl uppercase">Menü</SheetTitle>
              </SheetHeader>
              <nav aria-label="Mobil menü" className="flex flex-col gap-1 px-4 pb-6">
                {categories.map((c) => (
                  <Link
                    key={c.slug}
                    to={c.path}
                    onClick={() => setMobileOpen(false)}
                    className="rounded-md px-3 py-2.5 text-sm font-semibold text-foreground hover:bg-accent"
                    activeProps={{ className: "text-brand" }}
                  >
                    {c.title}
                  </Link>
                ))}
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <Button asChild variant="outline">
                    <Link to="/giris" onClick={() => setMobileOpen(false)}>
                      Giriş
                    </Link>
                  </Button>
                  <Button asChild variant="outline">
                    <Link to="/kayit" onClick={() => setMobileOpen(false)}>
                      Kayıt Ol
                    </Link>
                  </Button>
                </div>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>

      {active && (
        <div className="absolute inset-x-0 top-full hidden border-b bg-popover text-popover-foreground shadow-2xl xl:block">
          <div className="mx-auto grid max-w-[1440px] grid-cols-[280px_minmax(0,1fr)] gap-10 px-6 py-8">
            <div>
              <p className="font-display text-3xl font-bold uppercase tracking-wide text-brand">
                {active.title}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {active.description}
              </p>
              <Link
                to={active.path}
                onClick={close}
                className="mt-4 inline-block text-sm font-semibold text-foreground hover:text-brand"
              >
                Tümünü gör →
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {toolsOf(active.slug).map((t) => (
                <Link
                  key={t.slug}
                  to="/araclar/$slug"
                  params={{ slug: t.slug }}
                  onClick={close}
                  className="flex items-start gap-3 rounded-lg p-3 transition-colors hover:bg-accent"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/12 text-brand">
                    <t.icon className="size-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-sm font-bold">{t.title}</span>
                      <TagBadge tag={t.tag} />
                    </span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                      {t.description}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
