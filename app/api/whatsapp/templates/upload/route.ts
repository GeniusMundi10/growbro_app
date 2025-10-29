import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";
import { Buffer } from "buffer";

const STORAGE_BUCKET = "ai-files";
const SUPPORTED_TYPES = new Set(["IMAGE", "VIDEO", "DOCUMENT"]);

const MIME_WHITELIST: Record<string, string[]> = {
  IMAGE: ["image/jpeg", "image/png"],
  VIDEO: ["video/mp4", "video/3gpp", "video/quicktime"],
  DOCUMENT: ["application/pdf"],
};

const MAX_BYTES: Record<string, number> = {
  IMAGE: 5 * 1024 * 1024, // 5 MB per Meta docs
  VIDEO: 16 * 1024 * 1024, // 16 MB per Meta docs
  DOCUMENT: 100 * 1024 * 1024, // 100 MB per Meta docs
};

function sanitizeFileName(name: string): string {
  const parts = name.split(".");
  const ext = parts.length > 1 ? parts.pop() : undefined;
  const base = parts.join(".");
  const safeBase = base.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  const safeExt = ext ? ext.toLowerCase().replace(/[^a-z0-9]/g, "") : "bin";
  return `${safeBase || "file"}.${safeExt || "bin"}`;
}

export async function POST(req: NextRequest) {
  const supabase = createRouteHandlerClient({ cookies });
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const aiId = formData.get("ai_id")?.toString();
    const headerTypeRaw = formData.get("header_type")?.toString() || "";
    const headerType = headerTypeRaw.toUpperCase();
    const file = formData.get("file");

    if (!aiId) {
      return NextResponse.json({ success: false, error: "Missing ai_id" }, { status: 400 });
    }

    if (!SUPPORTED_TYPES.has(headerType)) {
      return NextResponse.json({ success: false, error: "Unsupported header type" }, { status: 400 });
    }

    if (!(file instanceof File)) {
      return NextResponse.json({ success: false, error: "Missing file" }, { status: 400 });
    }

    // Ensure the AI belongs to the authenticated user
    const { data: aiRecord } = await supabase
      .from("business_info")
      .select("id")
      .eq("user_id", user.id)
      .eq("id", aiId)
      .maybeSingle();

    if (!aiRecord) {
      return NextResponse.json({ success: false, error: "Invalid AI selection" }, { status: 403 });
    }

    const mimeType = file.type || "application/octet-stream";
    const allowedMimes = MIME_WHITELIST[headerType];
    if (!allowedMimes.includes(mimeType)) {
      return NextResponse.json({ success: false, error: "Unsupported file type" }, { status: 415 });
    }

    const maxBytes = MAX_BYTES[headerType];
    if (maxBytes && file.size > maxBytes) {
      return NextResponse.json({ success: false, error: "File too large" }, { status: 413 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const fileName = sanitizeFileName(file.name || `${headerType.toLowerCase()}-sample`);
    const storagePath = `whatsapp-templates/${user.id}/${aiId}/${Date.now()}-${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from(STORAGE_BUCKET)
      .upload(storagePath, buffer, {
        cacheControl: "31536000",
        contentType: mimeType,
        upsert: false,
      });

    if (uploadError) {
      console.error("[Template Upload] Storage error:", uploadError);
      return NextResponse.json({ success: false, error: "Failed to upload media" }, { status: 500 });
    }

    const { data: urlData } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(storagePath);
    const publicUrl = urlData?.publicUrl;

    if (!publicUrl) {
      return NextResponse.json({ success: false, error: "Failed to obtain media URL" }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      url: publicUrl,
      path: storagePath,
      content_type: mimeType,
      file_name: file.name,
    });
  } catch (error) {
    console.error("[Template Upload] Unexpected error:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
