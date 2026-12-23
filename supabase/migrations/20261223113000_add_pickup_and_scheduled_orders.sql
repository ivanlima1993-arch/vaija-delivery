ALTER TABLE public.establishments
  ADD COLUMN pickup_enabled BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN scheduled_orders_enabled BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE public.orders
  ADD COLUMN fulfillment_type TEXT NOT NULL DEFAULT 'delivery'
    CHECK (fulfillment_type IN ('delivery', 'pickup')),
  ADD COLUMN scheduled_at TIMESTAMP WITH TIME ZONE;

DROP POLICY IF EXISTS "Drivers can view ready orders without driver" ON public.orders;
CREATE POLICY "Drivers can view ready orders without driver"
  ON public.orders FOR SELECT
  USING (
    public.has_role(auth.uid(), 'driver'::public.app_role)
    AND status = 'ready'::public.order_status
    AND driver_id IS NULL
    AND fulfillment_type = 'delivery'
  );

DROP POLICY IF EXISTS "Drivers can accept ready orders" ON public.orders;
CREATE POLICY "Drivers can accept ready orders"
  ON public.orders FOR UPDATE
  USING (
    public.has_role(auth.uid(), 'driver'::public.app_role)
    AND status = 'ready'::public.order_status
    AND driver_id IS NULL
    AND fulfillment_type = 'delivery'
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'driver'::public.app_role)
    AND fulfillment_type = 'delivery'
  );
