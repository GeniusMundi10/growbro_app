import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";

// GET /api/whatsapp/templates/list?ai_id=...
// Proxies to backend to fetch templates from Meta for the given ai_id
export async function GET(req: NextRequest) {
  const supabase = createRouteHandlerClient({ cookies });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(req.url);
  const ai_id = url.searchParams.get("ai_id");
  if (!ai_id) {
    return NextResponse.json({ success: false, error: "Missing ai_id" }, { status: 400 });
  }

  // Validate ai_id belongs to authenticated user
  const { data: validate } = await supabase
    .from("business_info")
    .select("id")
    .eq("user_id", user.id)
    .eq("id", ai_id)
    .maybeSingle();
  if (!validate?.id) {
    return NextResponse.json({ success: false, error: "Invalid ai_id for user" }, { status: 400 });
  }

  const backendUrl =
    process.env.NEXT_PUBLIC_WHATSAPP_BACKEND_URL ||
    process.env.NEXT_PUBLIC_BACKEND_API_URL ||
    'https://growbro-backend.fly.dev';
  try {
    const status = url.searchParams.get("status") || undefined;
    const resp = await fetch(`${backendUrl}/api/whatsapp/templates/list`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ai_id, status }),
    });
    const data = await resp.json().catch(() => ({}));
    if (resp.ok) {
      return NextResponse.json(data, { status: resp.status });
    }

    // Fallback to GET if POST is not supported by backend
    const fallback = await fetch(`${backendUrl}/api/whatsapp/templates/list?ai_id=${encodeURIComponent(ai_id)}${status ? `&status=${encodeURIComponent(status)}` : ''}`);
    const fbData = await fallback.json().catch(() => ({}));
    if (fallback.ok) {
      return NextResponse.json(fbData, { status: fallback.status });
    }

    // Final fallback: call Meta Graph API directly using stored credentials
    const { data: wi } = await supabase
      .from("whatsapp_integrations")
      .select("waba_id, business_token")
      .eq("user_id", user.id)
      .eq("ai_id", ai_id)
      .maybeSingle();
    if (wi?.waba_id && wi?.business_token) {
      const graphUrl = `https://graph.facebook.com/v19.0/${wi.waba_id}/message_templates?limit=200`;
      const g = await fetch(graphUrl, {
        headers: { Authorization: `Bearer ${wi.business_token}` },
      });
      const gData = await g.json().catch(() => ({}));
      if (g.ok) {
        return NextResponse.json(gData, { status: 200 });
      }
      return NextResponse.json(
        { success: false, error: gData?.error || 'Graph fetch failed', body: gData },
        { status: g.status || 500 }
      );
    }

    return NextResponse.json(
      { success: false, error: data?.error || fbData?.error || 'Templates fetch failed', body: data || fbData },
      { status: fallback.status || resp.status || 500 }
    );
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e?.message || 'Backend error' }, { status: 500 });
  }
}
