-- Adds flexible attributes for leads and variable mapping for campaigns
ALTER TABLE public.end_users
ADD COLUMN IF NOT EXISTS custom_attributes JSONB DEFAULT '{}'::jsonb;

ALTER TABLE public.whatsapp_campaigns
ADD COLUMN IF NOT EXISTS variable_mapping JSONB;

CREATE INDEX IF NOT EXISTS idx_end_users_custom_attributes ON public.end_users USING GIN (custom_attributes);
