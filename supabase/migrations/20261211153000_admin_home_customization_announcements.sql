CREATE TABLE IF NOT EXISTS public.public_site_config (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  background_color TEXT NOT NULL DEFAULT '#ff6600',
  border_color TEXT NOT NULL DEFAULT '#e6e6e6',
  ticker_messages TEXT[] NOT NULL DEFAULT ARRAY['Bem-vindo ao Vai Já!', 'Novidades e ofertas todos os dias'],
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.public_site_config (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.public_site_config ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can read site appearance"
ON public.public_site_config
FOR SELECT
TO anon, authenticated
USING (true);

CREATE POLICY "Admins can manage site appearance"
ON public.public_site_config
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE TABLE IF NOT EXISTS public.announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 100),
  message TEXT NOT NULL CHECK (char_length(message) BETWEEN 1 AND 500),
  is_active BOOLEAN NOT NULL DEFAULT true,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can read active announcements"
ON public.announcements
FOR SELECT
TO anon, authenticated
USING (is_active AND (expires_at IS NULL OR expires_at > now()));

CREATE POLICY "Admins can manage announcements"
ON public.announcements
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

GRANT SELECT ON public.public_site_config, public.announcements TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.public_site_config, public.announcements TO authenticated;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'public_site_config'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.public_site_config;
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'announcements'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.announcements;
    END IF;
  END IF;
END
$$;
