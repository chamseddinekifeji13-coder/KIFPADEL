import { SectionTitle } from "@/components/ui/section-title";
import { adminCardClassName } from "@/components/features/admin/admin-form-styles";
import { SponsorAdminList } from "@/components/features/admin/sponsor-admin-list";
import { SponsorCreateForm } from "@/components/features/admin/sponsor-create-form";
import { listAllSponsorsForAdminWithUsage } from "@/modules/sponsors/repository";

type AdminSponsorsPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function AdminSponsorsPage({ params }: AdminSponsorsPageProps) {
  const { locale } = await params;
  const sponsors = await listAllSponsorsForAdminWithUsage();
  const unusedCount = sponsors.filter((sponsor) => sponsor.tournament_count === 0).length;

  return (
    <div className="space-y-6">
      <SectionTitle
        title="Partenaires"
        subtitle="Gérez les logos affichés sur l’accueil, le profil joueur et les écrans TV des tournois."
        titleClassName="text-slate-900"
        subtitleClassName="text-slate-500"
      />

      {unusedCount > 0 ? (
        <p className="rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {unusedCount} partenaire{unusedCount > 1 ? "s" : ""} non utilisé
          {unusedCount > 1 ? "s" : ""} — vous pouvez les supprimer pour alléger la liste.
        </p>
      ) : null}

      <details className={adminCardClassName}>
        <summary className="cursor-pointer list-none font-black text-lg text-slate-900 marker:content-none">
          <span className="inline-flex items-center gap-2">
            <span aria-hidden>＋</span>
            Ajouter un partenaire
          </span>
        </summary>
        <div className="mt-4 border-t border-slate-100 pt-4">
          <SponsorCreateForm locale={locale} />
        </div>
      </details>

      <SponsorAdminList locale={locale} sponsors={sponsors} />
    </div>
  );
}
