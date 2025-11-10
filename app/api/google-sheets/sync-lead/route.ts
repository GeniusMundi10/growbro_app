import { NextRequest, NextResponse } from "next/server";
import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";
import { cookies } from "next/headers";
import { syncLeadToGoogleSheets } from "@/lib/google-sheets";

export async function POST(req: NextRequest) {
  const supabase = createRouteHandlerClient({ cookies });
  const body = await req.json().catch(() => ({}));
  const leadId: string | undefined = body?.leadId;
  const ai_id: string | undefined = body?.ai_id ?? undefined;

  console.log("[Google Sheets Sync] Request received:", { leadId, ai_id });

  if (!leadId) {
    return NextResponse.json({ error: "Missing leadId" }, { status: 400 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  console.log("[Google Sheets Sync] User authenticated:", { userId: user?.id });

  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  try {
    console.log("[Google Sheets Sync] Calling syncLeadToGoogleSheets...");
    const result = await syncLeadToGoogleSheets(leadId, ai_id ?? "", user.id, supabase);
    console.log("[Google Sheets Sync] Success:", result);
    return NextResponse.json({ success: true, result });
  } catch (error) {
    console.error("[Google Sheets Sync] Error:", error);
    if (error instanceof Error) {
      console.error("[Google Sheets Sync] Error message:", error.message);
      console.error("[Google Sheets Sync] Error stack:", error.stack);
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ error: "Failed to sync lead" }, { status: 500 });
  }
}
