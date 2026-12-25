import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

const KEY = "oranradar.apiKey";

/** Bu cihazda erişim anahtarı yoksa her sayfanın üstünde giriş kutusu gösterir. */
export function KeyBanner() {
  const [missing, setMissing] = useState(false);
  const [draft, setDraft] = useState("");

  useEffect(() => {
    try {
      setMissing(!localStorage.getItem(KEY));
    } catch {
      setMissing(false);
    }
  }, []);

  if (!missing) return null;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!draft.trim()) return;
        localStorage.setItem(KEY, draft.trim());
        window.location.reload();
      }}
      className="flex flex-wrap items-center gap-2 border-b border-border bg-card px-4 py-3"
    >
      <p className="text-sm text-foreground">
        Gerçek veriler için erişim anahtarını bir kez girin.
      </p>
      <input
        type="password"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        aria-label="Erişim anahtarı"
        placeholder="Erişim anahtarı"
        className="rounded-md border border-border bg-background px-3 py-2 text-foreground"
      />
      <Button type="submit" disabled={!draft.trim()}>
        Kaydet
      </Button>
    </form>
  );
}
