import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, BarChart3, Crown, MousePointerClick, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OddsMovers } from "@/components/site/OddsMovers";
import { Pricing } from "@/components/site/Pricing";
import { ToolCard } from "@/components/site/ToolCard";
import { BRAND, featuredTools, stats } from "@/data/site";

const title = `${BRAND} | Spor İstatistikleri ve Oran Analiz Platformu`;
const description =
  "192.000'den fazla maçın oran verisiyle bir oranın geçmişte nasıl sonuçlandığını görün. Oran analizi, akıllı araçlar ve tahminler.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const steps = [
  {
    icon: Search,
    title: "Maçını veya oranını seç",
    text: "Bültenden bir maç seçin ya da merak ettiğiniz oranı doğrudan girin.",
  },
  {
    icon: BarChart3,
    title: "Geçmiş sonuçları incele",
    text: "Aynı oranla oynanmış binlerce maçın gerçekte nasıl bittiğini görün.",
  },
  {
    icon: MousePointerClick,
    title: "Veriyle karar ver",
    text: "Oran hareketlerini ve tutma yüzdelerini karşılaştırıp kendi kararınızı verin.",
  },
];

function Index() {
  return (
    <>
      <section className="hero-backdrop border-b">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:py-24">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-semibold text-muted-foreground">
              <span className="size-1.5 rounded-full bg-primary" />
              Spor istatistik ve oran analiz platformu
            </p>
            <h1 className="mt-6 font-display text-5xl font-bold leading-[0.98] tracking-tight text-foreground sm:text-7xl">
              Oranları Sadece Görme.{" "}
              <span className="text-brand">Geçmişte Nasıl Sonuçlandığını Gör.</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Bir oranın yalnızca rakam olmadığını biliyoruz. {BRAND}, aynı oranla oynanmış geçmiş
              maçları tarar; açılıştan bugüne nasıl değiştiğini ve gerçekte ne sıklıkla tuttuğunu
              önünüze koyar.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button
                asChild
                size="lg"
                className="h-12 px-6 font-bold uppercase tracking-wide shadow-glow"
              >
                <Link to="/oran-analizi">
                  Oran Analizine Başla <ArrowRight />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="h-12 px-6 font-bold uppercase tracking-wide"
              >
                <Link to="/performans">Gerçek Performansı Gör</Link>
              </Button>
            </div>
            <dl className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {stats.map((s) => (
                <div key={s.label} className="rounded-xl border bg-card px-4 py-4">
                  <dd className="font-display text-3xl font-bold text-brand">{s.value}</dd>
                  <dt className="mt-0.5 text-xs font-medium text-muted-foreground">{s.label}</dt>
                </div>
              ))}
            </dl>
          </div>
          <div className="min-w-0">
            <OddsMovers />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-widest text-brand">Analiz Araçları</p>
            <h2 className="mt-2 font-display text-4xl font-bold text-foreground sm:text-5xl">
              Karar vermeden önce veriye bak
            </h2>
          </div>
          <Button asChild variant="outline">
            <Link to="/akilli-araclar">
              Tüm araçlar <ArrowRight />
            </Link>
          </Button>
        </div>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {featuredTools.map((t) => (
            <ToolCard key={t.slug} tool={t} />
          ))}
        </div>
      </section>

      <section className="border-y bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
          <p className="text-xs font-bold uppercase tracking-widest text-brand">3 Adımda</p>
          <h2 className="mt-2 font-display text-4xl font-bold text-foreground sm:text-5xl">
            Nasıl Çalışır
          </h2>
          <ol className="mt-10 grid gap-5 md:grid-cols-3">
            {steps.map((s, i) => (
              <li key={s.title} className="relative rounded-2xl border bg-background p-7">
                <span className="absolute right-6 top-4 font-display text-7xl font-bold text-foreground/8">
                  {i + 1}
                </span>
                <span className="flex size-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                  <s.icon className="size-6" />
                </span>
                <h3 className="mt-5 text-lg font-bold text-foreground">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-brand">
            <Crown className="size-3.5" /> VIP Üyelik
          </p>
          <h2 className="mt-2 font-display text-4xl font-bold text-foreground sm:text-5xl">
            Size uygun paketi seçin
          </h2>
          <p className="mt-3 text-muted-foreground">
            Ücretsiz araçlarla başlayın, hazır olduğunuzda tüm analizlerin kilidini açın.
          </p>
        </div>
        <div className="mt-14">
          <Pricing />
        </div>
      </section>
    </>
  );
}
