import { NextRequest, NextResponse } from "next/server";
import { google } from "googleapis";
import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";
import { cookies } from "next/headers";
import { DEFAULT_HEADER_COLUMNS } from "@/lib/google-sheets";

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID!;
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET!;
const REDIRECT_URI = `${process.env.NEXT_PUBLIC_APP_URL}/api/google-sheets/callback`;

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const error = searchParams.get("error");

  if (error) {
    console.error("Google Sheets OAuth error:", error);
    return NextResponse.redirect(
      `${process.env.NEXT_PUBLIC_APP_URL}/google-sheets-callback?error=gsheets_${error}`
    );
  }

  if (!code || !state) {
    return NextResponse.redirect(
      `${process.env.NEXT_PUBLIC_APP_URL}/google-sheets-callback?error=gsheets_missing_params`
    );
  }

  try {
    const supabase = createRouteHandlerClient({ cookies });
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.redirect(
        `${process.env.NEXT_PUBLIC_APP_URL}/login?redirect=/integrations`
      );
    }

    const oauth2Client = new google.auth.OAuth2(
      GOOGLE_CLIENT_ID,
      GOOGLE_CLIENT_SECRET,
      REDIRECT_URI
    );

    const { tokens } = await oauth2Client.getToken(code);

    if (!tokens.access_token || !tokens.refresh_token) {
      throw new Error("Failed to obtain access and refresh tokens from Google Sheets OAuth");
    }

    const expiryDate = tokens.expiry_date
      ? new Date(tokens.expiry_date)
      : new Date(Date.now() + 3600 * 1000);

    const { error: dbError } = await supabase
      .from("google_sheets_integrations")
      .upsert(
        {
          user_id: user.id,
          ai_id: state,
          access_token: tokens.access_token,
          refresh_token: tokens.refresh_token,
          token_expiry: expiryDate.toISOString(),
          spreadsheet_id: null,
          spreadsheet_name: null,
          worksheet_id: null,
          worksheet_name: null,
          header_config: DEFAULT_HEADER_COLUMNS,
          sync_enabled: true,
          auto_append_leads: true,
          auto_update_leads: true,
        },
        {
          onConflict: "user_id,ai_id",
        }
      );

    if (dbError) {
      console.error("Failed to upsert Google Sheets integration:", dbError);
      throw dbError;
    }

    return NextResponse.redirect(
      `${process.env.NEXT_PUBLIC_APP_URL}/google-sheets-callback?status=gsheets_connected`
    );
  } catch (err) {
    console.error("Google Sheets OAuth callback error:", err);
    return NextResponse.redirect(
      `${process.env.NEXT_PUBLIC_APP_URL}/google-sheets-callback?error=gsheets_oauth_failed`
    );
  }
}
