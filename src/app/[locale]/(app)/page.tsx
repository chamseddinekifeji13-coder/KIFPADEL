import type { Metadata } from "next";

import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { IntentCard } from "@/components/ui/intent-card";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  Trophy,
  Search,
  Calendar,
  Sparkles,
  User,
  Building2,
  ArrowRight,
} from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { SponsorPartnersStrip } from "@/components/features/sponsors/sponsor-partners-strip";
import { listActiveSponsorsForPublic } from "@/modules/sponsors/repository";
import { PwaInstallPanel } from "@/components/features/pwa/pwa-install-panel";
import { buildPwaInstallLabels } from "@/lib/pwa/labels";

type LocaleHomeProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: LocaleHomeProps): Promise<Metadata> {
  const { locale } = await params;
  const isEn = locale === "en";
  const title = isEn
    ? "KIFPADEL — Book and play padel in Tunisia"
    : "KIFPADEL — Réservez et jouez au padel en Tunisie";
  const description = isEn
    ? "Book courts, find partners and join open padel matches in the best clubs across Tunisia."
    : "Réservez des terrains, trouvez des partenaires et rejoignez des matchs ouverts dans les meilleurs clubs de padel de Tunisie.";
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: `/${locale}` },
    openGraph: {
      title,
      description,
      url: `/${locale}`,
      locale: isEn ? "en_US" : "fr_FR",
    },
  };
}

