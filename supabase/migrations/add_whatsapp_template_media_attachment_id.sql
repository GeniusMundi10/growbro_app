-- Store reusable Meta media attachment ID for template headers
ALTER TABLE public.whatsapp_templates
  ADD COLUMN IF NOT EXISTS header_media_media_id text;
