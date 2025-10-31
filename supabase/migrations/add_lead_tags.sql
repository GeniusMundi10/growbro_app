-- Lead tags support for segmenting end users

CREATE TABLE IF NOT EXISTS public.lead_tags (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  color TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS lead_tags_user_lower_name_idx
  ON public.lead_tags (user_id, LOWER(name));

CREATE TABLE IF NOT EXISTS public.lead_tag_map (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  lead_id UUID NOT NULL REFERENCES public.end_users(id) ON DELETE CASCADE,
  tag_id UUID NOT NULL REFERENCES public.lead_tags(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  CONSTRAINT lead_tag_map_unique UNIQUE (lead_id, tag_id)
);

-- Automatically update updated_at on lead_tags
CREATE TRIGGER update_lead_tags_updated_at
  BEFORE UPDATE ON public.lead_tags
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Row level security policies
ALTER TABLE public.lead_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lead_tag_map ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own lead tags"
  ON public.lead_tags
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert lead tags"
  ON public.lead_tags
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own lead tags"
  ON public.lead_tags
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own lead tags"
  ON public.lead_tags
  FOR DELETE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can view lead tag mappings"
  ON public.lead_tag_map
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert lead tag mappings"
  ON public.lead_tag_map
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete lead tag mappings"
  ON public.lead_tag_map
  FOR DELETE
  USING (auth.uid() = user_id);
