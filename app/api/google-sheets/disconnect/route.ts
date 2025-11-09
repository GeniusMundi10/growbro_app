import { NextRequest, NextResponse } from "next/server";
import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";
import { cookies } from "next/headers";

export async function POST(request: NextRequest) {
  try {
    const supabase = createRouteHandlerClient({ cookies });
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const { ai_id } = body;

    if (!ai_id) {
      return NextResponse.json({ error: "Missing ai_id" }, { status: 400 });
    }

    const { data: integration, error: integrationError } = await supabase
      .from("google_sheets_integrations")
      .select("id")
      .eq("user_id", user.id)
      .eq("ai_id", ai_id)
      .maybeSingle();

    if (integrationError) {
      console.error("Error locating Google Sheets integration:", integrationError);
      throw integrationError;
    }

    if (!integration) {
      return NextResponse.json({ success: true });
    }

    const integrationId = integration.id;

    const { error: deleteMappingsError } = await supabase
      .from("sheet_lead_mappings")
      .delete()
      .eq("sheets_integration_id", integrationId);

    if (deleteMappingsError) {
      console.error("Error removing sheet lead mappings:", deleteMappingsError);
      throw deleteMappingsError;
    }

    const { error: deleteIntegrationError } = await supabase
      .from("google_sheets_integrations")
      .delete()
      .eq("id", integrationId);

    if (deleteIntegrationError) {
      console.error("Error disconnecting Google Sheets:", deleteIntegrationError);
      throw deleteIntegrationError;
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Google Sheets disconnect error:", error);
    return NextResponse.json({ error: "Failed to disconnect Google Sheets" }, { status: 500 });
  }
}
