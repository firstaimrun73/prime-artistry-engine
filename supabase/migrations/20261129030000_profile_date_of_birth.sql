-- Profile date of birth for age-related content (minimum 13 at signup).
-- Frontend stores this on signup via profiles update + auth user_metadata.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS date_of_birth date;

COMMENT ON COLUMN public.profiles.date_of_birth IS
  'User date of birth (YYYY-MM-DD). Used for age-related content eligibility.';

-- Best-effort: when a profile is created, copy date_of_birth / display_name from auth metadata if present.
CREATE OR REPLACE FUNCTION public.profiles_apply_auth_metadata()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  meta jsonb;
  dob text;
  dname text;
BEGIN
  SELECT raw_user_meta_data INTO meta FROM auth.users WHERE id = NEW.id;
  IF meta IS NULL THEN
    RETURN NEW;
  END IF;

  dob := meta->>'date_of_birth';
  dname := COALESCE(meta->>'display_name', meta->>'full_name');

  IF dname IS NOT NULL AND (NEW.display_name IS NULL OR NEW.display_name = '') THEN
    NEW.display_name := left(dname, 80);
  END IF;

  IF dob IS NOT NULL AND NEW.date_of_birth IS NULL THEN
    BEGIN
      NEW.date_of_birth := dob::date;
    EXCEPTION WHEN others THEN
      NULL;
    END;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_apply_auth_metadata_bi ON public.profiles;
CREATE TRIGGER profiles_apply_auth_metadata_bi
  BEFORE INSERT ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.profiles_apply_auth_metadata();