export default async function LocaleHomePage({ params }: LocaleHomeProps) {
  const { locale } = await params;

  if (!isLocale(locale)) {
    notFound();
  }

  const dictionary = await getDictionary(locale as Locale);
  const [sponsors, authResult] = await Promise.all([
    listActiveSponsorsForPublic(),
    createSupabaseServerClient().then((client) => client.auth.getUser()),
  ]);
  const user = authResult.data.user;
  const userMeta = user?.user_metadata as {
    avatar_url?: string;
    full_name?: string;
  } | undefined;
  const headerAvatarUrl =
    typeof userMeta?.avatar_url === "string" ? userMeta.avatar_url : null;
  const headerDisplayName =
    String(userMeta?.full_name ?? "").trim() ||
    user?.email?.split("@")[0] ||
    "";
  const isEn = locale === "en";

  return (
    <div className="mx-auto w-full max-w-5xl space-y-12 pb-32 animate-fade-in px-4 sm:px-0">
      {/* Header / Hero */}
      <header className="flex items-center justify-between py-6">
        <div className="flex items-center gap-4">
          <div className="relative h-14 w-14 overflow-hidden rounded-2xl glass-gold p-1.5 group">
            <img 
              src="/icons/icon-192.png"
              alt="Kifpadel Logo" 
              className="h-full w-full object-contain group-hover:scale-110 transition-transform duration-500"
            />
          </div>
          <div className="space-y-0.5">
            <p className="text-[10px] font-black text-gold uppercase tracking-[0.3em]">Tunisia</p>
            <h1 className="text-2xl font-black tracking-tighter text-foreground uppercase leading-none">
              KIF<span className="text-ball-gradient">PADEL</span>
            </h1>
          </div>
        </div>
        {user ? (
          <Link href={`/${locale}/profile`} aria-label="Mon profil" className="active:scale-90 transition-transform">
            <Avatar
              src={headerAvatarUrl}
              alt={headerDisplayName}
              fallback={headerDisplayName.charAt(0)}
              size="lg"
              className="ring-2 ring-gold/20 shadow-gold bg-[var(--surface)] border-[var(--gold)]/30"
            />
          </Link>
        ) : (
          <Link
            href={`/${locale}/auth/sign-in`}
            aria-label="Se connecter"
            className="h-12 w-12 rounded-2xl glass flex items-center justify-center text-foreground-muted hover:text-gold transition-all hover:bg-gold/10"
          >
            <User className="h-6 w-6" aria-hidden="true" />
          </Link>
        )}
      </header>

      {/* Hero avec photo terrain */}
      <section className="relative overflow-hidden rounded-[2.5rem] min-h-[300px] sm:min-h-[360px] shadow-premium">
        <Image
          src="/images/hero-padel.jpg"
          alt={isEn ? "Padel court" : "Terrain de padel"}
          fill
          priority
          className="object-cover"
          sizes="(max-width: 768px) 100vw, 1024px"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-slate-900/90 via-slate-800/70 to-slate-900/25"
          aria-hidden
        />
        <div className="relative z-10 flex min-h-[300px] sm:min-h-[360px] max-w-2xl flex-col justify-center items-start space-y-8 p-8 sm:p-12 text-left">
          <div className="inline-flex items-center gap-2 rounded-full bg-ball-muted/90 px-4 py-2 text-[9px] font-black uppercase tracking-[0.3em] text-ball-dark backdrop-blur-sm border border-ball/40 animate-slide-up">
            <Sparkles className="h-3 w-3" />
            {isEn ? "Padel in Tunisia" : "Padel en Tunisie"}
          </div>

          <div className="space-y-4 animate-slide-up">
            <h2 className="text-3xl font-black tracking-tight text-balance sm:text-5xl uppercase leading-[1.08] text-white">
              {isEn ? "Book. Play. Connect." : "Réserve. Joue. Connecte."}
            </h2>
            <p className="text-sm text-slate-200 text-balance max-w-md font-medium leading-relaxed">
              {isEn
                ? "Courts, open matches and players near you — in a few taps."
                : "Terrains, matchs ouverts et joueurs près de chez vous — en quelques clics."}
            </p>
          </div>

          {!user && (
            <Link
              href={`/${locale}/auth/sign-up`}
              className="group relative flex h-14 items-center justify-center gap-3 rounded-2xl bg-white px-10 text-[10px] font-black uppercase tracking-[0.2em] text-sky-700 transition-all hover:bg-sky-50 hover:shadow-gold-strong active:scale-[0.98] animate-slide-up"
            >
              {isEn ? "Start Playing" : "Commencer"}
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          )}
        </div>
      </section>

      <PwaInstallPanel labels={buildPwaInstallLabels(dictionary.player)} />

      {/* Intent Grid */}
      <div className="grid gap-6 sm:grid-cols-2">
        <IntentCard
          href={`/${locale}/book`}
          title={dictionary.common.bookCourt}
          description={dictionary.common.bookCourtDescription}
          icon={Calendar}
          variant="primary"
        />
        <IntentCard
          href={`/${locale}/play-now`}
          title={dictionary.common.playNow}
          description={dictionary.common.playNowDescription}
          icon={Trophy}
          variant="secondary"
        />
      </div>

      {/* Secondary Actions */}
      <div className="grid grid-cols-2 gap-6">
        <Link
          href={`/${locale}/clubs`}
          className="flex flex-col items-center justify-center gap-4 rounded-[2rem] bg-surface border border-border p-8 transition-all hover:shadow-gold-strong hover:border-gold/30 group active:scale-95"
        >
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-muted text-gold group-hover:bg-gold group-hover:text-white transition-all">
            <Building2 className="h-7 w-7" />
          </div>
          <span className="text-[10px] font-black text-foreground uppercase tracking-widest">
            {isEn ? "Clubs" : "Explorer"}
          </span>
        </Link>
        <Link
          href={`/${locale}/find-players`}
          className="flex flex-col items-center justify-center gap-4 rounded-[2rem] bg-surface border border-border p-8 transition-all hover:shadow-gold-strong hover:border-gold/30 group active:scale-95"
        >
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-muted text-gold group-hover:bg-gold group-hover:text-white transition-all">
            <Search className="h-7 w-7" />
          </div>
          <span className="text-[10px] font-black text-foreground uppercase tracking-widest">
            {isEn ? "Players" : "Joueurs"}
          </span>
        </Link>
      </div>

      <SponsorPartnersStrip
        sponsors={sponsors}
        title={dictionary.common.sponsorsPartnersTitle}
        className="pt-4"
      />

      {/* Trust Indicator */}
      <div className="flex flex-col items-center justify-center space-y-6 pt-12 text-center opacity-80">
        <div className="flex -space-x-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="flex h-10 w-10 items-center justify-center rounded-full border-4 border-background bg-surface-elevated text-[10px] font-bold text-gold/70 shadow-premium"
              aria-hidden="true"
            >
              {String.fromCharCode(64 + i)}
            </div>
          ))}
        </div>
        <p className="text-[10px] font-black text-foreground-muted uppercase tracking-[0.2em]">
          {isEn 
            ? "Trusted by 10,000+ elite players" 
            : "Communauté de 10,000+ joueurs"}
        </p>
      </div>
    </div>
  );
}
