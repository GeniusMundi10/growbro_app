-- Add auto_responder_config column to whatsapp_integrations table
ALTER TABLE whatsapp_integrations
ADD COLUMN IF NOT EXISTS auto_responder_config JSONB DEFAULT '{"enabled": false}'::jsonb;
