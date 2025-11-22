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
        const { flow_id, publish } = body; // flow_id is the UUID

        if (!flow_id) {
            return NextResponse.json(
                { success: false, error: "Missing flow_id" },
                { status: 400 }
            );
        }

        // 1. Get Flow from DB to get AI ID, JSON, and Meta ID
        const { data: flow } = await supabase
            .from("whatsapp_flows")
            .select("*")
            .eq("id", flow_id)
            .maybeSingle();

        if (!flow) {
            return NextResponse.json(
                { success: false, error: "Flow not found" },
                { status: 404 }
            );
        }

        if (!flow.flow_id) {
            return NextResponse.json(
                { success: false, error: "Flow has not been created in Meta yet" },
                { status: 400 }
            );
        }

        // 2. Get Integration
        const { data: integration } = await supabase
            .from("whatsapp_integrations")
            .select("business_token")
            .eq("ai_id", flow.ai_id)
            .maybeSingle();

        if (!integration?.business_token) {
            return NextResponse.json(
                { success: false, error: "WhatsApp integration not found" },
                { status: 404 }
            );
        }

        // 3. Upload JSON to Meta using Meta Flow ID
        // IMPORTANT: Strip out the custom 'logic' key before sending to Meta
        const flowJsonForMeta = { ...flow.flow_json };
        delete flowJsonForMeta.logic;

        const flowJsonStr = JSON.stringify(flowJsonForMeta);
        const blob = new Blob([flowJsonStr], { type: "application/json" });
        const formData = new FormData();
        formData.append("file", blob, "flow.json");
        formData.append("name", "flow.json");
        formData.append("asset_type", "FLOW_JSON");

        const uploadUrl = `https://graph.facebook.com/${GRAPH_API_VERSION}/${flow.flow_id}/assets`;
        const uploadRes = await fetch(uploadUrl, {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${integration.business_token}`
            },
            body: formData
        });

        const uploadData = await uploadRes.json();

        if (!uploadRes.ok) {
            return NextResponse.json(
                { success: false, error: uploadData.error?.message || "Failed to upload Flow JSON" },
                { status: uploadRes.status }
            );
        }

        if (uploadData.validation_errors && uploadData.validation_errors.length > 0) {
            return NextResponse.json({
                success: false,
                error: "Flow validation failed",
                validation_errors: uploadData.validation_errors
            }, { status: 400 });
        }

        // 4. Publish if requested
        if (publish) {
            const publishUrl = `https://graph.facebook.com/${GRAPH_API_VERSION}/${flow.flow_id}/publish`;
            const publishRes = await fetch(publishUrl, {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${integration.business_token}`
                }
            });

            const publishData = await publishRes.json();

            if (!publishRes.ok) {
                return NextResponse.json(
                    { success: false, error: publishData.error?.message || "Failed to publish Flow" },
                    { status: publishRes.status }
                );
            }

            // Update status in DB
            await supabase
                .from("whatsapp_flows")
                .update({ status: "PUBLISHED" })
                .eq("id", flow.id);
        }

        return NextResponse.json({
            success: true,
            message: publish ? "Flow synced and published" : "Flow synced successfully"
        });

    } catch (error: any) {
        console.error("Sync Flow Error:", error);
        return NextResponse.json(
            { success: false, error: error.message || "Internal server error" },
            { status: 500 }
        );
    }
}
