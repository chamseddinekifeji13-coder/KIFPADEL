-- Licence fédérale padel : déclaration joueur + validation super_admin.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS federation_license_number text,
  ADD COLUMN IF NOT EXISTS federation_license_category text,
  ADD COLUMN IF NOT EXISTS federation_license_status text,
  ADD COLUMN IF NOT EXISTS federation_license_submitted_at timestamptz,
  ADD COLUMN IF NOT EXISTS federation_license_verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS federation_license_verified_by uuid REFERENCES public.profiles(id),
  ADD COLUMN IF NOT EXISTS federation_license_rejection_reason text;

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_federation_license_status_check;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_federation_license_status_check
  CHECK (
    federation_license_status IS NULL
    OR federation_license_status IN ('pending', 'verified', 'rejected')
  );

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_federation_license_category_check;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_federation_license_category_check
  CHECK (
    federation_license_category IS NULL
    OR federation_license_category IN ('p25', 'p50', 'p100', 'p250', 'p500', 'p1000')
  );

CREATE UNIQUE INDEX IF NOT EXISTS profiles_federation_license_verified_unique
  ON public.profiles (lower(trim(federation_license_number)))
  WHERE federation_license_number IS NOT NULL
    AND federation_license_status = 'verified';

COMMENT ON COLUMN public.profiles.federation_license_number IS
  'Numéro de licence fédérale padel (FFT / fédération tunisienne).';
COMMENT ON COLUMN public.profiles.federation_license_status IS
  'pending = en attente validation admin ; verified = validée ; rejected = refusée.';

-- ELO initial par catégorie P (aligné sur player-category.ts CATEGORY_RATING_FLOORS).
CREATE OR REPLACE FUNCTION public.sport_rating_for_category(p_category text)
RETURNS integer
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE lower(trim(coalesce(p_category, '')))
    WHEN 'p1000' THEN 1750
    WHEN 'p500' THEN 1600
    WHEN 'p250' THEN 1400
    WHEN 'p100' THEN 1250
    WHEN 'p50' THEN 1150
    WHEN 'p25' THEN 1100
    ELSE 1200
  END;
$$;

CREATE OR REPLACE FUNCTION public.guard_profiles_sensitive_columns()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF public.is_elevated_profile_mutation() THEN
    RETURN new;
  END IF;

  IF tg_op = 'INSERT' THEN
    IF coalesce(new.global_role, 'player') IS DISTINCT FROM 'player' THEN
      RAISE EXCEPTION 'profiles: cannot set global_role on insert';
    END IF;
    RETURN new;
  END IF;

  IF new.global_role IS DISTINCT FROM old.global_role THEN
    RAISE EXCEPTION 'profiles: cannot modify global_role';
  END IF;

  IF new.trust_score IS DISTINCT FROM old.trust_score THEN
    RAISE EXCEPTION 'profiles: cannot modify trust_score directly';
  END IF;

  IF new.suspended_at IS DISTINCT FROM old.suspended_at THEN
    RAISE EXCEPTION 'profiles: cannot modify suspended_at';
  END IF;

  IF new.suspension_reason IS DISTINCT FROM old.suspension_reason THEN
    RAISE EXCEPTION 'profiles: cannot modify suspension_reason';
  END IF;

  IF new.reliability_status IS DISTINCT FROM old.reliability_status THEN
    RAISE EXCEPTION 'profiles: cannot modify reliability_status';
  END IF;

  IF new.verification_level IS DISTINCT FROM old.verification_level THEN
    RAISE EXCEPTION 'profiles: cannot modify verification_level';
  END IF;

  IF new.phone_verified_at IS DISTINCT FROM old.phone_verified_at THEN
    RAISE EXCEPTION 'profiles: cannot modify phone_verified_at';
  END IF;

  IF new.phone_e164 IS DISTINCT FROM old.phone_e164 THEN
    RAISE EXCEPTION 'profiles: cannot modify phone_e164';
  END IF;

  IF new.main_club_id IS DISTINCT FROM old.main_club_id THEN
    RAISE EXCEPTION 'profiles: cannot modify main_club_id';
  END IF;

  IF new.federation_license_number IS DISTINCT FROM old.federation_license_number
     OR new.federation_license_category IS DISTINCT FROM old.federation_license_category
     OR new.federation_license_status IS DISTINCT FROM old.federation_license_status
     OR new.federation_license_submitted_at IS DISTINCT FROM old.federation_license_submitted_at
     OR new.federation_license_verified_at IS DISTINCT FROM old.federation_license_verified_at
     OR new.federation_license_verified_by IS DISTINCT FROM old.federation_license_verified_by
     OR new.federation_license_rejection_reason IS DISTINCT FROM old.federation_license_rejection_reason THEN
    RAISE EXCEPTION 'profiles: cannot modify federation license fields directly';
  END IF;

  RETURN new;
END;
$$;

