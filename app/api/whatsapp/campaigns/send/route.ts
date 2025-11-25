import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";

type LeadRecord = {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  custom_attributes: Record<string, any> | null;
};

type VariableMappingEntry = {
  source: "lead_field" | "custom_attribute" | "static";
  field?: "name" | "email" | "phone";
  attribute?: string;
  value?: string;
  fallback_value?: string | null;
};

type CampaignMessageRecord = {
  id: string;
  phone_number: string;
  end_user_id: string;
  conversation_id: string | null;
};

const resolvePlaceholderValue = (config: VariableMappingEntry, lead: LeadRecord): string | null => {
  let rawValue: unknown = null;

  switch (config.source) {
    case "lead_field":
      if (config.field) {
        rawValue = lead[config.field];
      }
      break;
    case "custom_attribute":
      if (config.attribute) {
        rawValue = lead.custom_attributes?.[config.attribute] ?? null;
      }
      break;
    case "static":
      rawValue = config.value ?? null;
      break;
    default:
      rawValue = null;
  }

  if (rawValue === null || typeof rawValue === "undefined" || rawValue === "") {
    if (config.fallback_value && config.fallback_value.trim().length > 0) {
      return config.fallback_value.trim();
    }
    return null;
  }

  if (Array.isArray(rawValue)) {
    return rawValue.join(", ");
  }

  if (typeof rawValue === "object") {
    return JSON.stringify(rawValue);
  }

  return String(rawValue).trim();
};

const buildBodyParameters = (
  variableMapping: Record<string, VariableMappingEntry> | null,
  lead: LeadRecord
): { success: true; parameters: any[] } | { success: false; error: string } => {
  if (!variableMapping || Object.keys(variableMapping).length === 0) {
    return { success: true, parameters: [] };
  }

  const sortedPlaceholders = Object.keys(variableMapping)
    .filter((key) => /^\d+$/.test(key))
    .sort((a, b) => Number(a) - Number(b));

  const parameters: any[] = [];

  for (const placeholder of sortedPlaceholders) {
    const config = variableMapping[placeholder];
    const value = resolvePlaceholderValue(config, lead);

    if (!value) {
      return {
        success: false,
        error: `Missing value for placeholder {{${placeholder}}}`
      };
    }

    parameters.push({
      type: "text",
      text: value
    });
  }

  return { success: true, parameters };
};

const renderTemplateBodyText = (bodyText: string | null | undefined, parameters: any[]): string => {
  if (!bodyText) return "";

  let rendered = bodyText;
  parameters.forEach((param, index) => {
    const placeholder = `{{${index + 1}}}`;
    const value = typeof param?.text === "string" ? param.text : "";
    if (!value) {
      rendered = rendered.split(placeholder).join("");
    } else {
      rendered = rendered.split(placeholder).join(value);
    }
  });

  return rendered;
};

