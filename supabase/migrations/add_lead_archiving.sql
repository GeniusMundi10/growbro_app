-- Add soft archiving support for leads
-- This allows users to archive leads instead of permanently deleting them
-- Archived leads are hidden from the main view but can be restored

-- Add archived_at column to end_users table
ALTER TABLE public.end_users
ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ DEFAULT NULL;

-- Add index for faster filtering of archived leads
CREATE INDEX IF NOT EXISTS idx_end_users_archived_at 
ON public.end_users(archived_at) 
WHERE archived_at IS NOT NULL;

-- Add index for active (non-archived) leads
CREATE INDEX IF NOT EXISTS idx_end_users_active 
ON public.end_users(client_id, archived_at) 
WHERE archived_at IS NULL;

-- Add comment explaining the column
COMMENT ON COLUMN public.end_users.archived_at IS 'Timestamp when the lead was archived. NULL means the lead is active.';