-- Déclaration joueur (via serveur / service_role).
CREATE OR REPLACE FUNCTION public.submit_federation_license(
  p_user_id uuid,
  p_license_number text,
  p_category text
)
RETURNS TABLE (
  ok boolean,
  error_code text,
  error_message text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_license text := lower(trim(coalesce(p_license_number, '')));
  v_category text := lower(trim(coalesce(p_category, '')));
  v_rating integer;
BEGIN
  IF p_user_id IS NULL OR v_license = '' OR length(v_license) < 4 THEN
    RETURN QUERY SELECT false, 'INVALID_INPUT', 'Numéro de licence invalide.';
    RETURN;
  END IF;

  IF v_category NOT IN ('p25', 'p50', 'p100', 'p250', 'p500', 'p1000') THEN
    RETURN QUERY SELECT false, 'INVALID_CATEGORY', 'Catégorie invalide.';
    RETURN;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE lower(trim(p.federation_license_number)) = v_license
      AND p.federation_license_status = 'verified'
      AND p.id <> p_user_id
  ) THEN
    RETURN QUERY SELECT false, 'LICENSE_IN_USE', 'Ce numéro de licence est déjà validé sur un autre compte.';
    RETURN;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = p_user_id
      AND p.federation_license_status = 'verified'
  ) THEN
    RETURN QUERY SELECT false, 'ALREADY_VERIFIED', 'Votre licence est déjà validée.';
    RETURN;
  END IF;

  v_rating := public.sport_rating_for_category(v_category);

  UPDATE public.profiles
  SET
    federation_license_number = trim(p_license_number),
    federation_license_category = v_category,
    federation_license_status = 'pending',
    federation_license_submitted_at = now(),
    federation_license_verified_at = NULL,
    federation_license_verified_by = NULL,
    federation_license_rejection_reason = NULL,
    sport_rating = v_rating,
    league = v_category
  WHERE id = p_user_id;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'NOT_FOUND', 'Profil introuvable.';
    RETURN;
  END IF;

  RETURN QUERY SELECT true, NULL::text, NULL::text;
END;
$$;

-- Validation super_admin.
CREATE OR REPLACE FUNCTION public.approve_federation_license(
  p_player_id uuid,
  p_verified_by uuid,
  p_category text DEFAULT NULL
)
RETURNS TABLE (
  ok boolean,
  error_code text,
  error_message text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_category text;
  v_rating integer;
  v_license text;
BEGIN
  IF p_player_id IS NULL OR p_verified_by IS NULL THEN
    RETURN QUERY SELECT false, 'INVALID_INPUT', 'Paramètres invalides.';
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = p_verified_by AND global_role = 'super_admin'
  ) THEN
    RETURN QUERY SELECT false, 'FORBIDDEN', 'Action réservée au super admin.';
    RETURN;
  END IF;

  SELECT
    coalesce(nullif(lower(trim(p_category)), ''), federation_license_category),
    federation_license_number
  INTO v_category, v_license
  FROM public.profiles
  WHERE id = p_player_id;

  IF v_license IS NULL OR trim(v_license) = '' THEN
    RETURN QUERY SELECT false, 'NO_SUBMISSION', 'Aucune licence déclarée pour ce joueur.';
    RETURN;
  END IF;

  IF v_category NOT IN ('p25', 'p50', 'p100', 'p250', 'p500', 'p1000') THEN
    RETURN QUERY SELECT false, 'INVALID_CATEGORY', 'Catégorie invalide.';
    RETURN;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE lower(trim(p.federation_license_number)) = lower(trim(v_license))
      AND p.federation_license_status = 'verified'
      AND p.id <> p_player_id
  ) THEN
    RETURN QUERY SELECT false, 'LICENSE_IN_USE', 'Ce numéro de licence est déjà validé sur un autre compte.';
    RETURN;
  END IF;

  v_rating := public.sport_rating_for_category(v_category);

  UPDATE public.profiles
  SET
    federation_license_category = v_category,
    federation_license_status = 'verified',
    federation_license_verified_at = now(),
    federation_license_verified_by = p_verified_by,
    federation_license_rejection_reason = NULL,
    sport_rating = v_rating,
    league = v_category,
    trust_score = least(100, coalesce(trust_score, 70) + 10),
    verification_level = greatest(coalesce(verification_level, 1), 3)
  WHERE id = p_player_id;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'NOT_FOUND', 'Profil introuvable.';
    RETURN;
  END IF;

  RETURN QUERY SELECT true, NULL::text, NULL::text;
END;
$$;

CREATE OR REPLACE FUNCTION public.reject_federation_license(
  p_player_id uuid,
  p_verified_by uuid,
  p_reason text
)
RETURNS TABLE (
  ok boolean,
  error_code text,
  error_message text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_player_id IS NULL OR p_verified_by IS NULL OR trim(coalesce(p_reason, '')) = '' THEN
    RETURN QUERY SELECT false, 'INVALID_INPUT', 'Paramètres invalides.';
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = p_verified_by AND global_role = 'super_admin'
  ) THEN
    RETURN QUERY SELECT false, 'FORBIDDEN', 'Action réservée au super admin.';
    RETURN;
  END IF;

  UPDATE public.profiles
  SET
    federation_license_status = 'rejected',
    federation_license_verified_at = NULL,
    federation_license_verified_by = p_verified_by,
    federation_license_rejection_reason = trim(p_reason),
    sport_rating = 1200,
    league = 'p25'
  WHERE id = p_player_id
    AND federation_license_status = 'pending';

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'NOT_PENDING', 'Aucune demande en attente pour ce joueur.';
    RETURN;
  END IF;

  RETURN QUERY SELECT true, NULL::text, NULL::text;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_federation_license(uuid, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.approve_federation_license(uuid, uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.reject_federation_license(uuid, uuid, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.submit_federation_license(uuid, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.approve_federation_license(uuid, uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.reject_federation_license(uuid, uuid, text) TO service_role;
