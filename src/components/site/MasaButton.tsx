import { Check, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAnalysisTable } from "@/hooks/use-analysis-table";
import type { TableItem } from "@/lib/analysis-table";

/** Seçimi Analiz Masam'a ekler ya da çıkarır. */
export function MasaButton({ item }: { item: TableItem }) {
  const { has, toggle } = useAnalysisTable();
  const added = has(item.id);
  const name = `${item.home} – ${item.away} ${item.market}`;
  return (
    <Button
      type="button"
      size="sm"
      variant={added ? "default" : "outline"}
      aria-pressed={added}
      aria-label={added ? `${name} masadan çıkar` : `${name} masaya ekle`}
      onClick={() => {
        toggle(item);
        toast(added ? `${name} masadan çıkarıldı` : `${name} Analiz Masam'a eklendi`);
      }}
      className="w-24 font-bold"
    >
      {added ? <Check /> : <Plus />} {added ? "MASADA" : "MASA"}
    </Button>
  );
}
