import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";

const GRAPH_API_VERSION = "v19.0";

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
            recipient_phone,
            phone_number, // Accept both for backward compatibility
            flow_id,
            flow_cta = "Open", // Default value
            mode, // No default - will be determined by flow status
            header_text,
            body_text,
            footer_text,
            screen_id,
            screen_data,
            flow_token
        } = body;

        const phoneNumber = recipient_phone || phone_number; // Support both parameter names

        if (!ai_id || !phoneNumber || !flow_id) {
            return NextResponse.json(
                { success: false, error: "Missing required fields: ai_id, phone_number, flow_id" },
                { status: 400 }
            );
        }

        // 1. Get Flow from DB to get Meta ID and status
        const { data: flow } = await supabase
            .from("whatsapp_flows")
            .select("flow_id, status")
            .eq("id", flow_id)
            .maybeSingle();

        if (!flow || !flow.flow_id) {
            return NextResponse.json(
                { success: false, error: "Flow not found or not synced to Meta" },
                { status: 404 }
            );
        }

        const metaFlowId = flow.flow_id;

        // 2. Get Integration
        const { data: integration } = await supabase
            .from("whatsapp_integrations")
            .select("phone_number_id, business_token")
            .eq("user_id", user.id)
            .eq("ai_id", ai_id)
            .maybeSingle();

        if (!integration?.phone_number_id || !integration?.business_token) {
            return NextResponse.json(
                { success: false, error: "WhatsApp integration not found" },
                { status: 404 }
            );
        }

        // 3. Construct Message Payload
        // Use flow status to determine mode: DRAFT flows need mode: "draft", PUBLISHED flows need mode: "published"
        const flowMode = mode || (flow.status === "PUBLISHED" ? "published" : "draft");

        console.log("=== FLOW MODE DEBUG ===");
        console.log("Flow status from DB:", flow.status);
        console.log("Mode parameter:", mode);
        console.log("Calculated flowMode:", flowMode);
        console.log("======================");

        // Build minimal required parameters first
        const flowParameters: any = {
            flow_message_version: "3",
            flow_id: metaFlowId,
            flow_cta: flow_cta
        };

        // Only add mode if it's draft (published is default)
        if (flowMode === "draft") {
            flowParameters.mode = "draft";
            console.log("✓ Added mode: draft to parameters");
        } else {
            console.log("✗ Not adding mode (flowMode is:", flowMode, ")");
        }

        // Only add flow_token if provided, otherwise generate one for preview
        if (flow_token) {
            flowParameters.flow_token = flow_token;
        } else {
            // Generate a preview token so the backend can identify the flow
            flowParameters.flow_token = `flow_${flow_id}_preview`;
            console.log("✓ Generated preview flow_token:", flowParameters.flow_token);
        }

        const interactivePayload: any = {
            type: "flow",
            body: {
                text: body_text || "Please complete this form"
            },
            action: {
                name: "flow",
                parameters: flowParameters
            }
        };

        if (header_text) {
            interactivePayload.header = { type: "text", text: header_text };
        }
        if (footer_text) {
            interactivePayload.footer = { text: footer_text };
        }
        if (screen_id) {
            interactivePayload.action.parameters.flow_action = "navigate";
            interactivePayload.action.parameters.flow_action_payload = {
                screen: screen_id
            };
            if (screen_data) {
                interactivePayload.action.parameters.flow_action_payload.data = screen_data;
            }
        }

        const payload = {
            messaging_product: "whatsapp",
            recipient_type: "individual",
            to: phoneNumber.replace('+', '').replace(' ', '').replace('-', ''),
            type: "interactive",
            interactive: interactivePayload
        };

        // 4. Send via Meta API
        const url = `https://graph.facebook.com/${GRAPH_API_VERSION}/${integration.phone_number_id}/messages`;

        // Debug logging
        console.log("=== SEND FLOW DEBUG ===");
        console.log("URL:", url);
        console.log("Payload:", JSON.stringify(payload, null, 2));
        console.log("======================");

        const res = await fetch(url, {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${integration.business_token}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify(payload)
        });

        const data = await res.json();

        if (!res.ok) {
            console.error("=== META API ERROR ===");
            console.error("Status:", res.status);
            console.error("Response:", JSON.stringify(data, null, 2));
            console.error("======================");
            return NextResponse.json(
                { success: false, error: data.error?.message || "Failed to send flow message", meta_error: data },
                { status: res.status }
            );
        }

        return NextResponse.json({
            success: true,
            data: data
        });

    } catch (error: any) {
        console.error("Send Flow Error:", error);
        return NextResponse.json(
            { success: false, error: error.message || "Internal server error" },
            { status: 500 }
        );
    }
}
