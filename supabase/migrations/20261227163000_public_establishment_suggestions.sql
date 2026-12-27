ALTER TABLE public.prospects
  ADD COLUMN IF NOT EXISTS city_id UUID REFERENCES public.cities(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS prospects_city_id_idx
  ON public.prospects (city_id);

ALTER TABLE public.prospects ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.prospects TO authenticated;
GRANT INSERT ON public.prospects TO anon;

DROP POLICY IF EXISTS "Admins can manage prospects" ON public.prospects;
CREATE POLICY "Admins can manage prospects"
  ON public.prospects FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS "Franqueados podem gerenciar prospects de suas cidades" ON public.prospects;
CREATE POLICY "Franqueados podem gerenciar prospects de suas cidades"
  ON public.prospects FOR ALL
  TO authenticated
  USING (
    public.has_role(auth.uid(), 'franchisee'::public.app_role)
    AND EXISTS (
      SELECT 1
      FROM public.cities c
      WHERE c.franchisee_id = auth.uid()
        AND (
          (prospects.city_id IS NOT NULL AND c.id = prospects.city_id)
          OR (prospects.city_id IS NULL AND c.name = prospects.city)
        )
    )
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'franchisee'::public.app_role)
    AND EXISTS (
      SELECT 1
      FROM public.cities c
      WHERE c.franchisee_id = auth.uid()
        AND (
          (prospects.city_id IS NOT NULL AND c.id = prospects.city_id)
          OR (prospects.city_id IS NULL AND c.name = prospects.city)
        )
    )
  );

DROP POLICY IF EXISTS "Anyone can submit customer establishment suggestions" ON public.prospects;
CREATE POLICY "Anyone can submit customer establishment suggestions"
  ON public.prospects FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    type = 'customer_suggestion'
    AND status = 'Novo'
    AND contact_info = ''
    AND city_id IS NOT NULL
    AND char_length(btrim(name)) BETWEEN 2 AND 120
    AND COALESCE(char_length(notes), 0) <= 500
    AND EXISTS (
      SELECT 1
      FROM public.cities c
      WHERE c.id = prospects.city_id
        AND c.name = prospects.city
        AND c.is_active IS TRUE
        AND c.franchisee_id IS NOT NULL
        AND public.has_role(c.franchisee_id, 'franchisee'::public.app_role)
    )
  );
