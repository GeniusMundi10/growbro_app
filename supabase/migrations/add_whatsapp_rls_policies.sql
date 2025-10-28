-- Enable RLS and create policies for WhatsApp messaging tables
-- Run this in Supabase SQL Editor

-- ============================================================================
-- whatsapp_templates
-- ============================================================================
ALTER TABLE public.whatsapp_templates ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if any
DROP POLICY IF EXISTS "Users can view own templates" ON public.whatsapp_templates;
DROP POLICY IF EXISTS "Users can insert own templates" ON public.whatsapp_templates;
DROP POLICY IF EXISTS "Users can update own templates" ON public.whatsapp_templates;
DROP POLICY IF EXISTS "Users can delete own templates" ON public.whatsapp_templates;

-- Create policies
CREATE POLICY "Users can view own templates"
  ON public.whatsapp_templates
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own templates"
  ON public.whatsapp_templates
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own templates"
  ON public.whatsapp_templates
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own templates"
  ON public.whatsapp_templates
  FOR DELETE
  USING (auth.uid() = user_id);

-- ============================================================================
-- whatsapp_campaigns
-- ============================================================================
ALTER TABLE public.whatsapp_campaigns ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if any
DROP POLICY IF EXISTS "Users can view own campaigns" ON public.whatsapp_campaigns;
DROP POLICY IF EXISTS "Users can insert own campaigns" ON public.whatsapp_campaigns;
DROP POLICY IF EXISTS "Users can update own campaigns" ON public.whatsapp_campaigns;
DROP POLICY IF EXISTS "Users can delete own campaigns" ON public.whatsapp_campaigns;

-- Create policies
CREATE POLICY "Users can view own campaigns"
  ON public.whatsapp_campaigns
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own campaigns"
  ON public.whatsapp_campaigns
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own campaigns"
  ON public.whatsapp_campaigns
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own campaigns"
  ON public.whatsapp_campaigns
  FOR DELETE
  USING (auth.uid() = user_id);

-- ============================================================================
-- campaign_messages
-- ============================================================================
ALTER TABLE public.campaign_messages ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if any
DROP POLICY IF EXISTS "Users can view campaign messages" ON public.campaign_messages;
DROP POLICY IF EXISTS "Users can insert campaign messages" ON public.campaign_messages;
DROP POLICY IF EXISTS "Users can update campaign messages" ON public.campaign_messages;
DROP POLICY IF EXISTS "Users can delete campaign messages" ON public.campaign_messages;

-- Create policies (via campaign ownership)
CREATE POLICY "Users can view campaign messages"
  ON public.campaign_messages
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.whatsapp_campaigns
      WHERE whatsapp_campaigns.id = campaign_messages.campaign_id
        AND whatsapp_campaigns.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert campaign messages"
  ON public.campaign_messages
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.whatsapp_campaigns
      WHERE whatsapp_campaigns.id = campaign_messages.campaign_id
        AND whatsapp_campaigns.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update campaign messages"
  ON public.campaign_messages
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.whatsapp_campaigns
      WHERE whatsapp_campaigns.id = campaign_messages.campaign_id
        AND whatsapp_campaigns.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.whatsapp_campaigns
      WHERE whatsapp_campaigns.id = campaign_messages.campaign_id
        AND whatsapp_campaigns.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete campaign messages"
  ON public.campaign_messages
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.whatsapp_campaigns
      WHERE whatsapp_campaigns.id = campaign_messages.campaign_id
        AND whatsapp_campaigns.user_id = auth.uid()
    )
  );
