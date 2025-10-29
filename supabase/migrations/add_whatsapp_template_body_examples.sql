-- Add body_examples column to whatsapp_templates to store sample variable values
ALTER TABLE public.whatsapp_templates
  ADD COLUMN IF NOT EXISTS body_examples text[] DEFAULT '{}';
