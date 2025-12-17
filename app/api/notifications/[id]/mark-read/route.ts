import { NextRequest, NextResponse } from 'next/server';
import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';

// POST - Mark single notification as read
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const notificationId = params.id;

    const supabase = createRouteHandlerClient({ cookies });
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Mark notification as read
    const { error } = await supabase
      .from('conversation_notifications')
      .update({ is_read: true })
      .eq('id', notificationId)
      .eq('user_id', user.id); // Ensure user owns this notification

    if (error) {
      console.error('[Mark Read] Error:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      message: 'Notification marked as read',
    });

  } catch (error) {
    console.error('[Mark Read] API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// PUT - Mark all notifications as read for a conversation
export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const conversationId = params.id;

    const supabase = createRouteHandlerClient({ cookies });
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Mark all notifications for this conversation as read
    const { error } = await supabase
      .from('conversation_notifications')
      .update({ is_read: true })
      .eq('conversation_id', conversationId)
      .eq('user_id', user.id);

    if (error) {
      console.error('[Mark All Read] Error:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Also reset unread count on conversation (if function exists)
    try {
      await supabase.rpc('reset_unread_count', { conv_id: conversationId });
    } catch (rpcError) {
      // Function might not exist, ignore
      console.log('[Mark All Read] RPC call failed (likely function not found):', rpcError);
    }

    return NextResponse.json({
      success: true,
      message: 'All notifications marked as read',
    });

  } catch (error) {
    console.error('[Mark All Read] API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
