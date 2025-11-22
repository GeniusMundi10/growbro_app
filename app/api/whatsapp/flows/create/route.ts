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
            name,
            categories,
            builder_state,
            flow_json,
            flow_id // Optional: if updating an existing flow
        } = body;

        if (!ai_id || !name) {
            return NextResponse.json(
                { success: false, error: "Missing required fields: ai_id, name" },
                { status: 400 }
            );
        }

        // 1. Get WhatsApp Integration
        const { data: integration } = await supabase
            .from("whatsapp_integrations")
            .select("waba_id, business_token")
            .eq("user_id", user.id)
            .eq("ai_id", ai_id)
            .maybeSingle();

        if (!integration?.waba_id || !integration?.business_token) {
            return NextResponse.json(
                { success: false, error: "WhatsApp integration not found" },
                { status: 404 }
            );
        }

        let metaFlowId: string | null = null;
        let dbFlowId = flow_id; // This is the UUID if passed

        // 1.5 If updating, fetch existing Meta ID
        if (dbFlowId) {
            const { data: existingFlow } = await supabase
                .from("whatsapp_flows")
                .select("flow_id")
                .eq("id", dbFlowId)
                .maybeSingle();

            if (existingFlow) {
                metaFlowId = existingFlow.flow_id;
            }
        }

        // 2. If no Meta ID (new flow), create in Meta
        if (!metaFlowId) {
            const url = `https://graph.facebook.com/${GRAPH_API_VERSION}/${integration.waba_id}/flows`;

            // Get endpoint URL from environment variable
            const endpointUrl = process.env.FLOWS_ENDPOINT_URL || process.env.NEXT_PUBLIC_FLOWS_ENDPOINT_URL;

            const payload: any = {
                name: name,
                categories: categories || ["SIGN_UP"]
            };

            // Add endpoint_uri for dynamic flows
            if (endpointUrl) {
                payload.endpoint_uri = endpointUrl;
                console.log("[Flow Create] Adding endpoint_uri:", endpointUrl);
            } else {
                console.warn("[Flow Create] No FLOWS_ENDPOINT_URL configured - flow will be static");
            }

            console.log("[Flow Create] Meta API Request:", {
                url,
                payload,
                waba_id: integration.waba_id,
                has_token: !!integration.business_token
            });

            const res = await fetch(url, {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${integration.business_token}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(payload)
            });

            const data = await res.json();

            console.log("[Flow Create] Meta API Response:", {
                status: res.status,
                ok: res.ok,
                data
            });

            if (!res.ok) {
                console.error("[Flow Create] Meta API Error Details:", JSON.stringify(data, null, 2));
                return NextResponse.json(
                    { success: false, error: data.error?.message || data.error || "Failed to create flow in Meta", meta_error: data },
                    { status: res.status }
                );
            }
            metaFlowId = data.id;
        }

        // 3. Save/Update in Supabase
        const payload: any = {
            user_id: user.id,
            ai_id: ai_id,
            name: name,
            builder_state: builder_state,
            status: "DRAFT",
            flow_id: metaFlowId
        };

        if (categories) payload.categories = categories;
        if (flow_json) payload.flow_json = flow_json;

        let dbResult;
        if (dbFlowId) {
            dbResult = await supabase
                .from("whatsapp_flows")
                .update(payload)
                .eq("id", dbFlowId)
                .select()
                .single();
        } else {
            dbResult = await supabase
                .from("whatsapp_flows")
                .insert(payload)
                .select()
                .single();
        }

        if (dbResult.error) {
            console.error("DB Error:", dbResult.error);
            return NextResponse.json(
                { success: false, error: "Failed to save flow to database" },
                { status: 500 }
            );
        }

        return NextResponse.json({
            success: true,
            id: dbResult.data.id, // Return UUID
            meta_flow_id: metaFlowId,
            flow: dbResult.data
        });

    } catch (error: any) {
        console.error("Create Flow Error:", error);
        return NextResponse.json(
            { success: false, error: error.message || "Internal server error" },
            { status: 500 }
        );
    }
}
