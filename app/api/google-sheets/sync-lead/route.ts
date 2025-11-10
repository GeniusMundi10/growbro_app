import { NextRequest, NextResponse } from "next/server";
import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";
import { cookies } from "next/headers";
import { syncLeadToGoogleSheets } from "@/lib/google-sheets";

export async function POST(req: NextRequest) {
  const supabase = createRouteHandlerClient({ cookies });
  const body = await req.json().catch(() => ({}));
  const leadId: string | undefined = body?.leadId;
  const ai_id: string | undefined = body?.ai_id ?? undefined;

  if (!leadId) {
    return NextResponse.json({ error: "Missing leadId" }, { status: 400 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  try {
    const result = await syncLeadToGoogleSheets(leadId, ai_id ?? "", user.id, supabase);
    return NextResponse.json({ success: true, result });
  } catch (error) {
    console.error("Google Sheets lead sync error:", error);
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ error: "Failed to sync lead" }, { status: 500 });
  }
}
