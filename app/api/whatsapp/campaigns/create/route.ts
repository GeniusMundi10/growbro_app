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
      scheduled_at,
      variable_mapping: rawVariableMapping,
      followup_config
    } = body;

    const allowedLeadFields = new Set(["name", "email", "phone"]);

    const sanitizePlaceholderKey = (key: string) => {
      if (!key) return null;
      const cleaned = key.replace(/[{\s}]/g, "");
      return /^\d+$/.test(cleaned) ? cleaned : null;
    };

    let variableMapping: Record<string, any> | null = null;

    if (typeof rawVariableMapping !== "undefined" && rawVariableMapping !== null) {
      if (typeof rawVariableMapping !== "object" || Array.isArray(rawVariableMapping)) {
        return NextResponse.json(
          { success: false, error: "variable_mapping must be an object keyed by placeholder number" },
          { status: 400 }
        );
      }

      const sanitizedMapping: Record<string, any> = {};

      for (const [rawKey, config] of Object.entries(rawVariableMapping)) {
        const placeholderKey = sanitizePlaceholderKey(rawKey);
        if (!placeholderKey) {
          return NextResponse.json(
            { success: false, error: `Invalid placeholder key: ${rawKey}` },
            { status: 400 }
          );
        }

        if (!config || typeof config !== "object" || Array.isArray(config)) {
          return NextResponse.json(
            { success: false, error: `Invalid mapping config for placeholder ${rawKey}` },
            { status: 400 }
          );
        }

        const source = String((config as any).source || "").toLowerCase();
        const fallbackValue = typeof (config as any).fallback_value === "string" ? (config as any).fallback_value.trim() || null : null;

        if (!source || !["lead_field", "custom_attribute", "static"].includes(source)) {
          return NextResponse.json(
            { success: false, error: `Invalid source for placeholder ${rawKey}` },
            { status: 400 }
          );
        }

        if (source === "lead_field") {
          const field = String((config as any).field || "").toLowerCase();
          if (!allowedLeadFields.has(field)) {
            return NextResponse.json(
              { success: false, error: `Invalid lead field for placeholder ${rawKey}` },
              { status: 400 }
            );
          }
          sanitizedMapping[placeholderKey] = {
            source,
            field,
            fallback_value: fallbackValue
          };
        } else if (source === "custom_attribute") {
          const attribute = String((config as any).attribute || "").trim();
          if (!attribute) {
            return NextResponse.json(
              { success: false, error: `Missing attribute key for placeholder ${rawKey}` },
              { status: 400 }
            );
          }
          sanitizedMapping[placeholderKey] = {
            source,
            attribute,
            fallback_value: fallbackValue
          };
        } else {
          const value = typeof (config as any).value === "string" ? (config as any).value : null;
          if (!value) {
            return NextResponse.json(
              { success: false, error: `Static value required for placeholder ${rawKey}` },
              { status: 400 }
            );
          }
          sanitizedMapping[placeholderKey] = {
            source,
            value,
            fallback_value: fallbackValue
          };
        }
      }

      variableMapping = Object.keys(sanitizedMapping).length > 0 ? sanitizedMapping : {};
    }

    // Validate followup_config if provided
    if (followup_config !== null && followup_config !== undefined) {
      // Accept both old format (object) and new format (array)
      if (Array.isArray(followup_config)) {
        // Validate array format
        if (followup_config.length > 3) {
          return NextResponse.json(
            { success: false, error: "Maximum 3 follow-up steps allowed" },
            { status: 400 }
          );
        }

        for (let i = 0; i < followup_config.length; i++) {
          const step = followup_config[i];
          if (!step || typeof step !== 'object') {
            return NextResponse.json(
              { success: false, error: `Invalid follow-up step ${i + 1}` },
              { status: 400 }
            );
          }

          if (!step.template_id || typeof step.delay_hours !== 'number' || step.delay_hours <= 0) {
            return NextResponse.json(
              { success: false, error: `Follow-up step ${i + 1} must have a valid template_id and positive delay_hours` },
              { status: 400 }
            );
          }
        }
      } else if (typeof followup_config === 'object') {
        // Validate old single-step format (backward compatibility)
        if (followup_config.enabled && !followup_config.template_id) {
          return NextResponse.json(
            { success: false, error: "Follow-up config must have a template_id when enabled" },
            { status: 400 }
          );
        }
      } else {
        return NextResponse.json(
          { success: false, error: "followup_config must be an object or array" },
          { status: 400 }
        );
      }
    }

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
      .select("id, name, email, phone, custom_attributes")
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
        scheduled_at: scheduled_at || null,
        variable_mapping: variableMapping,
        followup_config: followup_config || null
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
