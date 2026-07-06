"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils/cn";
import type { TournamentFormat } from "@/domain/types/tournaments";
import type { TournamentCategory } from "@/domain/rules/tournament-categories";
import type { ClubInviteOption } from "@/modules/tournaments/repository";
import type { SponsorRow } from "@/modules/sponsors/repository";
import { createTournamentAction } from "@/modules/tournaments/actions";

type Props = {
  locale: string;
  inviteClubOptions: ClubInviteOption[];
  sponsorOptions: SponsorRow[];
};

const FORMAT_OPTIONS: { value: TournamentFormat; label: string; hint: string }[] = [
  {
    value: "knockout",
    label: "Élimination directe",
    hint: "Tableau KO — 4, 8 ou 16 équipes (binômes).",
  },
  {
    value: "pools",
    label: "Poules",
    hint: "Round-robin par groupe — minimum 3 équipes.",
  },
  {
    value: "americano",
    label: "Américano",
    hint: "Inscription solo — 4, 8, 12 ou 16 joueurs, partenaires rotatifs.",
  },
];

const CATEGORY_OPTIONS: { value: TournamentCategory; label: string }[] = [
  { value: "men_only", label: "Masculin" },
  { value: "women_only", label: "Féminin" },
  { value: "mixed", label: "Mixte" },
];

