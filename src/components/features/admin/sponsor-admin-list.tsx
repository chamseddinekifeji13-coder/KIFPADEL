"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";

import { SponsorEditForm } from "@/components/features/admin/sponsor-edit-form";
import { adminCardClassName } from "@/components/features/admin/admin-form-styles";
import { adminDeleteSponsorAction, adminToggleSponsorActiveAction } from "@/modules/sponsors/actions";
import type { SponsorAdminRow } from "@/modules/sponsors/repository";
import { cn } from "@/lib/utils/cn";

type SponsorAdminListProps = {
  locale: string;
  sponsors: SponsorAdminRow[];
};

type SponsorFilter = "all" | "unused" | "used";

export function SponsorAdminList({ locale, sponsors }: SponsorAdminListProps) {
  const router = useRouter();
  const [filter, setFilter] = useState<SponsorFilter>("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const unusedCount = useMemo(
    () => sponsors.filter((sponsor) => sponsor.tournament_count === 0).length,
    [sponsors],
  );

  const filteredSponsors = useMemo(() => {
    if (filter === "unused") {
      return sponsors.filter((sponsor) => sponsor.tournament_count === 0);
    }
    if (filter === "used") {
      return sponsors.filter((sponsor) => sponsor.tournament_count > 0);
    }
    return sponsors;
  }, [filter, sponsors]);

  const handleDelete = async (sponsor: SponsorAdminRow) => {
    if (sponsor.tournament_count > 0) {
      setError(
        `« ${sponsor.name} » est utilisé dans ${sponsor.tournament_count} tournoi${sponsor.tournament_count > 1 ? "s" : ""}.`,
      );
      return;
    }

    const confirmed = window.confirm(
      `Supprimer définitivement « ${sponsor.name} » ?\n\nCette action est irréversible.`,
    );
    if (!confirmed) {
      return;
    }

    setError("");
    setDeletingId(sponsor.id);

    try {
      const result = await adminDeleteSponsorAction({ locale, id: sponsor.id });
      if (!result.ok) {
        setError(result.error);
        return;
      }

      if (editingId === sponsor.id) {
        setEditingId(null);
      }
      router.refresh();
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          <FilterButton active={filter === "all"} onClick={() => setFilter("all")}>
            Tous ({sponsors.length})
          </FilterButton>
          <FilterButton active={filter === "unused"} onClick={() => setFilter("unused")}>
            Non utilisés ({unusedCount})
          </FilterButton>
          <FilterButton active={filter === "used"} onClick={() => setFilter("used")}>
            Utilisés ({sponsors.length - unusedCount})
          </FilterButton>
        </div>
        <p className="text-xs text-slate-500">
          Suppression possible uniquement pour les partenaires non liés à un tournoi.
        </p>
      </div>

      {error ? (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </p>
      ) : null}

      {filteredSponsors.length === 0 ? (
        <p className="text-sm text-slate-500">Aucun partenaire dans ce filtre.</p>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="hidden md:grid md:grid-cols-[minmax(0,1.6fr)_120px_120px_220px] gap-3 border-b border-slate-100 bg-slate-50 px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            <span>Partenaire</span>
            <span>Statut</span>
            <span>Usage</span>
            <span className="text-right">Actions</span>
          </div>

          <div className="divide-y divide-slate-100">
            {filteredSponsors.map((sponsor) => {
              const isEditing = editingId === sponsor.id;
              const canDelete = sponsor.tournament_count === 0;

              return (
                <div key={sponsor.id} className="px-4 py-3">
                  <div className="grid gap-3 md:grid-cols-[minmax(0,1.6fr)_120px_120px_220px] md:items-center">
                    <div className="flex min-w-0 items-center gap-3">
                      {sponsor.logo_url ? (
                        <div className="flex h-10 w-14 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5">
                          <img
                            src={sponsor.logo_url}
                            alt={sponsor.name}
                            className="max-h-full max-w-full object-contain"
                          />
                        </div>
                      ) : (
                        <div className="flex h-10 w-14 shrink-0 items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50 text-[10px] font-bold text-slate-400">
                          Logo
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-bold text-slate-900">{sponsor.name}</p>
                        <p className="text-[10px] text-slate-400">Position {sponsor.position}</p>
                      </div>
                    </div>

                    <div>
                      <span
                        className={cn(
                          "inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold",
                          sponsor.is_active
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-100 text-slate-500",
                        )}
                      >
                        {sponsor.is_active ? "Actif" : "Inactif"}
                      </span>
                    </div>

                    <div>
                      <span
                        className={cn(
                          "inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold",
                          sponsor.tournament_count > 0
                            ? "bg-sky-100 text-sky-800"
                            : "bg-amber-50 text-amber-800",
                        )}
                      >
                        {sponsor.tournament_count > 0
                          ? `${sponsor.tournament_count} tournoi${sponsor.tournament_count > 1 ? "s" : ""}`
                          : "Non utilisé"}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-start gap-2 md:justify-end">
                      <button
                        type="button"
                        onClick={() => setEditingId(isEditing ? null : sponsor.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        {isEditing ? "Fermer" : "Modifier"}
                      </button>

                      <form action={adminToggleSponsorActiveAction}>
                        <input type="hidden" name="locale" value={locale} />
                        <input type="hidden" name="id" value={sponsor.id} />
                        <input
                          type="hidden"
                          name="is_active"
                          value={sponsor.is_active ? "false" : "true"}
                        />
                        <button
                          type="submit"
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                          {sponsor.is_active ? "Désactiver" : "Activer"}
                        </button>
                      </form>

                      <button
                        type="button"
                        disabled={!canDelete || deletingId === sponsor.id}
                        onClick={() => void handleDelete(sponsor)}
                        title={
                          canDelete
                            ? "Supprimer ce partenaire"
                            : "Retirez-le des tournois avant suppression"
                        }
                        className={cn(
                          "inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors",
                          canDelete
                            ? "border border-rose-200 text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                            : "border border-slate-200 text-slate-300 cursor-not-allowed",
                        )}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {deletingId === sponsor.id ? "Suppression…" : "Supprimer"}
                      </button>
                    </div>
                  </div>

                  {isEditing ? (
                    <div className={cn(adminCardClassName, "mt-3 border-slate-100 bg-slate-50/60 p-4")}>
                      <SponsorEditForm locale={locale} sponsor={sponsor} />
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function FilterButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-full px-3 py-1.5 text-xs font-bold transition-colors",
        active
          ? "bg-slate-900 text-white"
          : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
      )}
    >
      {children}
    </button>
  );
}
