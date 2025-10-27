import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";

/**
 * POST /api/whatsapp/campaigns/create
 * Creates a new bulk WhatsApp campaign
 */
export async function POST(req: NextRequest) {
  const supabase = createRouteHandlerClient({ cookies });
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const {
      ai_id,
      campaign_name,
      template_id,
      lead_ids = [],
      scheduled_at
    } = body;

    // Validate required fields
    if (!ai_id || !campaign_name || !template_id) {
      return NextResponse.json(
        { success: false, error: "Missing required fields: ai_id, campaign_name, template_id" },
        { status: 400 }
      );
    }

    if (!Array.isArray(lead_ids) || lead_ids.length === 0) {
      return NextResponse.json(
        { success: false, error: "At least one recipient (lead_id) is required" },
        { status: 400 }
      );
    }

    // Validate ai_id belongs to user
    const { data: bizInfo } = await supabase
      .from("business_info")
      .select("id")
      .eq("user_id", user.id)
      .eq("id", ai_id)
      .maybeSingle();

    if (!bizInfo?.id) {
      return NextResponse.json(
        { success: false, error: "Invalid ai_id for user" },
        { status: 403 }
      );
    }

    // Validate template exists and belongs to user
    const { data: template } = await supabase
      .from("whatsapp_templates")
      .select("id, template_name, status")
      .eq("id", template_id)
      .eq("user_id", user.id)
      .eq("ai_id", ai_id)
      .maybeSingle();

    if (!template) {
      return NextResponse.json(
        { success: false, error: "Template not found or does not belong to this AI" },
        { status: 404 }
      );
    }

    if (template.status !== "APPROVED") {
      return NextResponse.json(
        { success: false, error: `Template must be APPROVED before sending. Current status: ${template.status}` },
        { status: 400 }
      );
    }

    // Validate leads belong to user and have phone numbers
    const { data: leads, error: leadsError } = await supabase
      .from("end_users")
      .select("id, name, phone")
      .in("id", lead_ids)
      .eq("client_id", user.id)
      .not("phone", "is", null);

    if (leadsError || !leads || leads.length === 0) {
      return NextResponse.json(
        { success: false, error: "No valid leads found with phone numbers" },
        { status: 404 }
      );
    }

    if (leads.length !== lead_ids.length) {
      console.warn(`[Campaign] ${lead_ids.length - leads.length} leads filtered out (missing phone or not owned)`);
    }

    // Create campaign
    const campaignStatus = scheduled_at ? "SCHEDULED" : "DRAFT";
    const { data: campaign, error: campaignError } = await supabase
      .from("whatsapp_campaigns")
      .insert({
        user_id: user.id,
        ai_id,
        campaign_name,
        template_id,
        target_leads: lead_ids,
        total_recipients: leads.length,
        status: campaignStatus,
        scheduled_at: scheduled_at || null
      })
      .select()
      .single();

    if (campaignError || !campaign) {
      console.error("[Campaign] Create error:", campaignError);
      return NextResponse.json(
        { success: false, error: "Failed to create campaign" },
        { status: 500 }
      );
    }

    // Create campaign_messages records for each lead
    const campaignMessages = leads.map((lead) => ({
      campaign_id: campaign.id,
      end_user_id: lead.id,
      phone_number: lead.phone,
      template_name: template.template_name,
      status: "PENDING"
    }));

    const { error: messagesError } = await supabase
      .from("campaign_messages")
      .insert(campaignMessages);

    if (messagesError) {
      console.error("[Campaign] Messages insert error:", messagesError);
      // Rollback campaign creation
      await supabase.from("whatsapp_campaigns").delete().eq("id", campaign.id);
      return NextResponse.json(
        { success: false, error: "Failed to create campaign messages" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      campaign_id: campaign.id,
      campaign_name: campaign.campaign_name,
      total_recipients: leads.length,
      status: campaignStatus,
      message: scheduled_at 
        ? `Campaign scheduled for ${new Date(scheduled_at).toLocaleString()}`
        : "Campaign created. Use /send endpoint to start sending."
    });

  } catch (error: any) {
    console.error("[Campaign] Create error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Internal server error" },
      { status: 500 }
    );
  }
}
