import { NextRequest, NextResponse } from "next/server";
import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";
import { cookies } from "next/headers";
import {
  getGoogleSheetsIntegration,
  listWorksheets,
} from "@/lib/google-sheets";

export async function GET(request: NextRequest) {
  try {
    const supabase = createRouteHandlerClient({ cookies });
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const ai_id = searchParams.get("ai_id");
    const spreadsheet_id = searchParams.get("spreadsheet_id");

    if (!ai_id || !spreadsheet_id) {
      return NextResponse.json({ error: "Missing parameters" }, { status: 400 });
    }

    const integration = await getGoogleSheetsIntegration(ai_id, user.id, supabase);

    if (!integration) {
      return NextResponse.json(
        { error: "Google Sheets not connected" },
        { status: 404 }
      );
    }

    const worksheets = await listWorksheets(integration, spreadsheet_id, supabase);

    return NextResponse.json({ items: worksheets ?? [] });
  } catch (error) {
    console.error("Google Sheets list worksheets error:", error);
    return NextResponse.json(
      { error: "Failed to list worksheets" },
      { status: 500 }
    );
  }
}
