-- Add parameter_format column to whatsapp_templates to store named/positional format
ALTER TABLE public.whatsapp_templates
  ADD COLUMN IF NOT EXISTS parameter_format text;
