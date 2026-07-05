-- S3: Annuaire joueurs — vue publique sans colonnes sensibles (email, téléphone).

create or replace view public.player_directory as
select
  id,
  display_name,
  avatar_url,
  league,
  sport_rating,
  trust_score,
  gender,
  reliability_status,
  created_at
from public.profiles
where suspended_at is null
  and coalesce(trim(display_name), '') <> '';

grant select on public.player_directory to authenticated;

comment on view public.player_directory is
  'Champs sûrs pour find-players / annuaire (pas d''email ni téléphone).';
