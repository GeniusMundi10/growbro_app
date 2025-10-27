import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";

/**
 * POST /api/whatsapp/campaigns/send
 * Sends WhatsApp template messages to all recipients in a campaign
 */
export async function POST(req: NextRequest) {
  const supabase = createRouteHandlerClient({ cookies });
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { campaign_id } = body;

    if (!campaign_id) {
      return NextResponse.json(
        { success: false, error: "Missing campaign_id" },
        { status: 400 }
      );
    }

    // Fetch campaign with template details
    const { data: campaign, error: campaignError } = await supabase
      .from("whatsapp_campaigns")
      .select(`
        *,
        whatsapp_templates (
          template_name,
          template_id,
          status,
          body_text,
          header_type,
          header_text,
          footer_text,
          buttons
        )
      `)
      .eq("id", campaign_id)
      .eq("user_id", user.id)
      .single();

    if (campaignError || !campaign) {
      return NextResponse.json(
        { success: false, error: "Campaign not found" },
        { status: 404 }
      );
    }

    if (campaign.status === "COMPLETED") {
      return NextResponse.json(
        { success: false, error: "Campaign already completed" },
        { status: 400 }
      );
    }

    if (campaign.status === "SENDING") {
      return NextResponse.json(
        { success: false, error: "Campaign is already being sent" },
        { status: 400 }
      );
    }

    const template = Array.isArray(campaign.whatsapp_templates) 
      ? campaign.whatsapp_templates[0] 
      : campaign.whatsapp_templates;

    if (!template || template.status !== "APPROVED") {
      return NextResponse.json(
        { success: false, error: "Template is not approved" },
        { status: 400 }
      );
    }

    // Get WhatsApp integration credentials
    const { data: integration } = await supabase
      .from("whatsapp_integrations")
      .select("phone_number_id, business_token")
      .eq("user_id", user.id)
      .eq("ai_id", campaign.ai_id)
      .maybeSingle();

    if (!integration?.phone_number_id || !integration?.business_token) {
      return NextResponse.json(
        { success: false, error: "WhatsApp integration not found" },
        { status: 404 }
      );
    }

    // Update campaign status to SENDING
    await supabase
      .from("whatsapp_campaigns")
      .update({
        status: "SENDING",
        started_at: new Date().toISOString()
      })
      .eq("id", campaign_id);

    // Fetch pending campaign messages
    const { data: messages } = await supabase
      .from("campaign_messages")
      .select("id, phone_number, end_user_id")
      .eq("campaign_id", campaign_id)
      .eq("status", "PENDING");

    if (!messages || messages.length === 0) {
      await supabase
        .from("whatsapp_campaigns")
        .update({ status: "COMPLETED", completed_at: new Date().toISOString() })
        .eq("id", campaign_id);

      return NextResponse.json({
        success: true,
        message: "No pending messages to send",
        sent_count: 0
      });
    }

    // Send messages (batch processing)
    let sentCount = 0;
    let deliveredCount = 0;
    let failedCount = 0;

    const metaUrl = `https://graph.facebook.com/v19.0/${integration.phone_number_id}/messages`;

    for (const message of messages) {
      try {
        // Format phone number (remove + if present, ensure it starts with country code)
        const toPhone = message.phone_number.replace(/\+/g, '').replace(/\s/g, '');

        // Build template message payload
        const payload = {
          messaging_product: "whatsapp",
          to: toPhone,
          type: "template",
          template: {
            name: template.template_name,
            language: {
              code: "en" // TODO: Make this dynamic based on template language
            }
          }
        };

        const response = await fetch(metaUrl, {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${integration.business_token}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify(payload)
        });

        const result = await response.json();

        if (response.ok && result.messages?.[0]?.id) {
          // Message sent successfully
          await supabase
            .from("campaign_messages")
            .update({
              status: "SENT",
              message_id: result.messages[0].id,
              sent_at: new Date().toISOString()
            })
            .eq("id", message.id);

          sentCount++;
          deliveredCount++; // Optimistically count as delivered (webhook will update)

          // Create or update conversation record
          const { data: existingConv } = await supabase
            .from("conversations")
            .select("id")
            .eq("ai_id", campaign.ai_id)
            .eq("end_user_id", message.end_user_id)
            .maybeSingle();

          if (!existingConv) {
            const { data: newConv } = await supabase
              .from("conversations")
              .insert({
                ai_id: campaign.ai_id,
                client_id: user.id,
                end_user_id: message.end_user_id,
                platform: "whatsapp",
                status: "active"
              })
              .select("id")
              .single();

            if (newConv) {
              await supabase
                .from("campaign_messages")
                .update({ conversation_id: newConv.id })
                .eq("id", message.id);
            }
          } else {
            await supabase
              .from("campaign_messages")
              .update({ conversation_id: existingConv.id })
              .eq("id", message.id);
          }

        } else {
          // Message failed
          const errorMsg = result.error?.message || "Unknown error";
          await supabase
            .from("campaign_messages")
            .update({
              status: "FAILED",
              error_message: errorMsg
            })
            .eq("id", message.id);

          failedCount++;
          console.error(`[Campaign] Failed to send to ${toPhone}:`, errorMsg);
        }

        // Rate limiting: small delay between messages
        await new Promise(resolve => setTimeout(resolve, 100));

      } catch (error: any) {
        console.error(`[Campaign] Error sending message ${message.id}:`, error);
        await supabase
          .from("campaign_messages")
          .update({
            status: "FAILED",
            error_message: error?.message || "Send error"
          })
          .eq("id", message.id);
        failedCount++;
      }
    }

    // Update campaign statistics and status
    await supabase
      .from("whatsapp_campaigns")
      .update({
        status: "COMPLETED",
        completed_at: new Date().toISOString(),
        sent_count: sentCount,
        delivered_count: deliveredCount,
        failed_count: failedCount
      })
      .eq("id", campaign_id);

    return NextResponse.json({
      success: true,
      campaign_id,
      sent_count: sentCount,
      delivered_count: deliveredCount,
      failed_count: failedCount,
      total_recipients: messages.length,
      message: `Campaign completed. ${sentCount} sent, ${failedCount} failed.`
    });

  } catch (error: any) {
    console.error("[Campaign] Send error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Internal server error" },
      { status: 500 }
    );
  }
}
