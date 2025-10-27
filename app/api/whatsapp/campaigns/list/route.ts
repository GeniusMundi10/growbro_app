import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";

/**
 * GET /api/whatsapp/campaigns/list?ai_id=...
 * Fetches all campaigns for a given AI
 */
export async function GET(req: NextRequest) {
  const supabase = createRouteHandlerClient({ cookies });
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const url = new URL(req.url);
    const ai_id = url.searchParams.get("ai_id");

    let query = supabase
      .from("whatsapp_campaigns")
      .select(`
        *,
        whatsapp_templates (
          template_name,
          status
        )
      `)
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (ai_id) {
      // Validate ai_id belongs to user
      const { data: validate } = await supabase
        .from("business_info")
        .select("id")
        .eq("user_id", user.id)
        .eq("id", ai_id)
        .maybeSingle();

      if (!validate?.id) {
        return NextResponse.json(
          { success: false, error: "Invalid ai_id for user" },
          { status: 403 }
        );
      }

      query = query.eq("ai_id", ai_id);
    }

    const { data: campaigns, error } = await query;

    if (error) {
      console.error("[Campaigns] List error:", error);
      return NextResponse.json(
        { success: false, error: "Failed to fetch campaigns" },
        { status: 500 }
      );
    }

    // Format response
    const formatted = (campaigns || []).map((c: any) => {
      const template = Array.isArray(c.whatsapp_templates)
        ? c.whatsapp_templates[0]
        : c.whatsapp_templates;

      return {
        id: c.id,
        campaign_name: c.campaign_name,
        template_name: template?.template_name || "Unknown",
        template_status: template?.status,
        status: c.status,
        total_recipients: c.total_recipients,
        sent_count: c.sent_count,
        delivered_count: c.delivered_count,
        read_count: c.read_count,
        replied_count: c.replied_count,
        failed_count: c.failed_count,
        scheduled_at: c.scheduled_at,
        started_at: c.started_at,
        completed_at: c.completed_at,
        created_at: c.created_at,
        updated_at: c.updated_at
      };
    });

    return NextResponse.json({
      success: true,
      campaigns: formatted,
      total: formatted.length
    });

  } catch (error: any) {
    console.error("[Campaigns] List error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Internal server error" },
      { status: 500 }
    );
  }
}
