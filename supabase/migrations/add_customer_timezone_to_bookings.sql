-- Add customer timezone column to bookings table
-- This stores the timezone of the customer who made the booking (e.g., 'America/New_York')
ALTER TABLE bookings 
ADD COLUMN IF NOT EXISTS customer_timezone TEXT DEFAULT 'UTC';

-- Add timezone column to business_info table
-- This stores the specific timezone setting for the business owner
-- This is useful for users who don't have Google Calendar connected but want to see times in a specific timezone
ALTER TABLE business_info 
ADD COLUMN IF NOT EXISTS timezone TEXT DEFAULT 'UTC';

-- Add comments for documentation
COMMENT ON COLUMN bookings.customer_timezone IS 'Customer timezone from phone number (IANA format)';
COMMENT ON COLUMN business_info.timezone IS 'Business owner timezone (IANA format)';
