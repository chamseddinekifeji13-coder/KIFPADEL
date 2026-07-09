-- Some environments still miss 'played' in public.match_status enum.
-- The app uses 'played' for finished matches (result recorded).
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public'
      AND t.typname = 'match_status'
  ) AND NOT EXISTS (
    SELECT 1
    FROM pg_enum e
    JOIN pg_type t ON t.oid = e.enumtypid
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public'
      AND t.typname = 'match_status'
      AND e.enumlabel = 'played'
  ) THEN
    ALTER TYPE public.match_status ADD VALUE 'played';
  END IF;
END
$$;
