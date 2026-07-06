-- Expose verified federation license in public player directory (no license number).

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
  created_at,
  (federation_license_status = 'verified') as federation_license_verified
from public.profiles
where suspended_at is null
  and coalesce(trim(display_name), '') <> '';

comment on view public.player_directory is
  'Champs sûrs pour find-players / annuaire (pas d''email, téléphone ni numéro de licence).';
