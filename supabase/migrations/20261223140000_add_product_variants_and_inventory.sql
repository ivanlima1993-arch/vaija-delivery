ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS sku TEXT,
  ADD COLUMN IF NOT EXISTS stock_quantity INTEGER,
  ADD COLUMN IF NOT EXISTS label_type TEXT;

CREATE TABLE IF NOT EXISTS public.product_option_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  min_options INTEGER NOT NULL DEFAULT 0,
  max_options INTEGER NOT NULL DEFAULT 1,
  is_required BOOLEAN NOT NULL DEFAULT false,
  is_variant_group BOOLEAN NOT NULL DEFAULT false,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.product_options (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.product_option_groups(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  price NUMERIC(10, 2) NOT NULL DEFAULT 0,
  is_available BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  sku TEXT,
  stock_quantity INTEGER,
  image_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.product_option_groups
  ADD COLUMN IF NOT EXISTS is_variant_group BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE public.product_options
  ADD COLUMN IF NOT EXISTS sku TEXT,
  ADD COLUMN IF NOT EXISTS stock_quantity INTEGER,
  ADD COLUMN IF NOT EXISTS image_url TEXT;

ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS inventory_reserved BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS inventory_restocked BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS inventory_variant_option_id UUID;

CREATE UNIQUE INDEX IF NOT EXISTS product_option_groups_one_variant_per_product
  ON public.product_option_groups (product_id)
  WHERE is_variant_group = true;

ALTER TABLE public.product_option_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_options ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'product_option_groups'
      AND policyname = 'Anyone can view product option groups'
  ) THEN
    CREATE POLICY "Anyone can view product option groups"
      ON public.product_option_groups FOR SELECT
      TO anon, authenticated
      USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'product_option_groups'
      AND policyname = 'Owners can manage product option groups'
  ) THEN
    CREATE POLICY "Owners can manage product option groups"
      ON public.product_option_groups FOR ALL
      TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.products p
          WHERE p.id = product_option_groups.product_id
            AND public.owns_establishment(auth.uid(), p.establishment_id)
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.products p
          WHERE p.id = product_option_groups.product_id
            AND public.owns_establishment(auth.uid(), p.establishment_id)
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'product_options'
      AND policyname = 'Anyone can view product options'
  ) THEN
    CREATE POLICY "Anyone can view product options"
      ON public.product_options FOR SELECT
      TO anon, authenticated
      USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'product_options'
      AND policyname = 'Owners can manage product options'
  ) THEN
    CREATE POLICY "Owners can manage product options"
      ON public.product_options FOR ALL
      TO authenticated
      USING (
        EXISTS (
          SELECT 1
          FROM public.product_option_groups g
          JOIN public.products p ON p.id = g.product_id
          WHERE g.id = product_options.group_id
            AND public.owns_establishment(auth.uid(), p.establishment_id)
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1
          FROM public.product_option_groups g
          JOIN public.products p ON p.id = g.product_id
          WHERE g.id = product_options.group_id
            AND public.owns_establishment(auth.uid(), p.establishment_id)
        )
      );
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.reserve_product_variant_stock()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  variant_group RECORD;
  selected_option_id UUID;
  selected_count INTEGER;
  stock_was_limited BOOLEAN;
