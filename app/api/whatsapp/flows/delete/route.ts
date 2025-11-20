import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";

export async function POST(req: NextRequest) {
    const supabase = createRouteHandlerClient({ cookies });
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
        return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    try {
        const body = await req.json();
        const { flow_id } = body; // This is the UUID

        if (!flow_id) {
            return NextResponse.json(
                { success: false, error: "Missing flow_id" },
                { status: 400 }
            );
        }

        // Soft delete by marking as DEPRECATED
        const { data, error } = await supabase
            .from("whatsapp_flows")
            .update({ status: "DEPRECATED" })
            .eq("id", flow_id)
            .eq("user_id", user.id) // Ensure user owns this flow
            .select()
            .single();

        if (error) {
            console.error("Delete Flow Error:", error);
            return NextResponse.json(
                { success: false, error: "Failed to delete flow" },
                { status: 500 }
            );
        }

        if (!data) {
            return NextResponse.json(
                { success: false, error: "Flow not found or access denied" },
                { status: 404 }
            );
        }

        return NextResponse.json({
            success: true,
            message: "Flow marked as deprecated"
        });

    } catch (error: any) {
        console.error("Delete Flow Error:", error);
        return NextResponse.json(
            { success: false, error: error.message || "Internal server error" },
            { status: 500 }
        );
    }
}
