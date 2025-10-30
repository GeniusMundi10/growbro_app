-- Store Meta upload handle for media headers so campaigns can reference uploaded asset
ALTER TABLE public.whatsapp_templates
  ADD COLUMN IF NOT EXISTS header_media_handle text;
