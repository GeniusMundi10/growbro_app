import { NextRequest, NextResponse } from 'next/server';
import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';

// GET - Fetch notifications
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const unreadOnly = searchParams.get('unread') === 'true';
    const limit = parseInt(searchParams.get('limit') || '50');

    // Use the same pattern as other working API routes
    const supabase = createRouteHandlerClient({ cookies });

    // Get authenticated user from session cookies
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      console.error('[Notifications] Auth error:', authError);
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Query notifications for this user
    let query = supabase
      .from('conversation_notifications')
      .select(`
        id,
        conversation_id,
        message_id,
        user_id,
        message_preview,
        customer_name,
        is_read,
        created_at,
        link,
        type
      `)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (unreadOnly) {
      query = query.eq('is_read', false);
    }

    const { data: notifications, error } = await query;

    if (error) {
      console.error('[Notifications] Error fetching:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Get unread count
    const { count: unreadCount, error: countError } = await supabase
      .from('conversation_notifications')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('is_read', false);

    if (countError) {
      console.error('[Notifications] Error counting:', countError);
    }

    return NextResponse.json({
      notifications: notifications || [],
      unread_count: unreadCount || 0,
    });

  } catch (error) {
    console.error('[Notifications] API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST - Create notification (called by database trigger, not external services)
// Keeping this for potential future use, but primary creation is via DB trigger
export async function POST(request: NextRequest) {
  try {
    const { conversation_id, message_id, user_id, message_preview, customer_name } = await request.json();

    if (!conversation_id || !message_id || !user_id) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    const supabase = createRouteHandlerClient({ cookies });

    // Check if notification already exists
    const { data: existing } = await supabase
      .from('conversation_notifications')
      .select('id')
      .eq('conversation_id', conversation_id)
      .eq('message_id', message_id)
      .eq('user_id', user_id)
      .single();

    if (existing) {
      return NextResponse.json({
        success: true,
        message: 'Notification already exists',
        notification_id: existing.id,
      });
    }

    // Create notification
    const { data, error } = await supabase
      .from('conversation_notifications')
      .insert({
        conversation_id,
        message_id,
        user_id,
        message_preview: message_preview || '',
        customer_name: customer_name || 'Customer',
        is_read: false,
      })
      .select()
      .single();

    if (error) {
      console.error('[Notifications] Error creating:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      notification_id: data.id,
    });

  } catch (error) {
    console.error('[Notifications] Create error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
