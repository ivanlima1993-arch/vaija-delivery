CREATE OR REPLACE FUNCTION public.assign_driver_role_on_signup()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'driver')
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_driver_signup ON auth.users;

CREATE TRIGGER on_auth_driver_signup
  AFTER INSERT ON auth.users
  FOR EACH ROW
  WHEN (NEW.raw_user_meta_data->>'role' = 'driver')
  EXECUTE FUNCTION public.assign_driver_role_on_signup();

INSERT INTO public.user_roles (user_id, role)
SELECT p.user_id, 'driver'::public.app_role
FROM public.profiles p
WHERE p.driver_registration_submitted_at IS NOT NULL
ON CONFLICT (user_id, role) DO NOTHING;
