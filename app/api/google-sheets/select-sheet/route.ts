import { NextRequest, NextResponse } from "next/server";
import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";
import { cookies } from "next/headers";
import {
  getGoogleSheetsIntegration,
  persistSheetSelection,
} from "@/lib/google-sheets";

export async function POST(request: NextRequest) {
  try {
    const supabase = createRouteHandlerClient({ cookies });
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const {
      ai_id,
      spreadsheet_id,
      spreadsheet_name,
      worksheet_id,
      worksheet_name,
      create_new,
    } = body ?? {};

    if (!ai_id) {
      return NextResponse.json({ error: "Missing ai_id" }, { status: 400 });
    }

    if (!create_new && (!spreadsheet_id || !worksheet_id)) {
      return NextResponse.json({ error: "Missing spreadsheet or worksheet" }, { status: 400 });
    }

    const integration = await getGoogleSheetsIntegration(ai_id, user.id, supabase);

    if (!integration) {
      return NextResponse.json(
        { error: "Google Sheets not connected" },
        { status: 404 }
      );
    }

    const updatedIntegration = await persistSheetSelection(
      integration,
      {
        spreadsheet_id: create_new ? null : spreadsheet_id ?? null,
        spreadsheet_name: create_new ? null : spreadsheet_name ?? null,
        worksheet_id: create_new ? null : worksheet_id ?? null,
        worksheet_name: create_new ? null : worksheet_name ?? null,
      },
      supabase
    );

    return NextResponse.json({ integration: updatedIntegration });
  } catch (error) {
    console.error("Google Sheets sheet selection error:", error);
    return NextResponse.json(
      { error: "Failed to persist selection" },
      { status: 500 }
    );
  }
}
