import {
  PLAYER_CATEGORIES,
  normalizePlayerCategoryId,
  type PlayerCategoryId,
} from "@/domain/rules/player-category";

type FindPlayersFiltersProps = {
  locale: string;
  category?: PlayerCategoryId;
  licensedOnly: boolean;
  labels: {
    categoryLabel: string;
    categoryAll: string;
    licensedOnly: string;
    applyFilters: string;
    clearFilters: string;
  };
  preserveParams?: Record<string, string>;
};

export function FindPlayersFilters({
  locale,
  category,
  licensedOnly,
  labels,
  preserveParams,
}: FindPlayersFiltersProps) {
  const hasActiveFilters = Boolean(category) || licensedOnly;
  const selectedCategory = category ? normalizePlayerCategoryId(category) : "";

  return (
    <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="space-y-1.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--foreground-muted)]">
            {labels.categoryLabel}
          </span>
          <select
            name="category"
            defaultValue={selectedCategory}
            className="min-h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 text-sm text-foreground focus:border-[var(--gold)] focus:outline-none focus:ring-2 focus:ring-[var(--gold)]/20"
          >
            <option value="">{labels.categoryAll}</option>
            {PLAYER_CATEGORIES.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.label} · {cat.description}
              </option>
            ))}
          </select>
        </label>

        <label className="flex min-h-11 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 cursor-pointer">
          <input
            type="checkbox"
            name="licensed"
            value="1"
            defaultChecked={licensedOnly}
            className="h-4 w-4 rounded border-[var(--border)] accent-[var(--gold)]"
          />
          <span className="text-sm text-foreground">{labels.licensedOnly}</span>
        </label>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[var(--gold)] px-4 text-xs font-bold text-white"
        >
          {labels.applyFilters}
        </button>
        {hasActiveFilters ? (
          <a
            href={`/${locale}/find-players${buildClearQuery(preserveParams)}`}
            className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[var(--border)] px-4 text-xs font-bold text-[var(--foreground-muted)] hover:text-foreground"
          >
            {labels.clearFilters}
          </a>
        ) : null}
      </div>
    </div>
  );
}

function buildClearQuery(preserveParams?: Record<string, string>): string {
  if (!preserveParams || Object.keys(preserveParams).length === 0) return "";
  const params = new URLSearchParams(preserveParams);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}
