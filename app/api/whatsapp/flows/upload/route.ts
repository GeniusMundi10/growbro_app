import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";
import { supabase as supabaseAdmin } from "@/lib/supabase";

const STORAGE_BUCKET = "ai-files";
const MIME_WHITELIST = ["image/jpeg", "image/png", "image/gif", "image/webp"];
const MAX_SIZE = 5 * 1024 * 1024; // 5MB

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
        const file = formData.get("file");

        if (!(file instanceof File)) {
            return NextResponse.json({ success: false, error: "Missing file" }, { status: 400 });
        }

        if (!MIME_WHITELIST.includes(file.type)) {
            return NextResponse.json({ success: false, error: "Unsupported file type. Only images are allowed." }, { status: 415 });
        }

        if (file.size > MAX_SIZE) {
            return NextResponse.json({ success: false, error: "File too large. Max 5MB." }, { status: 413 });
        }

        const fileName = sanitizeFileName(file.name);
        // Store in a flows-specific folder for the user
        const storagePath = `whatsapp-flows/${user.id}/${Date.now()}-${fileName}`;

        const { error: uploadError } = await supabaseAdmin.storage
            .from(STORAGE_BUCKET)
            .upload(storagePath, file, {
                cacheControl: "31536000",
                contentType: file.type,
                upsert: false,
            });

        if (uploadError) {
            console.error("[Flow Upload] Storage error:", uploadError);
            return NextResponse.json({ success: false, error: "Failed to upload image" }, { status: 500 });
        }

        const { data: urlData } = supabaseAdmin.storage.from(STORAGE_BUCKET).getPublicUrl(storagePath);
        const publicUrl = urlData?.publicUrl;

        if (!publicUrl) {
            return NextResponse.json({ success: false, error: "Failed to obtain image URL" }, { status: 500 });
        }

        return NextResponse.json({
            success: true,
            url: publicUrl,
            path: storagePath,
            content_type: file.type,
            file_name: file.name,
        });
    } catch (error) {
        console.error("[Flow Upload] Unexpected error:", error);
        return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
    }
}
