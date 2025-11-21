import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";

export async function GET(req: NextRequest) {
    const supabase = createRouteHandlerClient({ cookies });
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
        return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const ai_id = req.nextUrl.searchParams.get("ai_id");
    if (!ai_id) {
        return NextResponse.json({ success: false, error: "Missing ai_id" }, { status: 400 });
    }

    try {
        // Fetch from DB
        const { data: flows, error } = await supabase
            .from("whatsapp_flows")
            .select("*, responses:whatsapp_flow_responses(count)")
            .eq("ai_id", ai_id)
            .order("created_at", { ascending: false });

        if (error) {
            throw error;
        }

        return NextResponse.json({
            success: true,
            flows: flows || []
        });

    } catch (error: any) {
        console.error("List Flows Error:", error);
        return NextResponse.json(
            { success: false, error: error.message || "Internal server error" },
            { status: 500 }
        );
    }
}
