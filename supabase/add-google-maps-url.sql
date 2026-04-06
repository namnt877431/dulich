-- Add google_maps_url column to itinerary_items
ALTER TABLE public.itinerary_items
  ADD COLUMN IF NOT EXISTS google_maps_url text;
