ALTER TYPE public.payment_method
  ADD VALUE IF NOT EXISTS 'pix_on_delivery';

UPDATE public.establishment_payment_methods
SET method_name = 'Cartão na Entrega',
    description = 'Pagamento na entrega; necessário levar maquininha'
WHERE method_key = 'debit_card';

INSERT INTO public.establishment_payment_methods (
  establishment_id,
  method_key,
  method_name,
  description,
  is_enabled
)
SELECT
  id,
  'pix_on_delivery',
  'PIX na Entrega',
  'Pagamento via PIX ao entregador',
  true
FROM public.establishments
ON CONFLICT (establishment_id, method_key) DO NOTHING;
