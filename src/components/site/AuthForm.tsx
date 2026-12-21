import type { FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LogoMark } from "./Logo";

export function AuthForm({ mode }: { mode: "giris" | "kayit" }) {
  const signup = mode === "kayit";

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    toast.info("Üyelik sistemi henüz açılmadı", {
      description: "Hesap oluşturma ve giriş çok yakında kullanıma açılacak.",
    });
  };

  return (
    <section className="hero-backdrop flex flex-1 items-center justify-center px-4 py-16">
      <div className="w-full max-w-md rounded-2xl border bg-card p-8 shadow-2xl">
        <LogoMark className="size-10" />
        <h1 className="mt-5 font-display text-4xl font-bold text-card-foreground">
          {signup ? "Ücretsiz hesap oluştur" : "Tekrar hoş geldin"}
        </h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          {signup
            ? "Ücretsiz araçları hemen kullanmaya başla."
            : "Analizlerine kaldığın yerden devam et."}
        </p>
        <form onSubmit={onSubmit} className="mt-7 space-y-4">
          {signup && (
            <div className="space-y-2">
              <Label htmlFor="name">Ad Soyad</Label>
              <Input id="name" name="name" autoComplete="name" required />
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="email">E-posta</Label>
            <Input id="email" name="email" type="email" autoComplete="email" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Şifre</Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete={signup ? "new-password" : "current-password"}
              minLength={6}
              required
            />
          </div>
          <Button type="submit" size="lg" className="w-full font-bold uppercase tracking-wide">
            {signup ? "Kayıt Ol" : "Giriş Yap"}
          </Button>
        </form>
        <p className="mt-6 text-center text-sm text-muted-foreground">
          {signup ? "Zaten hesabın var mı? " : "Hesabın yok mu? "}
          <Link to={signup ? "/giris" : "/kayit"} className="font-semibold text-brand hover:underline">
            {signup ? "Giriş yap" : "Kayıt ol"}
          </Link>
        </p>
      </div>
    </section>
  );
}
