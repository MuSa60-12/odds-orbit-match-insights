import { Link } from "@tanstack/react-router";
import { BRAND, categories } from "@/data/site";
import { Logo } from "./Logo";

export function Footer() {
  return (
    <footer className="border-t bg-surface">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[minmax(0,1.2fr)_minmax(0,2fr)]">
        <div>
          <Logo />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted-foreground">
            Spor istatistikleri ve oran analizi platformu. Buradaki içerikler bilgi amaçlıdır,
            yatırım veya bahis tavsiyesi değildir. 18 yaş altı kullanıcılar için uygun değildir.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-brand">Bölümler</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              {categories.slice(0, 4).map((c) => (
                <li key={c.slug}>
                  <Link to={c.path} className="text-muted-foreground hover:text-foreground">
                    {c.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-brand">Daha Fazla</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              {categories.slice(4).map((c) => (
                <li key={c.slug}>
                  <Link to={c.path} className="text-muted-foreground hover:text-foreground">
                    {c.title}
                  </Link>
                </li>
              ))}
              <li>
                <Link to="/performans" className="text-muted-foreground hover:text-foreground">
                  Gerçek Performans
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-brand">Üyelik</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link to="/giris" className="text-muted-foreground hover:text-foreground">
                  Giriş
                </Link>
              </li>
              <li>
                <Link to="/kayit" className="text-muted-foreground hover:text-foreground">
                  Kayıt Ol
                </Link>
              </li>
              <li>
                <Link to="/vip" className="text-muted-foreground hover:text-foreground">
                  VIP Paketler
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </div>
      <div className="border-t py-5 text-center text-xs text-muted-foreground">
        © 2026 {BRAND}. Tüm hakları saklıdır.
      </div>
    </footer>
  );
}
