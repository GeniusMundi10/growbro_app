import { NextRequest, NextResponse } from "next/server";
import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";
import { cookies } from "next/headers";
import {
  getGoogleSheetsIntegration,
  listAvailableSpreadsheets,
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

    const ai_id = request.nextUrl.searchParams.get("ai_id");

    if (!ai_id) {
      return NextResponse.json({ error: "Missing ai_id" }, { status: 400 });
    }

    const integration = await getGoogleSheetsIntegration(ai_id, user.id, supabase);

    if (!integration) {
      return NextResponse.json(
        { error: "Google Sheets not connected" },
        { status: 404 }
      );
    }

    const files = await listAvailableSpreadsheets(integration, supabase);

    return NextResponse.json({ items: files ?? [] });
  } catch (error) {
    console.error("Google Sheets list spreadsheets error:", error);
    return NextResponse.json(
      { error: "Failed to list spreadsheets" },
      { status: 500 }
    );
  }
}
