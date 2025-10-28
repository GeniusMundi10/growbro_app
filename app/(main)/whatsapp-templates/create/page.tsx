"use client";
export const dynamic = "force-dynamic";

import { useEffect, useMemo, useState } from "react";
import { useUser } from "@/context/UserContext";
import { useRouter } from "next/navigation";
import Header from "@/components/header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { toast } from "sonner";
import { ArrowLeft, Save, Type, Image as ImageIcon, Video, FileText, MapPin, Bold, Italic, Code } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createClientComponentClient } from "@supabase/auth-helpers-nextjs";

type TemplateCategory = "UTILITY" | "MARKETING" | "AUTHENTICATION";
type TemplateType = "TEXT" | "IMAGE" | "VIDEO" | "DOCUMENT" | "LOCATION";
type ButtonAction = "NONE" | "CALL_TO_ACTION" | "QUICK_REPLY" | "PHONE_NUMBER" | "URL";

interface WhatsAppNumber {
  id: string;
  ai_name: string | null;
}

export default function CreateTemplatePage() {
  const { user } = useUser();
  const router = useRouter();
  const supabase = useMemo(() => createClientComponentClient(), []);
  const [creating, setCreating] = useState(false);

  // Form state
  const [ais, setAis] = useState<WhatsAppNumber[]>([]);
  const [selectedAi, setSelectedAi] = useState<string>("");
  const [loadingAis, setLoadingAis] = useState<boolean>(false);
  const [templateName, setTemplateName] = useState("");
  const [category, setCategory] = useState<TemplateCategory>("UTILITY");
  const [templateType, setTemplateType] = useState<TemplateType>("TEXT");
  const [headerText, setHeaderText] = useState("");
  const [headerMediaUrl, setHeaderMediaUrl] = useState("");
  const [bodyText, setBodyText] = useState("");
  const [footerText, setFooterText] = useState("");
  const [buttonAction, setButtonAction] = useState<ButtonAction>("NONE");
  const [buttonText, setButtonText] = useState("");
  const [buttonValue, setButtonValue] = useState("");

  useEffect(() => {
    const loadAis = async () => {
      if (!user?.id) return;
      setLoadingAis(true);
      try {
        const { data, error } = await supabase
          .from("business_info")
          .select("id, ai_name")
          .eq("user_id", user.id);

        if (error) {
          console.error("Error loading WhatsApp numbers:", error);
          toast.error("Failed to load WhatsApp numbers");
          return;
        }

        const list = data || [];
        setAis(list);
        if (list.length > 0) {
          setSelectedAi(prev => prev || list[0].id);
        }
      } catch (err) {
        console.error("Error loading WhatsApp numbers:", err);
        toast.error("Failed to load WhatsApp numbers");
      } finally {
        setLoadingAis(false);
      }
    };

    loadAis();
  }, [user, supabase]);

  useEffect(() => {
    if (templateType === "TEXT") {
      setHeaderMediaUrl("");
    } else if (["IMAGE", "VIDEO", "DOCUMENT"].includes(templateType)) {
      setHeaderText("");
    }
  }, [templateType]);

  const handleSubmit = async () => {
    // Validation
    if (!selectedAi) {
      toast.error("Select the WhatsApp number (AI) to associate this template with");
      return;
    }

    if (!templateName.trim()) {
      toast.error("Template name is required");
      return;
    }

    if (!/^[a-z0-9_]+$/.test(templateName)) {
      toast.error("Template name must contain only lowercase letters, numbers, and underscores");
      return;
    }

    if (!bodyText.trim()) {
      toast.error("Template body is required");
      return;
    }

    if (["IMAGE", "VIDEO", "DOCUMENT"].includes(templateType) && !headerMediaUrl.trim()) {
      toast.error("Provide a publicly accessible media URL for the header");
      return;
    }

    setCreating(true);
    try {
      // Build payload for backend API
      const payload: Record<string, any> = {
        ai_id: selectedAi,
        template_name: templateName,
        category,
        language: "en",
        header_type: templateType,
        header_text: headerText || null,
        header_media_url: headerMediaUrl || null,
        body_text: bodyText,
        footer_text: footerText || null,
        button_type: buttonAction === "NONE" ? null : buttonAction,
        buttons: buttonAction === "NONE" ? null : [{
          type: buttonAction === "CALL_TO_ACTION" ? "URL" : buttonAction === "PHONE_NUMBER" ? "PHONE_NUMBER" : "QUICK_REPLY",
          text: buttonText,
          url: buttonAction === "CALL_TO_ACTION" ? buttonValue : undefined,
          phone_number: buttonAction === "PHONE_NUMBER" ? buttonValue : undefined
        }]
      };

      const resp = await fetch("/api/whatsapp/templates/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const data = await resp.json().catch(() => ({}));

      if (!resp.ok || !data?.success) {
        const err = data?.error || data?.message || "Failed to create template";
        throw new Error(typeof err === "string" ? err : JSON.stringify(err));
      }

      toast.success("Template created and submitted for approval!");
      setTimeout(() => {
        router.push(`/whatsapp-templates/list?ai_id=${encodeURIComponent(selectedAi)}`);
      }, 1000);
    } catch (error: any) {
      console.error("Error creating template:", error);
      toast.error(error?.message || "Failed to create template");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="min-h-screen bg-white">
      <Header 
        title="Create WhatsApp Template" 
        description="Design your message template and submit for Meta approval"
        showTitleInHeader={false}
      />
      
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-6 max-w-5xl">
        <div className="mb-4">
          <Button 
            variant="ghost" 
            onClick={() => router.push("/whatsapp-templates")}
            className="text-gray-600 hover:text-gray-900"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Templates
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Form Section */}
          <div className="lg:col-span-2 space-y-6">
            {/* Basic Info */}
            <Card>
              <CardHeader>
                <CardTitle>Template Information</CardTitle>
                <CardDescription>Basic details about your message template</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="aiSelect">WhatsApp Number *</Label>
                  <Select
                    value={selectedAi}
                    onValueChange={setSelectedAi}
                    disabled={loadingAis || ais.length === 0}
                  >
                    <SelectTrigger id="aiSelect">
                      <SelectValue placeholder={loadingAis ? "Loading numbers..." : "Select WhatsApp number"} />
                    </SelectTrigger>
                    <SelectContent>
                      {ais.map(ai => (
                        <SelectItem key={ai.id} value={ai.id}>
                          {ai.ai_name || "Unnamed AI"}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {ais.length === 0 && !loadingAis && (
                    <p className="text-xs text-red-500">No WhatsApp numbers found. Connect an integration first.</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="templateName">Template Name *</Label>
                  <Input
                    id="templateName"
                    placeholder="e.g., welcome_message_001"
                    value={templateName}
                    onChange={(e) => setTemplateName(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_'))}
                  />
                  <p className="text-xs text-gray-500">Only lowercase letters, numbers, and underscores. Must be unique.</p>
                </div>
              </CardContent>
            </Card>

            {/* Category Selection */}
            <Card>
              <CardHeader>
                <CardTitle>Template Category *</CardTitle>
                <CardDescription>Choose the category that best fits your template usage</CardDescription>
              </CardHeader>
              <CardContent>
                <Tabs value={category} onValueChange={(value) => setCategory(value as TemplateCategory)}>
                  <TabsList className="grid w-full grid-cols-3">
                    <TabsTrigger value="UTILITY" className="data-[state=active]:bg-emerald-600 data-[state=active]:text-white">
                      Utility
                    </TabsTrigger>
                    <TabsTrigger value="MARKETING" className="data-[state=active]:bg-purple-600 data-[state=active]:text-white">
                      Marketing
                    </TabsTrigger>
                    <TabsTrigger value="AUTHENTICATION" className="data-[state=active]:bg-orange-600 data-[state=active]:text-white">
                      Authentication
                    </TabsTrigger>
                  </TabsList>
                  <TabsContent value="UTILITY" className="mt-4">
                    <p className="text-sm text-gray-600">
                      For transactional messages like order updates, shipping notifications, account alerts, and appointment reminders.
                    </p>
                  </TabsContent>
                  <TabsContent value="MARKETING" className="mt-4">
                    <p className="text-sm text-gray-600">
                      For promotional content like sales announcements, new product launches, and special offers. Requires opt-in.
                    </p>
                  </TabsContent>
                  <TabsContent value="AUTHENTICATION" className="mt-4">
                    <p className="text-sm text-gray-600">
                      For one-time passwords (OTP) and verification codes. Must include security-related content.
                    </p>
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>

            {/* Template Type */}
            <Card>
              <CardHeader>
                <CardTitle>Template Type</CardTitle>
                <CardDescription>Select the media type for your template header</CardDescription>
              </CardHeader>
              <CardContent>
                <RadioGroup value={templateType} onValueChange={(value) => setTemplateType(value as TemplateType)}>
                  <div className="grid grid-cols-5 gap-3">
                    <div>
                      <RadioGroupItem value="TEXT" id="text" className="peer sr-only" />
                      <Label
                        htmlFor="text"
                        className="flex flex-col items-center justify-center rounded-lg border-2 border-gray-200 bg-white p-4 hover:bg-gray-50 peer-data-[state=checked]:border-emerald-600 peer-data-[state=checked]:bg-emerald-50 cursor-pointer"
                      >
                        <Type className="h-6 w-6 mb-2" />
                        <span className="text-sm font-medium">Text</span>
                      </Label>
                    </div>
                    <div>
                      <RadioGroupItem value="IMAGE" id="image" className="peer sr-only" />
                      <Label
                        htmlFor="image"
                        className="flex flex-col items-center justify-center rounded-lg border-2 border-gray-200 bg-white p-4 hover:bg-gray-50 peer-data-[state=checked]:border-emerald-600 peer-data-[state=checked]:bg-emerald-50 cursor-pointer"
                      >
                        <ImageIcon className="h-6 w-6 mb-2" />
                        <span className="text-sm font-medium">Image</span>
                      </Label>
                    </div>
                    <div>
                      <RadioGroupItem value="VIDEO" id="video" className="peer sr-only" />
                      <Label
                        htmlFor="video"
                        className="flex flex-col items-center justify-center rounded-lg border-2 border-gray-200 bg-white p-4 hover:bg-gray-50 peer-data-[state=checked]:border-emerald-600 peer-data-[state=checked]:bg-emerald-50 cursor-pointer"
                      >
                        <Video className="h-6 w-6 mb-2" />
                        <span className="text-sm font-medium">Video</span>
                      </Label>
                    </div>
                    <div>
                      <RadioGroupItem value="DOCUMENT" id="document" className="peer sr-only" />
                      <Label
                        htmlFor="document"
                        className="flex flex-col items-center justify-center rounded-lg border-2 border-gray-200 bg-white p-4 hover:bg-gray-50 peer-data-[state=checked]:border-emerald-600 peer-data-[state=checked]:bg-emerald-50 cursor-pointer"
                      >
                        <FileText className="h-6 w-6 mb-2" />
                        <span className="text-sm font-medium">Document</span>
                      </Label>
                    </div>
                    <div>
                      <RadioGroupItem value="LOCATION" id="location" className="peer sr-only" disabled />
                      <Label
                        htmlFor="location"
                        className="flex flex-col items-center justify-center rounded-lg border-2 border-gray-200 bg-white p-4 text-gray-400 cursor-not-allowed"
                      >
                        <MapPin className="h-6 w-6 mb-2" />
                        <span className="text-sm font-medium">Location (soon)</span>
                      </Label>
                    </div>
                  </div>
                </RadioGroup>
              </CardContent>
            </Card>

            {/* Template Header (Optional) */}
            <Card>
              <CardHeader>
                <CardTitle>Template Header (Optional)</CardTitle>
                <CardDescription>
                  {templateType === "TEXT"
                    ? "Header text will be displayed at the top of your message"
                    : templateType === "IMAGE"
                    ? "Provide a direct HTTPS URL to your image file (JPG/PNG)."
                    : templateType === "VIDEO"
                    ? "Provide a direct HTTPS URL to your video file (MP4)."
                    : templateType === "DOCUMENT"
                    ? "Provide a direct HTTPS URL to your document file (PDF)."
                    : "Location headers are not yet supported."}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {templateType === "TEXT" && (
                  <>
                    <Input
                      placeholder="Enter header text"
                      value={headerText}
                      onChange={(e) => setHeaderText(e.target.value)}
                      maxLength={60}
                    />
                    <p className="text-xs text-gray-500 mt-1">{headerText.length}/60 characters</p>
                  </>
                )}

                {["IMAGE", "VIDEO", "DOCUMENT"].includes(templateType) && (
                  <div className="space-y-2">
                    <Input
                      placeholder="https://example.com/path/to/file"
                      value={headerMediaUrl}
                      onChange={(e) => setHeaderMediaUrl(e.target.value)}
                    />
                    <p className="text-xs text-gray-500">
                      Ensure the file is hosted over HTTPS and accessible to Meta for template review.
                    </p>
                  </div>
                )}

                {templateType === "LOCATION" && (
                  <p className="text-sm text-gray-500">
                    Location headers are currently disabled while we finish support.
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Template Body */}
            <Card>
              <CardHeader>
                <CardTitle>Template Body *</CardTitle>
                <CardDescription>Main message content. Use variables like {`{{1}}`}, {`{{2}}`} for personalization</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-2 border-b pb-2">
                  <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                    <Bold className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                    <Italic className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                    <Code className="h-4 w-4" />
                  </Button>
                  <div className="ml-auto text-xs text-gray-500">
                    Add variables: {"{{1}}"}, {"{{2}}"}
                  </div>
                </div>
                <Textarea
                  placeholder="Enter your message here..."
                  value={bodyText}
                  onChange={(e) => setBodyText(e.target.value)}
                  rows={6}
                  maxLength={1024}
                />
                <p className="text-xs text-gray-500">{bodyText.length}/1024 characters</p>
              </CardContent>
            </Card>

            {/* Template Footer (Optional) */}
            <Card>
              <CardHeader>
                <CardTitle>Template Footer (Optional)</CardTitle>
                <CardDescription>Add a footer note to your message</CardDescription>
              </CardHeader>
              <CardContent>
                <Input
                  placeholder="e.g., Reply STOP to opt out"
                  value={footerText}
                  onChange={(e) => setFooterText(e.target.value)}
                  maxLength={60}
                />
                <p className="text-xs text-gray-500 mt-1">{footerText.length}/60 characters</p>
              </CardContent>
            </Card>

            {/* Buttons */}
            <Card>
              <CardHeader>
                <CardTitle>Action Buttons (Optional)</CardTitle>
                <CardDescription>Add interactive buttons to your template</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <RadioGroup value={buttonAction} onValueChange={(value) => setButtonAction(value as ButtonAction)}>
                  <div className="space-y-2">
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="NONE" id="none" />
                      <Label htmlFor="none">No buttons</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="CALL_TO_ACTION" id="cta" />
                      <Label htmlFor="cta">Call to Action</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="QUICK_REPLY" id="quick" />
                      <Label htmlFor="quick">Quick Reply</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="PHONE_NUMBER" id="phone" />
                      <Label htmlFor="phone">Phone Number</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="URL" id="url" />
                      <Label htmlFor="url">Website URL</Label>
                    </div>
                  </div>
                </RadioGroup>

                {buttonAction !== "NONE" && (
                  <div className="space-y-3 pt-3 border-t">
                    <div className="space-y-2">
                      <Label>Button Text</Label>
                      <Input
                        placeholder="Enter button text"
                        value={buttonText}
                        onChange={(e) => setButtonText(e.target.value)}
                        maxLength={25}
                      />
                    </div>
                    {(buttonAction === "PHONE_NUMBER" || buttonAction === "URL") && (
                      <div className="space-y-2">
                        <Label>{buttonAction === "PHONE_NUMBER" ? "Phone Number" : "URL"}</Label>
                        <Input
                          placeholder={buttonAction === "PHONE_NUMBER" ? "+1234567890" : "https://example.com"}
                          value={buttonValue}
                          onChange={(e) => setButtonValue(e.target.value)}
                        />
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Submit Button */}
            <div className="flex justify-end gap-3">
              <Button 
                variant="outline" 
                onClick={() => router.push("/whatsapp-templates")}
                disabled={creating}
              >
                Cancel
              </Button>
              <Button 
                onClick={handleSubmit}
                disabled={creating}
                className="bg-emerald-600 hover:bg-emerald-700"
              >
                <Save className="h-4 w-4 mr-2" />
                {creating ? "Creating..." : "Create & Submit for Approval"}
              </Button>
            </div>
          </div>

          {/* Preview Section */}
          <div className="lg:col-span-1">
            <div className="sticky top-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Preview</CardTitle>
                  <CardDescription>How your template will appear</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="bg-gradient-to-b from-green-50 to-green-100 rounded-lg p-4">
                    <div className="bg-white rounded-lg shadow-sm p-3 space-y-2">
                      {headerText && (
                        <div className="font-semibold text-gray-900 pb-2 border-b">{headerText}</div>
                      )}
                      {templateType !== "TEXT" && (
                        <div className="flex items-center justify-center h-32 bg-gray-100 rounded">
                          {templateType === "IMAGE" && <ImageIcon className="h-12 w-12 text-gray-400" />}
                          {templateType === "VIDEO" && <Video className="h-12 w-12 text-gray-400" />}
                          {templateType === "DOCUMENT" && <FileText className="h-12 w-12 text-gray-400" />}
                          {templateType === "LOCATION" && <MapPin className="h-12 w-12 text-gray-400" />}
                        </div>
                      )}
                      {templateType !== "TEXT" && headerMediaUrl && (
                        <p className="text-xs text-gray-500 break-all">{headerMediaUrl}</p>
                      )}
                      <div className="text-gray-700 whitespace-pre-wrap text-sm">
                        {bodyText || "Your message will appear here..."}
                      </div>
                      {footerText && (
                        <div className="pt-2 text-xs text-gray-500 border-t">{footerText}</div>
                      )}
                      {buttonAction !== "NONE" && buttonText && (
                        <div className="pt-2">
                          <button className="w-full py-2 px-4 bg-white border border-gray-300 rounded text-sm font-medium text-blue-600 hover:bg-gray-50">
                            {buttonText}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
