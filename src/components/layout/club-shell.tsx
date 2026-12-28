"use client";

import Link from "next/link";
import { InboxLink } from "@/components/features/messaging/inbox-link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { cn } from "@/lib/utils/cn";
import { ClubBackLink } from "@/components/layout/club-back-link";
import {
  LayoutDashboard,
  Calendar,
  MapPin,
  Users,
  Trophy,
  Medal,
  AlertTriangle,
  Settings,
  LogOut,
  Building2,
  MoreHorizontal,
  X,
} from "lucide-react";

type NavItem = {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  shortLabel?: string;
};

type ClubShellProps = Readonly<{
  children: React.ReactNode;
  locale: string;
  clubName: string;
  messagingLabel: string;
  navLabels: {
    dashboard: string;
    bookings: string;
    courts: string;
    players: string;
    tournaments: string;
    leagues: string;
    incidents: string;
    settings: string;
  };
  uiLabels: {
    managerLabel: string;
    mobileClubLabel: string;
    backToApp: string;
    navMore: string;
    backToDashboard: string;
  };
}>;

function isNavActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function getDetailBreadcrumb(
  pathname: string,
  locale: string,
  navLabels: ClubShellProps["navLabels"],
  backToDashboard: string,
): { href: string; label: string } | null {
  const base = `/${locale}/club`;
  if (/^\/[^/]+\/club\/tournaments\/[^/]+/.test(pathname)) {
    return { href: `${base}/tournaments`, label: navLabels.tournaments };
  }
  if (/^\/[^/]+\/club\/leagues\/[^/]+/.test(pathname)) {
    return { href: `${base}/leagues`, label: navLabels.leagues };
  }
  if (
    pathname.startsWith(`${base}/`) &&
    pathname !== `${base}/dashboard` &&
    !pathname.startsWith(`${base}/dashboard/`)
  ) {
    const section = pathname.replace(`${base}/`, "").split("/")[0];
    const sectionHref = `${base}/${section}`;
    const sectionLabels: Record<string, string> = {
      slots: navLabels.bookings,
      courts: navLabels.courts,
      players: navLabels.players,
      tournaments: navLabels.tournaments,
      leagues: navLabels.leagues,
      incidents: navLabels.incidents,
      settings: navLabels.settings,
      "open-matches": navLabels.bookings,
    };
    const label = sectionLabels[section];
    if (label && pathname !== sectionHref) {
      return { href: sectionHref, label };
    }
    if (section && !label && pathname !== `${base}/dashboard`) {
      return { href: `${base}/dashboard`, label: backToDashboard };
    }
  }
  return null;
}

