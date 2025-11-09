import { NextRequest, NextResponse } from "next/server";
import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";
import { cookies } from "next/headers";

export async function GET(request: NextRequest) {
  try {
    const supabase = createRouteHandlerClient({ cookies });
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ connected: false });
    }

    const ai_id = request.nextUrl.searchParams.get("ai_id");

    let query = supabase
      .from("google_sheets_integrations")
      .select("*")
      .eq("user_id", user.id)
      .eq("sync_enabled", true);

    if (ai_id) {
      query = query.eq("ai_id", ai_id);
    }

    const { data, error } = await query.maybeSingle();

    if (error || !data) {
      return NextResponse.json({ connected: false });
    }

    return NextResponse.json({
      connected: true,
      info: {
        ai_id: data.ai_id,
        spreadsheet_id: data.spreadsheet_id,
        spreadsheet_name: data.spreadsheet_name,
        worksheet_id: data.worksheet_id,
        worksheet_name: data.worksheet_name,
        sync_enabled: data.sync_enabled,
        auto_append_leads: data.auto_append_leads,
        auto_update_leads: data.auto_update_leads,
        last_sync_at: data.last_sync_at,
        header_config: data.header_config,
        updated_at: data.updated_at,
      },
    });
  } catch (error) {
    console.error("Google Sheets status check error:", error);
    return NextResponse.json({ connected: false });
  }
}
