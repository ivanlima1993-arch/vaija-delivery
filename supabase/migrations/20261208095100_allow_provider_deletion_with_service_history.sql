ALTER TABLE public.service_requests
  DROP CONSTRAINT IF EXISTS service_requests_provider_id_fkey;

ALTER TABLE public.service_requests
  ADD CONSTRAINT service_requests_provider_id_fkey
  FOREIGN KEY (provider_id)
  REFERENCES public.service_providers(id)
  ON DELETE SET NULL;