export function TournamentCreateForm({ locale, inviteClubOptions, sponsorOptions }: Props) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [format, setFormat] = useState<TournamentFormat>("knockout");
  const [interclub, setInterclub] = useState(false);
  const [invitedClubIds, setInvitedClubIds] = useState<string[]>([]);
  const [categories, setCategories] = useState<TournamentCategory[]>([]);
  const [sponsorIds, setSponsorIds] = useState<string[]>([]);
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [fee, setFee] = useState("");
  const [openNow, setOpenNow] = useState(true);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setPending(true);
    try {
      const feeNum = fee.trim() === "" ? null : Math.round(Number(fee) * 100);
      if (fee.trim() !== "" && !Number.isFinite(feeNum as number)) {
        setError("Frais d’inscription invalides.");
        return;
      }
      const res = await createTournamentAction({
        locale,
        title: title.trim(),
        description: description.trim() || null,
        startsAtIso: startsAt ? new Date(startsAt).toISOString() : null,
        endsAtIso: endsAt ? new Date(endsAt).toISOString() : null,
        entryFeeCents: feeNum,
        initialStatus: openNow ? "registration_open" : "draft",
        format,
        interclub,
        invitedClubIds: interclub ? invitedClubIds : [],
        categories,
        sponsorIds,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.push(`/${locale}/club/tournaments/${res.data!.tournamentId}`);
      router.refresh();
    } finally {
      setPending(false);
    }
  };

  const selectedHint = FORMAT_OPTIONS.find((o) => o.value === format)?.hint ?? "";

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
      <h2 className="text-sm font-bold text-white">Nouveau tournoi</h2>
      <div className="space-y-2">
        <label className="text-[10px] font-bold uppercase text-[var(--foreground-muted)]">Titre</label>
        <input
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm text-foreground"
        />
      </div>
      <div className="space-y-2">
        <label className="text-[10px] font-bold uppercase text-[var(--foreground-muted)]">Format</label>
        <div className="grid gap-2">
          {FORMAT_OPTIONS.map((option) => (
            <label
              key={option.value}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors",
                format === option.value
                  ? "border-[var(--gold)] bg-[var(--gold)]/10"
                  : "border-[var(--border)] bg-black/20",
              )}
            >
              <input
                type="radio"
                name="format"
                value={option.value}
                checked={format === option.value}
                onChange={() => setFormat(option.value)}
                className="mt-1"
              />
              <span>
                <span className="block text-sm font-bold text-white">{option.label}</span>
                <span className="block text-[10px] text-[var(--foreground-muted)] mt-0.5">
                  {option.hint}
                </span>
              </span>
            </label>
          ))}
        </div>
        <p className="text-[10px] text-[var(--foreground-muted)]">{selectedHint}</p>
      </div>
      <div className="space-y-3 rounded-xl border border-[var(--border)] p-3">
        <p className="text-[10px] font-bold uppercase text-[var(--foreground-muted)]">Catégories</p>
        <p className="text-[10px] text-[var(--foreground-muted)]">
          Cochez une ou plusieurs catégories. Si aucune n’est cochée, le tournoi reste ouvert à tous.
        </p>
        <div className="flex flex-wrap gap-3">
          {CATEGORY_OPTIONS.map((option) => {
            const checked = categories.includes(option.value);
            return (
              <label
                key={option.value}
                className="flex items-center gap-2 text-xs text-white cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => {
                    setCategories((prev) =>
                      checked
                        ? prev.filter((c) => c !== option.value)
                        : [...prev, option.value],
                    );
                  }}
                />
                {option.label}
              </label>
            );
          })}
        </div>
      </div>
      {sponsorOptions.length > 0 ? (
        <div className="space-y-3 rounded-xl border border-[var(--border)] p-3">
          <p className="text-[10px] font-bold uppercase text-[var(--foreground-muted)]">Sponsors</p>
          <p className="text-[10px] text-[var(--foreground-muted)]">
            Sélectionnez les partenaires à afficher sur l’écran TV de ce tournoi. Si aucun n’est
            coché, les sponsors globaux de la plateforme seront affichés.
          </p>
          <div className="max-h-40 space-y-2 overflow-y-auto">
            {sponsorOptions.map((sponsor) => {
              const checked = sponsorIds.includes(sponsor.id);
              return (
                <label
                  key={sponsor.id}
                  className="flex items-center gap-3 text-xs text-white cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => {
                      setSponsorIds((prev) =>
                        checked ? prev.filter((id) => id !== sponsor.id) : [...prev, sponsor.id],
                      );
                    }}
                  />
                  {sponsor.logo_url ? (
                    <img
                      src={sponsor.logo_url}
                      alt=""
                      className="h-8 w-16 object-contain rounded bg-white/5"
                    />
                  ) : null}
                  <span>{sponsor.name}</span>
                </label>
              );
            })}
          </div>
        </div>
      ) : null}
      <div className="space-y-3 rounded-xl border border-[var(--border)] p-3">
        <label className="flex items-center gap-2 text-sm font-bold text-white">
          <input
            type="checkbox"
            checked={interclub}
            onChange={(e) => {
              setInterclub(e.target.checked);
              if (!e.target.checked) {
                setInvitedClubIds([]);
              }
            }}
          />
          Tournoi inter-clubs
        </label>
        <p className="text-[10px] text-[var(--foreground-muted)]">
          Invitez d’autres clubs. Vous restez l’organisateur hôte (terrains et gestion).
        </p>
        {interclub ? (
          <div className="max-h-40 space-y-2 overflow-y-auto">
            {inviteClubOptions.length === 0 ? (
              <p className="text-xs text-[var(--foreground-muted)]">Aucun autre club actif.</p>
            ) : (
              inviteClubOptions.map((club) => {
                const checked = invitedClubIds.includes(club.id);
                return (
                  <label
                    key={club.id}
                    className="flex items-center gap-2 text-xs text-white cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        setInvitedClubIds((prev) =>
                          checked ? prev.filter((id) => id !== club.id) : [...prev, club.id],
                        );
                      }}
                    />
                    <span>
                      {club.name}
                      {club.city ? ` · ${club.city}` : ""}
                    </span>
                  </label>
                );
              })
            )}
          </div>
        ) : null}
      </div>
      <div className="space-y-2">
        <label className="text-[10px] font-bold uppercase text-[var(--foreground-muted)]">Description</label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={2}
          className="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm text-foreground"
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-2">
          <label className="text-[10px] font-bold uppercase text-[var(--foreground-muted)]">Début</label>
          <input
            type="datetime-local"
            value={startsAt}
            onChange={(e) => setStartsAt(e.target.value)}
            className="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm text-foreground"
          />
        </div>
        <div className="space-y-2">
          <label className="text-[10px] font-bold uppercase text-[var(--foreground-muted)]">Fin</label>
          <input
            type="datetime-local"
            value={endsAt}
            onChange={(e) => setEndsAt(e.target.value)}
            className="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm text-foreground"
          />
        </div>
      </div>
      <div className="space-y-2">
        <label className="text-[10px] font-bold uppercase text-[var(--foreground-muted)]">
          Frais (TND, optionnel)
        </label>
        <input
          type="number"
          step="0.01"
          min={0}
          value={fee}
          onChange={(e) => setFee(e.target.value)}
          className="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm text-foreground"
        />
      </div>
      <label className="flex items-center gap-2 text-xs text-[var(--foreground-muted)]">
        <input type="checkbox" checked={openNow} onChange={(e) => setOpenNow(e.target.checked)} />
        Ouvrir les inscriptions tout de suite
      </label>
      {error ? <p className="text-xs font-semibold text-rose-400">{error}</p> : null}
      <button
        type="submit"
        disabled={pending}
        className={cn(
          "w-full rounded-xl py-3 text-sm font-bold transition-colors",
          pending ? "bg-white/10 text-white/40" : "bg-[var(--gold)] text-white hover:bg-[var(--gold-dark)]",
        )}
      >
        {pending ? "Création…" : "Créer le tournoi"}
      </button>
    </form>
  );
}
