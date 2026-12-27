ALTER TABLE public.establishment_settings
  ADD COLUMN loyalty_reward_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
  ALTER COLUMN loyalty_stamps_required SET DEFAULT 5;

UPDATE public.establishment_settings
SET loyalty_stamps_required = LEAST(GREATEST(loyalty_stamps_required, 1), 5);

ALTER TABLE public.establishment_settings
  ADD CONSTRAINT establishment_settings_loyalty_stamps_required_range_check
  CHECK (loyalty_stamps_required BETWEEN 1 AND 5),
  ADD CONSTRAINT establishment_settings_loyalty_reward_amount_nonnegative_check
  CHECK (loyalty_reward_amount >= 0);

CREATE TABLE public.loyalty_order_stamps (
  order_id UUID PRIMARY KEY REFERENCES public.orders(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  establishment_id UUID NOT NULL REFERENCES public.establishments(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX loyalty_order_stamps_customer_establishment_idx
  ON public.loyalty_order_stamps (customer_id, establishment_id);

ALTER TABLE public.loyalty_order_stamps ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.loyalty_order_stamps FROM anon, authenticated;

CREATE TABLE public.loyalty_card_progress (
  customer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  establishment_id UUID NOT NULL REFERENCES public.establishments(id) ON DELETE CASCADE,
  stamps_collected INTEGER NOT NULL DEFAULT 0 CHECK (stamps_collected BETWEEN 0 AND 5),
  rewards_earned INTEGER NOT NULL DEFAULT 0 CHECK (rewards_earned >= 0),
  last_reward_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (customer_id, establishment_id)
);

ALTER TABLE public.loyalty_card_progress ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.loyalty_card_progress TO authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.loyalty_card_progress FROM anon, authenticated;

CREATE POLICY "Customers can view their own loyalty card progress"
  ON public.loyalty_card_progress FOR SELECT
  TO authenticated
  USING (customer_id = auth.uid());

CREATE TABLE public.establishment_loyalty_rewards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  establishment_id UUID NOT NULL REFERENCES public.establishments(id) ON DELETE CASCADE,
  amount NUMERIC(10, 2) NOT NULL CHECK (amount > 0),
  wallet_transaction_id UUID UNIQUE REFERENCES public.wallet_transactions(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.establishment_loyalty_rewards ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.establishment_loyalty_rewards TO authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.establishment_loyalty_rewards FROM anon, authenticated;

CREATE POLICY "Customers can view their own loyalty rewards"
  ON public.establishment_loyalty_rewards FOR SELECT
  TO authenticated
  USING (customer_id = auth.uid());

CREATE POLICY "Establishments can view their loyalty rewards"
  ON public.establishment_loyalty_rewards FOR SELECT
  TO authenticated
  USING (public.owns_establishment(auth.uid(), establishment_id));

CREATE OR REPLACE FUNCTION public.award_loyalty_reward_for_order()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_settings public.establishment_settings%ROWTYPE;
  v_inserted_order_id UUID;
  v_stamps_collected INTEGER;
  v_reward_id UUID;
  v_wallet_transaction_id UUID;
  v_establishment_name TEXT;
BEGIN
  IF NEW.status IS DISTINCT FROM 'delivered'
     OR NEW.payment_status IS DISTINCT FROM 'paid'
     OR NEW.customer_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT *
  INTO v_settings
  FROM public.establishment_settings
  WHERE establishment_id = NEW.establishment_id
  FOR UPDATE;

  IF NOT FOUND
     OR NOT v_settings.loyalty_enabled
     OR v_settings.loyalty_stamps_required NOT BETWEEN 1 AND 5
     OR v_settings.loyalty_reward_amount <= 0 THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.loyalty_order_stamps (order_id, customer_id, establishment_id)
  VALUES (NEW.id, NEW.customer_id, NEW.establishment_id)
  ON CONFLICT (order_id) DO NOTHING
  RETURNING order_id INTO v_inserted_order_id;

  IF v_inserted_order_id IS NULL THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.loyalty_card_progress (
    customer_id,
    establishment_id,
    stamps_collected
  )
  VALUES (NEW.customer_id, NEW.establishment_id, 1)
  ON CONFLICT (customer_id, establishment_id)
  DO UPDATE SET
    stamps_collected = public.loyalty_card_progress.stamps_collected + 1,
    updated_at = now()
  RETURNING stamps_collected INTO v_stamps_collected;

  IF v_stamps_collected >= v_settings.loyalty_stamps_required THEN
    INSERT INTO public.establishment_loyalty_rewards (
      order_id,
      customer_id,
      establishment_id,
      amount
    )
    VALUES (
      NEW.id,
      NEW.customer_id,
      NEW.establishment_id,
      v_settings.loyalty_reward_amount
    )
    RETURNING id INTO v_reward_id;

    SELECT name
    INTO v_establishment_name
    FROM public.establishments
    WHERE id = NEW.establishment_id;

    INSERT INTO public.wallet_transactions (
      user_id,
      amount,
      type,
      status,
      description,
      order_id
    )
    VALUES (
      NEW.customer_id,
      v_settings.loyalty_reward_amount,
      'credit'::public.wallet_transaction_type,
      'confirmed',
      'Recompensa de fidelidade - ' || COALESCE(v_establishment_name, 'estabelecimento'),
      NEW.id
    )
    RETURNING id INTO v_wallet_transaction_id;

    UPDATE public.establishment_loyalty_rewards
    SET wallet_transaction_id = v_wallet_transaction_id
    WHERE id = v_reward_id;

    UPDATE public.loyalty_card_progress
    SET
      stamps_collected = 0,
      rewards_earned = rewards_earned + 1,
      last_reward_at = now(),
      updated_at = now()
    WHERE customer_id = NEW.customer_id
      AND establishment_id = NEW.establishment_id;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.award_loyalty_reward_for_order() FROM PUBLIC;

CREATE TRIGGER award_loyalty_reward_after_paid_delivery
  AFTER INSERT OR UPDATE OF status, payment_status, customer_id, establishment_id
  ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.award_loyalty_reward_for_order();
