ALTER TABLE public.service_requests
  DROP CONSTRAINT IF EXISTS service_requests_customer_id_fkey;

ALTER TABLE public.service_requests
  ADD CONSTRAINT service_requests_customer_id_fkey
  FOREIGN KEY (customer_id)
  REFERENCES public.profiles(user_id)
  ON DELETE SET NULL;
