ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS driver_id_back_photo_url TEXT;
