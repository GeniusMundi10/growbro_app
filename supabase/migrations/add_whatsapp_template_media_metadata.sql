-- Track extra metadata for uploaded header media assets
ALTER TABLE public.whatsapp_templates
  ADD COLUMN IF NOT EXISTS header_media_file_name text,
  ADD COLUMN IF NOT EXISTS header_media_content_type text;