export function ClubShell({ children, locale, clubName, messagingLabel, navLabels, uiLabels }: ClubShellProps) {
  const pathname = usePathname().replace(/\/$/, "") || "/";
  const baseUrl = `/${locale}/club`;
  const [moreOpen, setMoreOpen] = useState(false);

  const allNavItems: NavItem[] = [
    { href: `${baseUrl}/dashboard`, label: navLabels.dashboard, shortLabel: "Accueil", icon: LayoutDashboard },
    { href: `${baseUrl}/slots`, label: navLabels.bookings, shortLabel: "Créneaux", icon: Calendar },
    { href: `${baseUrl}/courts`, label: navLabels.courts, shortLabel: "Terrains", icon: MapPin },
    { href: `${baseUrl}/players`, label: navLabels.players, shortLabel: "Joueurs", icon: Users },
    { href: `${baseUrl}/tournaments`, label: navLabels.tournaments, shortLabel: "Tournois", icon: Trophy },
    { href: `${baseUrl}/leagues`, label: navLabels.leagues, shortLabel: "Ligues", icon: Medal },
    { href: `${baseUrl}/incidents`, label: navLabels.incidents, shortLabel: "Alertes", icon: AlertTriangle },
    { href: `${baseUrl}/settings`, label: navLabels.settings, shortLabel: "Réglages", icon: Settings },
  ];

  const mobilePrimaryNav: NavItem[] = [
    allNavItems[0],
    allNavItems[1],
    allNavItems[3],
    allNavItems[4],
    allNavItems[5],
  ];

  const mobileMoreNav: NavItem[] = [allNavItems[2], allNavItems[6], allNavItems[7]];

  const breadcrumb = getDetailBreadcrumb(pathname, locale, navLabels, uiLabels.backToDashboard);

  const renderNavLink = (item: NavItem, variant: "sidebar" | "mobile" | "sheet") => {
    const active = isNavActive(pathname, item.href);
    const Icon = item.icon;
    const isIncidents = item.href.includes("incidents");

    if (variant === "sidebar") {
      return (
        <Link
          key={item.href}
          href={item.href}
          onClick={() => setMoreOpen(false)}
          className={cn(
            "flex items-center gap-3 px-4 py-3 rounded-xl transition-all text-sm font-medium",
            active
              ? "bg-accent-muted text-accent-dark border border-accent/25"
              : "text-foreground-muted hover:text-foreground hover:bg-surface-elevated",
            isIncidents && !active && "text-warning",
          )}
        >
          <Icon className="h-5 w-5 shrink-0" />
          {item.label}
        </Link>
      );
    }

    if (variant === "mobile") {
      return (
        <Link
          key={item.href}
          href={item.href}
          prefetch
          className={cn(
            "tap-target flex min-w-[58px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1",
            active ? "text-accent-dark" : "text-foreground-muted",
          )}
        >
          <Icon className="h-5 w-5 shrink-0" />
          <span className="w-full truncate text-center text-[8px] font-bold uppercase tracking-tight">
            {item.shortLabel ?? item.label.split(" ")[0]}
          </span>
        </Link>
      );
    }

    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => setMoreOpen(false)}
        className={cn(
          "flex min-h-12 items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition-colors",
          active ? "bg-accent-muted text-accent-dark" : "text-foreground hover:bg-surface-elevated",
        )}
      >
        <Icon className="h-5 w-5 shrink-0" />
        {item.label}
      </Link>
    );
  };

  return (
    <div className="min-h-screen bg-background flex">
      {/* Sidebar desktop */}
      <aside className="hidden md:flex w-64 flex-col bg-surface border-r border-border">
        <div className="p-6 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-accent-dark flex items-center justify-center">
              <Building2 className="h-5 w-5 text-white" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-widest text-foreground-muted font-medium">
                {uiLabels.managerLabel}
              </p>
              <p className="text-sm font-bold text-foreground truncate">{clubName}</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          <InboxLink locale={locale} label={messagingLabel} />
          {allNavItems.slice(0, 4).map((item) => renderNavLink(item, "sidebar"))}
          <div className="my-2 border-t border-border" aria-hidden />
          {allNavItems.slice(4).map((item) => renderNavLink(item, "sidebar"))}
        </nav>

        <div className="p-4 border-t border-border">
          <Link
            href={`/${locale}`}
            className="flex items-center gap-3 px-4 py-3 rounded-xl text-foreground-muted hover:text-foreground hover:bg-surface-elevated transition-all text-sm font-medium"
          >
            <LogOut className="h-5 w-5" />
            {uiLabels.backToApp}
          </Link>
        </div>
      </aside>

      {/* Mobile header */}
      <div className="md:hidden fixed top-0 left-0 right-0 z-50 bg-surface border-b border-border pt-[env(safe-area-inset-top,0px)]">
        <div className="flex items-center justify-between gap-3 p-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="h-9 w-9 shrink-0 rounded-lg bg-accent-dark flex items-center justify-center">
              <Building2 className="h-4 w-4 text-white" />
            </div>
            <div className="min-w-0">
              <p className="text-[9px] uppercase tracking-widest text-foreground-muted font-medium">
                {uiLabels.mobileClubLabel}
              </p>
              <p className="text-sm font-bold text-foreground truncate">{clubName}</p>
            </div>
          </div>
          <Link
            href={`/${locale}`}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 py-2 text-[11px] font-bold text-accent-dark touch-manipulation"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden />
            {uiLabels.backToApp}
          </Link>
        </div>

        <div className="px-3 pb-2"><InboxLink locale={locale} label={messagingLabel} /></div>
        {breadcrumb ? (
          <div className="border-t border-border px-3 py-2">
            <ClubBackLink href={breadcrumb.href} label={breadcrumb.label} className="w-full justify-start" />
          </div>
        ) : null}
      </div>

      {/* Main */}
      <main className="flex-1 md:overflow-y-auto">
        <div
          className={cn(
            "mx-auto max-w-6xl p-4 sm:p-6 md:p-6",
            breadcrumb ? "pt-[calc(10.25rem+env(safe-area-inset-top,0px))]" : "pt-[calc(7.75rem+env(safe-area-inset-top,0px))]",
            "pb-24 md:pb-6 md:pt-6",
          )}
        >
          {breadcrumb ? (
            <div className="mb-4 hidden md:block">
              <ClubBackLink href={breadcrumb.href} label={breadcrumb.label} />
            </div>
          ) : null}
          {children}
        </div>
      </main>

      {/* Mobile bottom nav */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-surface md:hidden pb-[env(safe-area-inset-bottom,0px)]">
        <div className="flex h-16 items-center justify-between gap-0.5 px-1">
          {mobilePrimaryNav.map((item) => renderNavLink(item, "mobile"))}
          <button
            type="button"
            aria-expanded={moreOpen}
            aria-label={uiLabels.navMore}
            onClick={() => setMoreOpen((open) => !open)}
            className={cn(
              "tap-target flex min-w-[58px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1",
              moreOpen ? "text-accent-dark" : "text-foreground-muted",
            )}
          >
            <MoreHorizontal className="h-5 w-5 shrink-0" />
            <span className="text-[8px] font-bold uppercase tracking-tight">{uiLabels.navMore}</span>
          </button>
        </div>
      </nav>

      {/* Mobile more menu */}
      {moreOpen ? (
        <>
          <button
            type="button"
            aria-label="Fermer le menu"
            className="fixed inset-0 z-[60] bg-black/30 md:hidden"
            onClick={() => setMoreOpen(false)}
          />
          <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom,0px))] z-[70] mx-3 rounded-2xl border border-border bg-surface p-2 shadow-premium md:hidden">
            <div className="flex items-center justify-between px-2 py-1.5">
              <p className="text-xs font-black uppercase tracking-widest text-foreground-muted">{uiLabels.navMore}</p>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="rounded-lg p-1.5 text-foreground-muted hover:bg-surface-elevated"
                aria-label="Fermer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-1">
              {mobileMoreNav.map((item) => renderNavLink(item, "sheet"))}
              <Link
                href={`/${locale}`}
                onClick={() => setMoreOpen(false)}
                className="flex min-h-12 items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-accent-dark hover:bg-accent-muted"
              >
                <LogOut className="h-5 w-5 shrink-0" />
                {uiLabels.backToApp}
              </Link>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
