import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { categories, SOON, tools } from "@/data/site";

export function SearchDialog() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  return (
    <>
      <Button variant="ghost" size="icon" onClick={() => setOpen(true)} aria-label="Ara">
        <Search />
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput placeholder="Araç veya bölüm ara…" />
        <CommandList>
          <CommandEmpty>Sonuç bulunamadı.</CommandEmpty>
          <CommandGroup heading="Bölümler">
            {categories.map((c) => (
              <CommandItem
                key={c.slug}
                value={c.title}
                onSelect={() => {
                  setOpen(false);
                  void navigate({ to: c.path });
                }}
              >
                {c.title}
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup heading="Araçlar">
            {tools.map((t) => (
              <CommandItem
                key={t.slug}
                value={t.title}
                onSelect={() => {
                  setOpen(false);
                  void navigate({ to: "/araclar/$slug", params: { slug: t.slug } });
                }}
              >
                <t.icon />
                <span className="flex-1">{t.title}</span>
                {SOON.has(t.slug) && <span className="text-xs text-muted-foreground">Yakında</span>}
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  );
}
