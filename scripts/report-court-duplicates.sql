-- Read-only. Run before the court uniqueness migration; no function prerequisite.
-- Includes inactive courts, which retain their name to prevent accidental reuse.
with normalized as (
  select id, club_id, label, is_active,
    lower(btrim(regexp_replace(replace(label, chr(160), ' '), '[[:space:]]+', ' ', 'g'))) as normalized_label
  from public.courts
)
select club_id, normalized_label, count(*) as court_count,
  jsonb_agg(jsonb_build_object('id', id, 'label', label, 'is_active', is_active) order by id) as courts
from normalized
group by club_id, normalized_label
having count(*) > 1 or normalized_label = ''
order by club_id, normalized_label;
