-- Add follow-up configuration to campaigns
ALTER TABLE public.whatsapp_campaigns
ADD COLUMN IF NOT EXISTS followup_config JSONB DEFAULT NULL;

-- Add follow-up tracking to campaign messages
-- followup_status: 'PENDING', 'SENT', 'SKIPPED', 'FAILED'
ALTER TABLE public.campaign_messages
ADD COLUMN IF NOT EXISTS followup_status TEXT DEFAULT NULL,
ADD COLUMN IF NOT EXISTS followup_sent_at TIMESTAMPTZ DEFAULT NULL;

-- Index for faster lookup of pending follow-ups
CREATE INDEX IF NOT EXISTS idx_campaign_messages_followup_lookup 
ON public.campaign_messages (campaign_id, status, followup_status);
