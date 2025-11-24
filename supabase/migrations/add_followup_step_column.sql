-- Add followup_step column to campaign_messages table
-- This tracks which step of the follow-up sequence the user is currently on (0 = initial message sent, 1 = first follow-up sent, etc.)

DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'campaign_messages' AND column_name = 'followup_step') THEN 
        ALTER TABLE campaign_messages ADD COLUMN followup_step INTEGER DEFAULT 0; 
    END IF; 
END $$;
