CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can read their own profile" ON public.profiles FOR SELECT TO authenticated USING (id = (select auth.uid()));
CREATE POLICY "Users can create their own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (id = (select auth.uid()));
CREATE POLICY "Users can update their own profile" ON public.profiles FOR UPDATE TO authenticated USING (id = (select auth.uid())) WITH CHECK (id = (select auth.uid()));

CREATE TABLE public.shared_calendars (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  start_date date NOT NULL,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.shared_calendars TO authenticated;
GRANT ALL ON public.shared_calendars TO service_role;
ALTER TABLE public.shared_calendars ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.calendar_members (
  calendar_id uuid NOT NULL REFERENCES public.shared_calendars(id) ON DELETE CASCADE,
  user_id uuid NOT NULL UNIQUE,
  display_name text NOT NULL,
  fixed_free_weekdays integer[] NOT NULL DEFAULT '{}',
  week_b_free_weekdays integer[] NOT NULL DEFAULT '{}',
  two_week_rotation boolean NOT NULL DEFAULT false,
  weekend_pattern text NOT NULL DEFAULT 'none' CHECK (weekend_pattern IN ('none', 'even_weeks', 'odd_weeks')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (calendar_id, user_id),
  CHECK (fixed_free_weekdays <@ ARRAY[0,1,2,3,4]::integer[]),
  CHECK (week_b_free_weekdays <@ ARRAY[0,1,2,3,4]::integer[])
);
GRANT SELECT, UPDATE ON public.calendar_members TO authenticated;
GRANT ALL ON public.calendar_members TO service_role;
ALTER TABLE public.calendar_members ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.calendar_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  calendar_id uuid NOT NULL UNIQUE REFERENCES public.shared_calendars(id) ON DELETE CASCADE,
  token uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  created_by uuid NOT NULL,
  accepted_by uuid,
  accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.calendar_invitations TO authenticated;
GRANT ALL ON public.calendar_invitations TO service_role;
ALTER TABLE public.calendar_invitations ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.calendar_day_overrides (
  calendar_id uuid NOT NULL REFERENCES public.shared_calendars(id) ON DELETE CASCADE,
  date_iso date NOT NULL,
  forced_status text NOT NULL CHECK (forced_status IN ('girl_free', 'boy_free', 'both_free', 'busy')),
  set_by uuid NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (calendar_id, date_iso)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.calendar_day_overrides TO authenticated;
GRANT ALL ON public.calendar_day_overrides TO service_role;
ALTER TABLE public.calendar_day_overrides ENABLE ROW LEVEL SECURITY;

CREATE INDEX calendar_members_user_id_idx ON public.calendar_members(user_id);
CREATE INDEX calendar_invitations_created_by_idx ON public.calendar_invitations(created_by);
CREATE INDEX calendar_day_overrides_set_by_idx ON public.calendar_day_overrides(set_by);

CREATE OR REPLACE FUNCTION public.user_calendar_ids()
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT calendar_id FROM public.calendar_members WHERE user_id = (select auth.uid());
$$;
REVOKE EXECUTE ON FUNCTION public.user_calendar_ids() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.user_calendar_ids() TO authenticated, service_role;

CREATE POLICY "Members can read their shared calendars" ON public.shared_calendars FOR SELECT TO authenticated USING (id IN (select public.user_calendar_ids()));
CREATE POLICY "Members can read calendar membership and availability" ON public.calendar_members FOR SELECT TO authenticated USING (calendar_id IN (select public.user_calendar_ids()));
CREATE POLICY "Users can update their own availability" ON public.calendar_members FOR UPDATE TO authenticated USING (user_id = (select auth.uid()) AND calendar_id IN (select public.user_calendar_ids())) WITH CHECK (user_id = (select auth.uid()) AND calendar_id IN (select public.user_calendar_ids()));
CREATE POLICY "Creators can read their invitations" ON public.calendar_invitations FOR SELECT TO authenticated USING (created_by = (select auth.uid()) AND calendar_id IN (select public.user_calendar_ids()));
CREATE POLICY "Members can read shared day overrides" ON public.calendar_day_overrides FOR SELECT TO authenticated USING (calendar_id IN (select public.user_calendar_ids()));
CREATE POLICY "Members can add shared day overrides" ON public.calendar_day_overrides FOR INSERT TO authenticated WITH CHECK (calendar_id IN (select public.user_calendar_ids()) AND set_by = (select auth.uid()));
CREATE POLICY "Members can update shared day overrides" ON public.calendar_day_overrides FOR UPDATE TO authenticated USING (calendar_id IN (select public.user_calendar_ids())) WITH CHECK (calendar_id IN (select public.user_calendar_ids()) AND set_by = (select auth.uid()));
CREATE POLICY "Members can delete shared day overrides" ON public.calendar_day_overrides FOR DELETE TO authenticated USING (calendar_id IN (select public.user_calendar_ids()));

CREATE OR REPLACE FUNCTION public.handle_new_user_profile()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, phone)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    COALESCE(NEW.raw_user_meta_data ->> 'phone', '')
  );
  RETURN NEW;
END;
$$;
CREATE TRIGGER on_auth_user_created_profile
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_profile();

CREATE OR REPLACE FUNCTION public.create_shared_calendar(
  p_start_date date,
  p_display_name text,
  p_fixed_free_weekdays integer[],
  p_week_b_free_weekdays integer[],
  p_two_week_rotation boolean,
  p_weekend_pattern text
)
RETURNS TABLE(calendar_id uuid, invite_token uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := (select auth.uid());
  v_calendar_id uuid;
  v_invite_token uuid;
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF length(trim(p_display_name)) < 2 THEN RAISE EXCEPTION 'Display name is required'; END IF;
  IF extract(dow from p_start_date) <> 0 THEN RAISE EXCEPTION 'Calendar must start on Sunday'; END IF;
  IF NOT (p_fixed_free_weekdays <@ ARRAY[0,1,2,3,4]::integer[]) OR NOT (p_week_b_free_weekdays <@ ARRAY[0,1,2,3,4]::integer[]) THEN RAISE EXCEPTION 'Invalid weekdays'; END IF;
  IF p_weekend_pattern NOT IN ('none', 'even_weeks', 'odd_weeks') THEN RAISE EXCEPTION 'Invalid weekend pattern'; END IF;
  IF EXISTS (SELECT 1 FROM public.calendar_members WHERE user_id = v_user_id) THEN RAISE EXCEPTION 'User already belongs to a calendar'; END IF;

  INSERT INTO public.shared_calendars (start_date, created_by) VALUES (p_start_date, v_user_id) RETURNING id INTO v_calendar_id;
  INSERT INTO public.calendar_members (calendar_id, user_id, display_name, fixed_free_weekdays, week_b_free_weekdays, two_week_rotation, weekend_pattern)
  VALUES (v_calendar_id, v_user_id, trim(p_display_name), p_fixed_free_weekdays, p_week_b_free_weekdays, p_two_week_rotation, p_weekend_pattern);
  INSERT INTO public.calendar_invitations (calendar_id, created_by) VALUES (v_calendar_id, v_user_id) RETURNING token INTO v_invite_token;
  RETURN QUERY SELECT v_calendar_id, v_invite_token;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.create_shared_calendar(date, text, integer[], integer[], boolean, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.create_shared_calendar(date, text, integer[], integer[], boolean, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_calendar_invitation(p_token uuid)
RETURNS TABLE(inviter_name text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT m.display_name
  FROM public.calendar_invitations i
  JOIN public.calendar_members m ON m.calendar_id = i.calendar_id AND m.user_id = i.created_by
  WHERE i.token = p_token AND i.accepted_at IS NULL
  LIMIT 1;
$$;
GRANT EXECUTE ON FUNCTION public.get_calendar_invitation(uuid) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.accept_calendar_invitation(
  p_token uuid,
  p_display_name text,
  p_fixed_free_weekdays integer[],
  p_week_b_free_weekdays integer[],
  p_two_week_rotation boolean,
  p_weekend_pattern text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := (select auth.uid());
  v_calendar_id uuid;
  v_created_by uuid;
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF length(trim(p_display_name)) < 2 THEN RAISE EXCEPTION 'Display name is required'; END IF;
  IF NOT (p_fixed_free_weekdays <@ ARRAY[0,1,2,3,4]::integer[]) OR NOT (p_week_b_free_weekdays <@ ARRAY[0,1,2,3,4]::integer[]) THEN RAISE EXCEPTION 'Invalid weekdays'; END IF;
  IF p_weekend_pattern NOT IN ('none', 'even_weeks', 'odd_weeks') THEN RAISE EXCEPTION 'Invalid weekend pattern'; END IF;
  IF EXISTS (SELECT 1 FROM public.calendar_members WHERE user_id = v_user_id) THEN RAISE EXCEPTION 'User already belongs to a calendar'; END IF;

  SELECT i.calendar_id, i.created_by INTO v_calendar_id, v_created_by
  FROM public.calendar_invitations i
  WHERE i.token = p_token AND i.accepted_at IS NULL
  FOR UPDATE;
  IF v_calendar_id IS NULL THEN RAISE EXCEPTION 'Invitation is invalid or already used'; END IF;
  IF v_created_by = v_user_id THEN RAISE EXCEPTION 'Cannot accept your own invitation'; END IF;
  IF (SELECT count(*) FROM public.calendar_members WHERE calendar_id = v_calendar_id) <> 1 THEN RAISE EXCEPTION 'Calendar is not available'; END IF;

  INSERT INTO public.calendar_members (calendar_id, user_id, display_name, fixed_free_weekdays, week_b_free_weekdays, two_week_rotation, weekend_pattern)
  VALUES (v_calendar_id, v_user_id, trim(p_display_name), p_fixed_free_weekdays, p_week_b_free_weekdays, p_two_week_rotation, p_weekend_pattern);
  UPDATE public.calendar_invitations SET accepted_by = v_user_id, accepted_at = now() WHERE token = p_token;
  RETURN v_calendar_id;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.accept_calendar_invitation(uuid, text, integer[], integer[], boolean, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.accept_calendar_invitation(uuid, text, integer[], integer[], boolean, text) TO authenticated, service_role;