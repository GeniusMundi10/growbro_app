import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";

/**
 * POST /api/whatsapp/templates/create
 * Creates a new WhatsApp message template and submits it to Meta for approval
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
      template_name,
      category,
      language = 'en',
      body_text,
      header_type,
      header_text,
      header_media_url,
      footer_text,
      body_examples,
      parameter_format,
      button_type,
      buttons
    } = body;

    // Validate required fields
    if (!ai_id || !template_name || !category || !body_text) {
      return NextResponse.json(
        { success: false, error: "Missing required fields: ai_id, template_name, category, body_text" },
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

    // Check if template name already exists for this user/ai
    const { data: existing } = await supabase
      .from("whatsapp_templates")
      .select("id")
      .eq("user_id", user.id)
      .eq("ai_id", ai_id)
      .eq("template_name", template_name)
      .maybeSingle();

    if (existing) {
      return NextResponse.json(
        { success: false, error: `Template "${template_name}" already exists for this AI` },
        { status: 409 }
      );
    }

    // Get WhatsApp integration credentials
    const { data: integration } = await supabase
      .from("whatsapp_integrations")
      .select("waba_id, business_token")
      .eq("user_id", user.id)
      .eq("ai_id", ai_id)
      .maybeSingle();

    if (!integration?.waba_id || !integration?.business_token) {
      return NextResponse.json(
        { success: false, error: "WhatsApp integration not found for this AI" },
        { status: 404 }
      );
    }

    // Build Meta API template payload
    const components: any[] = [];

    // Add header component if provided
    if (header_type && (header_text || header_media_url)) {
      const headerComponent: any = { type: "HEADER" };
      
      if (header_type === "TEXT" && header_text) {
        headerComponent.format = "TEXT";
        headerComponent.text = header_text;
      } else if (["IMAGE", "VIDEO", "DOCUMENT"].includes(header_type) && header_media_url) {
        headerComponent.format = header_type;
        headerComponent.example = { header_handle: [header_media_url] };
      }
      
      components.push(headerComponent);
    }

    // Add body component (required)
    const bodyComponent: any = {
      type: "BODY",
      text: body_text
    };

    const bodyExampleValues = Array.isArray(body_examples) ? body_examples.filter((value) => typeof value === "string" && value.trim() !== "") : [];
    const normalizedParameterFormat = typeof parameter_format === "string" ? parameter_format.toLowerCase() : null;

    if (bodyExampleValues.length > 0) {
      if (normalizedParameterFormat === "named") {
        bodyComponent.example = {
          body_text_named_params: bodyExampleValues.map((example) => {
            const [paramName, paramValue] = example.split(":");
            if (!paramName || typeof paramValue === "undefined") {
              return null;
            }
            return {
              param_name: paramName.trim(),
              example: paramValue.trim()
            };
          }).filter(Boolean)
        };
      } else {
        bodyComponent.example = {
          body_text: [bodyExampleValues]
        };
      }
    }

    components.push(bodyComponent);

    // Add footer component if provided
    if (footer_text) {
      components.push({
        type: "FOOTER",
        text: footer_text
      });
    }

    // Add buttons if provided
    if (button_type && Array.isArray(buttons) && buttons.length > 0) {
      const buttonComponent: any = { type: "BUTTONS", buttons: [] };

      if (button_type === "QUICK_REPLY") {
        buttons.forEach((btn: any) => {
          if ((btn?.type || "").toUpperCase() === "QUICK_REPLY" && btn?.text) {
            buttonComponent.buttons.push({
              type: "QUICK_REPLY",
              text: btn.text
            });
          }
        });
      } else if (button_type === "CALL_TO_ACTION") {
        buttons.forEach((btn: any) => {
          const normalizedType = (btn?.type || "").toUpperCase();
          if (normalizedType === "PHONE_NUMBER" && btn?.text && btn?.phone_number) {
            buttonComponent.buttons.push({
              type: "PHONE_NUMBER",
              text: btn.text,
              phone_number: btn.phone_number
            });
          }
          if (normalizedType === "URL" && btn?.text && btn?.url) {
            buttonComponent.buttons.push({
              type: "URL",
              text: btn.text,
              url: btn.url
            });
          }
        });
      }

      if (buttonComponent.buttons.length > 0) {
        components.push(buttonComponent);
      }
    }

    // Submit template to Meta
    const metaUrl = `https://graph.facebook.com/v19.0/${integration.waba_id}/message_templates`;
    const metaPayload: Record<string, any> = {
      name: template_name,
      language,
      category: category.toUpperCase(),
      components
    };

    if (normalizedParameterFormat) {
      metaPayload.parameter_format = normalizedParameterFormat;
    }

    const metaResponse = await fetch(metaUrl, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${integration.business_token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(metaPayload)
    });

    const metaData = await metaResponse.json();

    if (!metaResponse.ok) {
      // Store as draft with error
      await supabase.from("whatsapp_templates").insert({
        user_id: user.id,
        ai_id,
        template_name,
        category: category.toUpperCase(),
        language,
        header_type,
        header_text,
        header_media_url,
        body_text,
        footer_text,
        body_examples: bodyExampleValues,
        parameter_format: normalizedParameterFormat,
        button_type,
        buttons,
        status: "DRAFT",
        rejection_reason: metaData?.error?.message || "Failed to submit to Meta",
        meta_status: metaData?.error?.type
      });

      return NextResponse.json(
        {
          success: false,
          error: metaData?.error?.message || "Failed to create template on Meta",
          meta_error: metaData?.error
        },
        { status: metaResponse.status }
      );
    }

    // Store template in DB with PENDING status
    const { data: template, error: dbError } = await supabase
      .from("whatsapp_templates")
      .insert({
        user_id: user.id,
        ai_id,
        template_name,
        template_id: metaData.id,
        category: category.toUpperCase(),
        language,
        header_type,
        header_text,
        header_media_url,
        body_text,
        footer_text,
        body_examples: bodyExampleValues,
        parameter_format: normalizedParameterFormat,
        button_type,
        buttons,
        status: "PENDING",
        meta_status: metaData.status || "PENDING",
        submitted_at: new Date().toISOString()
      })
      .select()
      .single();

    if (dbError) {
      console.error("[Templates] DB insert error:", dbError);
      return NextResponse.json(
        { success: false, error: "Template created on Meta but failed to save locally" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      template_id: template.id,
      meta_template_id: metaData.id,
      status: "PENDING",
      message: "Template submitted for approval. Review typically takes up to 24 hours."
    });

  } catch (error: any) {
    console.error("[Templates] Create error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Internal server error" },
      { status: 500 }
    );
  }
}