BEGIN
  NEW.inventory_reserved := false;
  NEW.inventory_restocked := false;
  NEW.inventory_variant_option_id := NULL;

  IF NEW.quantity < 1 THEN
    RAISE EXCEPTION 'A quantidade do item deve ser maior que zero.'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.product_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.orders order_record
    JOIN public.products product_record
      ON product_record.establishment_id = order_record.establishment_id
    WHERE order_record.id = NEW.order_id
      AND product_record.id = NEW.product_id
      AND product_record.is_available IS TRUE
  ) THEN
    RAISE EXCEPTION 'O produto não pertence ao estabelecimento do pedido.'
      USING ERRCODE = '23514';
  END IF;

  FOR variant_group IN
    SELECT id, name
    FROM public.product_option_groups
    WHERE product_id = NEW.product_id
      AND is_variant_group = true
  LOOP
    SELECT count(*), (array_agg(option_id))[1]
    INTO selected_count, selected_option_id
    FROM (
      SELECT (selected.value ->> 'id')::UUID AS option_id
      FROM jsonb_array_elements(COALESCE(NEW.options, '[]'::JSONB)) AS selected(value)
      JOIN public.product_options option ON option.id = (selected.value ->> 'id')::UUID
      WHERE option.group_id = variant_group.id
    ) selected_variants;

    IF selected_count <> 1 THEN
      RAISE EXCEPTION 'Selecione uma opção válida para a variação "%".', variant_group.name
        USING ERRCODE = '23514';
    END IF;

    UPDATE public.product_options
    SET stock_quantity = CASE
      WHEN stock_quantity IS NULL THEN NULL
      ELSE stock_quantity - NEW.quantity
    END
    WHERE id = selected_option_id
      AND is_available = true
      AND (stock_quantity IS NULL OR stock_quantity >= NEW.quantity)
    RETURNING stock_quantity IS NOT NULL INTO stock_was_limited;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'A variação "%" está indisponível ou sem estoque.', variant_group.name
        USING ERRCODE = '23514';
    END IF;

    NEW.inventory_reserved := NEW.inventory_reserved OR stock_was_limited;
    NEW.inventory_variant_option_id := selected_option_id;
  END LOOP;

  IF NOT EXISTS (
    SELECT 1
    FROM public.product_option_groups
    WHERE product_id = NEW.product_id
      AND is_variant_group = true
  ) THEN
    UPDATE public.products
    SET stock_quantity = CASE
      WHEN stock_quantity IS NULL THEN NULL
      ELSE stock_quantity - NEW.quantity
    END
    WHERE id = NEW.product_id
      AND is_available IS TRUE
      AND (stock_quantity IS NULL OR stock_quantity >= NEW.quantity)
    RETURNING stock_quantity IS NOT NULL INTO stock_was_limited;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'O produto está indisponível ou sem estoque.'
        USING ERRCODE = '23514';
    END IF;

    NEW.inventory_reserved := stock_was_limited;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS reserve_product_variant_stock_on_order_item
  ON public.order_items;
CREATE TRIGGER reserve_product_variant_stock_on_order_item
  BEFORE INSERT ON public.order_items
  FOR EACH ROW
  EXECUTE FUNCTION public.reserve_product_variant_stock();

CREATE OR REPLACE FUNCTION public.restock_cancelled_order_variants()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  order_item RECORD;
  selected_option RECORD;
BEGIN
  IF NEW.status <> 'cancelled'
     OR OLD.status = 'cancelled'
     OR OLD.status = 'delivered'
     THEN
    RETURN NEW;
  END IF;

  FOR order_item IN
    SELECT id, product_id, quantity, inventory_variant_option_id
    FROM public.order_items
    WHERE order_id = NEW.id
      AND inventory_reserved = true
      AND inventory_restocked = false
  LOOP
    IF order_item.inventory_variant_option_id IS NOT NULL THEN
      UPDATE public.product_options
      SET stock_quantity = stock_quantity + order_item.quantity
      WHERE id = order_item.inventory_variant_option_id
        AND stock_quantity IS NOT NULL;
    ELSE
      UPDATE public.products
      SET stock_quantity = stock_quantity + order_item.quantity
      WHERE id = order_item.product_id
        AND stock_quantity IS NOT NULL;
    END IF;

    UPDATE public.order_items
    SET inventory_restocked = true
    WHERE id = order_item.id;
  END LOOP;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS restock_cancelled_order_variants_on_status_change
  ON public.orders;
CREATE TRIGGER restock_cancelled_order_variants_on_status_change
  AFTER UPDATE OF status ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.restock_cancelled_order_variants();

CREATE OR REPLACE FUNCTION public.delete_empty_order_after_item_failure(p_order_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.orders
  WHERE id = p_order_id
    AND customer_id = auth.uid()
    AND status = 'pending'
    AND NOT EXISTS (
      SELECT 1 FROM public.order_items WHERE order_id = p_order_id
    );

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Não foi possível remover o pedido sem itens.';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_empty_order_after_item_failure(UUID)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_empty_order_after_item_failure(UUID)
  TO authenticated;