const composeCampaignMessageContent = (
  template: any,
  bodyParameters: any[]
): string => {
  const segments: string[] = [];
  const headerType = (template?.header_type || "").toUpperCase();

  if (headerType === "TEXT" && template?.header_text) {
    segments.push(template.header_text);
  } else if (["IMAGE", "VIDEO", "DOCUMENT"].includes(headerType)) {
    if (template?.header_text) {
      segments.push(template.header_text);
    }
  }

  const body = renderTemplateBodyText(template?.body_text || "", bodyParameters);
  if (body) {
    segments.push(body);
  }

  if (template?.footer_text) {
    segments.push(template.footer_text);
  }

  return segments.join("\n").trim();
};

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
          header_media_url,
          header_media_handle,
          header_media_file_name,
          header_media_content_type,
          header_media_media_id,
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
      .select("id, phone_number, end_user_id, conversation_id")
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

    const campaignMessages: CampaignMessageRecord[] = (messages as CampaignMessageRecord[]) || [];

    const rawMapping = campaign.variable_mapping;
    const campaignVariableMapping: Record<string, VariableMappingEntry> =
      rawMapping && typeof rawMapping === "object"
        ? rawMapping as Record<string, VariableMappingEntry>
        : {};

    const endUserIds = Array.from(
      new Set(
        messages
          .map((msg) => msg.end_user_id)
          .filter((id): id is string => typeof id === "string" && id.length > 0)
      )
    );

    let leadMap = new Map<string, LeadRecord>();

    if (endUserIds.length > 0) {
      const { data: leadRows, error: leadFetchError } = await supabase
        .from("end_users")
        .select("id, name, email, phone, custom_attributes")
        .in("id", endUserIds);

      if (leadFetchError) {
        console.error("[Campaign] Failed to load leads for personalization", leadFetchError);
      }

      if (leadRows) {
        leadMap = new Map(leadRows.map((lead) => [lead.id, lead as LeadRecord]));
      }
    }

    // Send messages (batch processing)
    let sentCount = 0;
    let deliveredCount = 0;
    let failedCount = 0;

    const metaUrl = `https://graph.facebook.com/v19.0/${integration.phone_number_id}/messages`;

    const resolveHeaderComponent = () => {
      // Priority 1: Campaign image override (if provided)
      if (campaign.image_url) {
        return {
          type: "header",
          parameters: [
            {
              type: "image",
              image: {
                link: campaign.image_url
              }
            }
          ]
        };
      }

      // Priority 2: Template's default media
      if (!template) return null;
      const headerType = (template.header_type || "").toUpperCase();

      const mediaHandle: string | null = template.header_media_handle || null;
      const mediaUrl: string | null = template.header_media_url || null;
      const mediaId: string | null = template.header_media_media_id || null;
      if (!mediaId && !mediaHandle && !mediaUrl) return null;

      if (headerType === "IMAGE") {
        return {
          type: "header",
          parameters: [
            {
              type: "image",
              image: mediaUrl
                ? { link: mediaUrl }
                : mediaHandle
                  ? { id: mediaHandle }
                  : { id: mediaId as string }
            }
          ]
        };
      }
      if (headerType === "VIDEO") {
        return {
          type: "header",
          parameters: [
            {
              type: "video",
              video: mediaUrl
                ? { link: mediaUrl }
                : mediaHandle
                  ? { id: mediaHandle }
                  : { id: mediaId as string }
            }
          ]
        };
      }
      if (headerType === "DOCUMENT") {
        const fileName = template.header_media_file_name
          || (mediaUrl ? mediaUrl.split("/").pop() : null)
          || "document.pdf";
        return {
          type: "header",
          parameters: [
            {
              type: "document",
              document: mediaUrl
                ? { link: mediaUrl, filename: fileName }
                : mediaHandle
                  ? { id: mediaHandle, filename: fileName }
                  : { id: mediaId as string, filename: fileName }
            }
          ]
        };
      }
      return null;
    };

    const headerComponent = resolveHeaderComponent();

    for (const message of campaignMessages) {
      try {
        // Format phone number (remove + if present, ensure it starts with country code)
        const toPhone = message.phone_number.replace(/\+/g, '').replace(/\s/g, '');

        const lead = leadMap.get(message.end_user_id);

        if (!lead) {
          await supabase
            .from("campaign_messages")
            .update({
              status: "FAILED",
              error_message: "Lead record not found"
            })
            .eq("id", message.id);

          failedCount++;
          continue;
        }

        const personalization = buildBodyParameters(campaignVariableMapping, lead);

        if (!personalization.success) {
          await supabase
            .from("campaign_messages")
            .update({
              status: "FAILED",
              error_message: personalization.error
            })
            .eq("id", message.id);

          failedCount++;
          continue;
        }

        // Build template message payload
        const payload: Record<string, any> = {
          messaging_product: "whatsapp",
          to: toPhone,
          type: "template",
          template: {
            name: template.template_name,
            language: {
              code: template.language || "en"  // Use template's language, fallback to "en"
            }
          }
        };

        const templateComponents: any[] = [];

        if (headerComponent) {
          templateComponents.push(headerComponent);
        }

        if (personalization.parameters.length > 0) {
          templateComponents.push({
            type: "body",
            parameters: personalization.parameters
          });
        }

        // Add button components if template has buttons
        if (template.buttons && Array.isArray(template.buttons) && template.buttons.length > 0) {
          const buttonParameters: any[] = [];

          template.buttons.forEach((button: any, index: number) => {
            if (button.type === "FLOW") {
              // Extract flow_id from the button parameters if available
              // Note: The template structure from Meta/DB should have the flow_id
              const flowId = button.flow_id || "unknown";

              buttonParameters.push({
                type: "button",
                sub_type: "flow",
                index: index.toString(),
                parameters: [
                  {
                    type: "action",
                    action: {
                      // Embed flow_id in the token so backend knows which flow to load
                      flow_token: `flow_${flowId}_campaign_${campaign_id}_msg_${message.id}`,
                      flow_action: "data_exchange",  // Enable dynamic data exchange
                      flow_action_data: {
                        flow_id: flowId,
                        campaign_id: campaign_id,
                        message_id: message.id,
                        end_user_id: message.end_user_id
                      }
                    }
                  }
                ]
              });
            }
          });

          if (buttonParameters.length > 0) {
            templateComponents.push(...buttonParameters);
          }
        }

        if (templateComponents.length > 0) {
          payload.template.components = templateComponents;
        }

        console.log("[Campaign] Sending message payload:", JSON.stringify(payload, null, 2));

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

          // Create or update conversation record
          let conversationId: string | null = message.conversation_id || null;

          if (!conversationId) {
            const { data: existingConv } = await supabase
              .from("conversations")
              .select("id")
              .eq("ai_id", campaign.ai_id)
              .eq("end_user_id", message.end_user_id)
              .maybeSingle();

            conversationId = existingConv?.id || null;
          }

          if (!conversationId) {
            const timestamp = new Date().toISOString();
            const { data: newConv, error: conversationInsertError } = await supabase
              .from("conversations")
              .insert({
                ai_id: campaign.ai_id,
                client_id: user.id,
                end_user_id: message.end_user_id,
                started_at: timestamp,
                ended_at: timestamp,
                metadata: {
                  source: "whatsapp_campaign"
                },
                unread_count: 0
              })
              .select("id")
              .single();

            if (conversationInsertError) {
              console.error(
                `[Campaign] Failed to create conversation for campaign message ${message.id}:`,
                conversationInsertError
              );
            }

            conversationId = newConv?.id || null;
          }

          if (conversationId) {
            await supabase
              .from("campaign_messages")
              .update({ conversation_id: conversationId })
              .eq("id", message.id);

            const bodyParams = personalization.parameters;
            const content = composeCampaignMessageContent(template, bodyParams);

            const headerType = (template?.header_type || "").toUpperCase();
            const hasMedia = ["IMAGE", "VIDEO", "DOCUMENT"].includes(headerType);

            const metadata: Record<string, any> = {
              source: "whatsapp_campaign",
              campaign_id: campaign.id,
              campaign_message_id: message.id,
              template_name: template.template_name,
              language_code: payload.template.language?.code || "en",
              personalization: bodyParams
            };

            if (hasMedia) {
              metadata.media = {
                type: headerType,
                url: template.header_media_url || null,
                media_id: template.header_media_media_id || null,
                handle: template.header_media_handle || null,
                file_name: template.header_media_file_name || null,
                content_type: template.header_media_content_type || null
              };
            }

            await supabase.from("messages").insert({
              conversation_id: conversationId,
              ai_id: campaign.ai_id,
              client_id: user.id,
              sender: "bot",
              content,
              message_type: "whatsapp",
              timestamp: new Date().toISOString(),
              metadata
            });

            await supabase
              .from("conversations")
              .update({
                ended_at: new Date().toISOString(),
                unread_count: 0
              })
              .eq("id", conversationId);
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
