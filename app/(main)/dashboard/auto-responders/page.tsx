"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Save, Info, MessageSquare, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { createClientComponentClient } from "@supabase/auth-helpers-nextjs";

import { Suspense } from "react";

function AutoRespondersContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const aiId = searchParams.get("ai_id");
    const supabase = createClientComponentClient();

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [templates, setTemplates] = useState<any[]>([]);

    // Config State
    const [enabled, setEnabled] = useState(false);
    const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");
    const [selectedTemplateName, setSelectedTemplateName] = useState<string>("");
    const [imageUrl, setImageUrl] = useState<string>("");
    const [uploading, setUploading] = useState(false);

    useEffect(() => {
        if (aiId) {
            loadData();
        }
    }, [aiId]);

    const loadData = async () => {
        setLoading(true);
        try {
            // 1. Load Templates
            const templatesResp = await supabase
                .from("whatsapp_templates")
                .select("*")
                .eq("status", "APPROVED");

            if (templatesResp.error) throw templatesResp.error;
            setTemplates(templatesResp.data || []);

            // 2. Load Integration Config
            const integrationResp = await supabase
                .from("whatsapp_integrations")
                .select("auto_responder_config")
                .eq("ai_id", aiId)
                .single();

            if (integrationResp.data?.auto_responder_config) {
                const config = integrationResp.data.auto_responder_config;
                setEnabled(config.enabled || false);
                setSelectedTemplateId(config.template_id || "");
                setSelectedTemplateName(config.template_name || "");
                setImageUrl(config.image_url || "");
            }
        } catch (e: any) {
            console.error("Error loading data:", e);
            toast.error("Failed to load settings");
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            const config = {
                enabled,
                template_id: selectedTemplateId,
                template_name: selectedTemplateName,
                image_url: imageUrl
            };

            const { error } = await supabase
                .from("whatsapp_integrations")
                .update({ auto_responder_config: config })
                .eq("ai_id", aiId);

            if (error) throw error;
            toast.success("Auto-Responder settings saved");
        } catch (e: any) {
            console.error("Error saving:", e);
            toast.error("Failed to save settings");
        } finally {
            setSaving(false);
        }
    };

    const handleTemplateChange = (value: string) => {
        setSelectedTemplateId(value);
        const template = templates.find(t => t.id === value);
        if (template) {
            setSelectedTemplateName(template.name);
        }
    };

    const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!e.target.files || e.target.files.length === 0) return;

        const file = e.target.files[0];
        setUploading(true);

        try {
            const fileExt = file.name.split('.').pop();
            const fileName = `${aiId}/auto-responder-${Date.now()}.${fileExt}`;
            const filePath = `${fileName}`;

            const { error: uploadError } = await supabase.storage
                .from('campaign-media')
                .upload(filePath, file);

            if (uploadError) throw uploadError;

            const { data } = supabase.storage
                .from('campaign-media')
                .getPublicUrl(filePath);

            setImageUrl(data.publicUrl);
            toast.success("Image uploaded successfully");
        } catch (error: any) {
            console.error('Error uploading image:', error);
            toast.error("Failed to upload image");
        } finally {
            setUploading(false);
        }
    };

    const selectedTemplate = templates.find(t => t.id === selectedTemplateId);
    const requiresImage = selectedTemplate?.header_format === 'IMAGE';

    if (loading) {
        return <div className="p-8 text-center">Loading settings...</div>;
    }

    return (
        <div className="container mx-auto px-4 py-8 max-w-4xl">
            <div className="flex items-center gap-2 mb-6">
                <Button variant="ghost" size="sm" onClick={() => router.back()}>
                    <ArrowLeft className="h-4 w-4 mr-2" />
                    Back
                </Button>
            </div>

            <div className="flex items-center gap-3 mb-8">
                <div className="h-10 w-10 rounded-lg bg-emerald-100 flex items-center justify-center text-emerald-600">
                    <Zap className="h-6 w-6" />
                </div>
                <div>
                    <h1 className="text-3xl font-bold text-gray-900">Auto Responders</h1>
                    <p className="text-gray-500">Configure automated responses for new conversations.</p>
                </div>
            </div>

            <div className="grid gap-6">
                {/* Info Card */}
                <Card className="bg-blue-50 border-blue-200">
                    <CardContent className="pt-6">
                        <div className="flex gap-3">
                            <Info className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                            <div>
                                <h3 className="font-medium text-blue-900">How it works</h3>
                                <p className="text-sm text-blue-700 mt-1">
                                    When a <strong>new user</strong> messages you for the first time (start of a new conversation),
                                    this system will immediately send the selected template.
                                </p>
                                <p className="text-sm text-blue-700 mt-2 font-medium">
                                    Note: The AI Agent will SKIP replying to that first message to avoid double-texting.
                                    The AI will take over normally when the user replies to your template.
                                </p>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* Configuration Card */}
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <MessageSquare className="h-5 w-5 text-gray-500" />
                            Welcome Message
                        </CardTitle>
                        <CardDescription>
                            Automatically send a template when a new conversation starts.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        <div className="flex items-center justify-between p-4 rounded-lg border bg-gray-50">
                            <div className="space-y-0.5">
                                <Label className="text-base">Enable Welcome Message</Label>
                                <p className="text-sm text-muted-foreground">
                                    Turn this on to activate the auto-responder.
                                </p>
                            </div>
                            <Switch
                                checked={enabled}
                                onCheckedChange={setEnabled}
                            />
                        </div>

                        {enabled && (
                            <div className="space-y-4">
                                <div className="space-y-3">
                                    <Label>Select Template</Label>
                                    <Select value={selectedTemplateId} onValueChange={handleTemplateChange}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Choose a template..." />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {templates.map((t) => (
                                                <SelectItem key={t.id} value={t.id}>
                                                    {t.name} ({t.language}) {t.header_format === 'IMAGE' ? '📷' : ''}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <p className="text-xs text-muted-foreground">
                                        Only APPROVED templates are shown.
                                    </p>
                                </div>

                                {requiresImage && (
                                    <div className="space-y-3 p-4 border rounded-lg bg-slate-50">
                                        <Label>Header Image</Label>
                                        <p className="text-sm text-muted-foreground mb-2">
                                            This template requires an image header. Upload one below.
                                        </p>

                                        <div className="flex items-center gap-4">
                                            {imageUrl && (
                                                <div className="relative h-20 w-20 rounded-md overflow-hidden border">
                                                    <img src={imageUrl} alt="Header" className="h-full w-full object-cover" />
                                                </div>
                                            )}
                                            <div>
                                                <input
                                                    type="file"
                                                    accept="image/*"
                                                    onChange={handleImageUpload}
                                                    disabled={uploading}
                                                    className="block w-full text-sm text-slate-500
                            file:mr-4 file:py-2 file:px-4
                            file:rounded-full file:border-0
                            file:text-sm file:font-semibold
                            file:bg-emerald-50 file:text-emerald-700
                            hover:file:bg-emerald-100
                          "
                                                />
                                                {uploading && <p className="text-xs text-emerald-600 mt-1">Uploading...</p>}
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="pt-4 flex justify-end">
                            <Button onClick={handleSave} disabled={saving || (requiresImage && !imageUrl)} className="bg-emerald-600 hover:bg-emerald-700">
                                {saving ? "Saving..." : "Save Changes"}
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}

export default function AutoRespondersPage() {
    return (
        <Suspense fallback={<div className="p-8 text-center">Loading...</div>}>
            <AutoRespondersContent />
        </Suspense>
    );
}
