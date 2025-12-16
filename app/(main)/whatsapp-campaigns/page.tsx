"use client";
export const dynamic = "force-dynamic";

import { useState, useEffect } from "react";
import { useUser } from "@/context/UserContext";
import Header from "@/components/header";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import {
  Plus, Send, Search, CheckCircle2, Clock,
  Users, TrendingUp, MessageSquare, Eye, Trash2,
  Upload, Download, Filter, AlertCircle, Tag, Bot, FileText
} from "lucide-react";
import { motion } from "framer-motion";
import { format, parseISO } from "date-fns";
import { createClientComponentClient } from "@supabase/auth-helpers-nextjs";

const supabase = createClientComponentClient();

interface Campaign {
  id: string;
  campaign_name: string;
  template_name: string;
  status: string;
  total_recipients: number;
  sent_count: number;
  delivered_count: number;
  read_count: number;
  replied_count: number;
  created_at: string;
  started_at?: string | null;
  completed_at?: string | null;
  scheduled_at?: string | null;
  failed_count?: number; // Optional as older campaigns might not have it populated
}

interface Lead {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  ai_name?: string | null;
  custom_attributes?: Record<string, any> | null;
}

interface Template {
  id: string; // Meta template ID for display
  db_id: string; // Supabase UUID - THIS is what we send to backend
  name: string;
  status: string;
  category?: string;
  components?: any[] | null;
  body_text?: string | null;
  parameter_format?: string | null;
}

interface VariableMappingEntry {
  source: "lead_field" | "custom_attribute" | "static";
  field?: "name" | "email" | "phone";
  attribute?: string;
  value?: string;
  fallback_value?: string;
}

interface AI {
  id: string;
  ai_name: string;
}

interface LeadTag {
  id: string;
  name: string;
  color?: string | null;
}

const leadFieldOptions: { label: string; value: "name" | "email" | "phone" }[] = [
  { label: "Lead name", value: "name" },
  { label: "Email", value: "email" },
  { label: "Phone", value: "phone" }
];

const extractPlaceholders = (bodyText: string | null | undefined): string[] => {
  if (!bodyText) return [];
  const matches = Array.from(bodyText.matchAll(/{{\s*(\d+)\s*}}/g)).map(match => match[1]);
  const unique = Array.from(new Set(matches));
  return unique.sort((a, b) => Number(a) - Number(b));
};

export default function WhatsAppCampaignsPage() {
  const { user } = useUser();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [selectedLeads, setSelectedLeads] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [selectedCampaign, setSelectedCampaign] = useState<Campaign | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  // Form state
  const [campaignName, setCampaignName] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState("");
  const [selectedAi, setSelectedAi] = useState("");
  const [sending, setSending] = useState(false);
  const [sendProgress, setSendProgress] = useState(0);
  const [hasIntegration, setHasIntegration] = useState(true);
  const [validAiIds, setValidAiIds] = useState<Set<string>>(new Set());

  // Real data
  const [templates, setTemplates] = useState<Template[]>([]);
  const [ais, setAis] = useState<AI[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const [templateBodyText, setTemplateBodyText] = useState<string>("");
  const [templatePlaceholders, setTemplatePlaceholders] = useState<string[]>([]);
  const [variableMapping, setVariableMapping] = useState<Record<string, VariableMappingEntry>>({});
  const [customAttributeKeys, setCustomAttributeKeys] = useState<string[]>([]);

  // Multi-step Follow-up state
  interface FollowupStep {
    id: string;
    delay: string;
    templateId: string;
    imageUrl: string;
    uploading: boolean;
    variableMapping: Record<string, VariableMappingEntry>;
    placeholders: string[];
  }

  const [followupEnabled, setFollowupEnabled] = useState(false);
  const [followupSteps, setFollowupSteps] = useState<FollowupStep[]>([]);

  const addFollowupStep = () => {
    if (followupSteps.length >= 3) return;
    setFollowupSteps([
      ...followupSteps,
      {
        id: Math.random().toString(36).substr(2, 9),
        delay: "24",
        templateId: "",
        imageUrl: "",
        uploading: false,
        variableMapping: {},
        placeholders: []
      }
    ]);
  };

  const removeFollowupStep = (id: string) => {
    setFollowupSteps(followupSteps.filter(step => step.id !== id));
  };

  const updateFollowupStep = (id: string, field: keyof FollowupStep, value: any) => {
    setFollowupSteps(followupSteps.map(step => {
      if (step.id === id) {
        const updated = { ...step, [field]: value };

        // If template changed, extract placeholders and reset mapping
        if (field === 'templateId' && value) {
          const tpl = templates.find(t => t.db_id === value);
          if (tpl) {
            const bodyText = tpl.components?.find((c: any) => c.type === 'BODY')?.text;
            const placeholders = extractPlaceholders(bodyText);
            updated.placeholders = placeholders;

            // Initialize mapping for new placeholders
            const newMapping: Record<string, VariableMappingEntry> = {};
            placeholders.forEach(placeholder => {
              if (step.variableMapping[placeholder]) {
                newMapping[placeholder] = step.variableMapping[placeholder];
              } else {
                newMapping[placeholder] = {
                  source: 'lead_field',
                  field: 'name',
                  fallback_value: ''
                };
              }
            });
            updated.variableMapping = newMapping;
          }
        }

        return updated;
      }
      return step;
    }));
  };

  const updateFollowupStepMapping = (stepId: string, placeholder: string, entry: VariableMappingEntry) => {
    setFollowupSteps(followupSteps.map(step => {
      if (step.id === stepId) {
        return {
          ...step,
          variableMapping: {
            ...step.variableMapping,
            [placeholder]: entry
          }
        };
      }
      return step;
    }));
  };

  const handleFollowupImageUpload = async (stepId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;

    const file = e.target.files[0];
    updateFollowupStep(stepId, 'uploading', true);

    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `campaign-followups/${Date.now()}_${stepId}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('campaign-media')
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      const { data } = supabase.storage
        .from('campaign-media')
        .getPublicUrl(fileName);

      updateFollowupStep(stepId, 'imageUrl', data.publicUrl);
      toast.success("Image uploaded");
    } catch (error: any) {
      console.error('Error uploading image:', error);
      toast.error("Failed to upload image");
    } finally {
      updateFollowupStep(stepId, 'uploading', false);
    }
  };

  // Tag-based recipient selection
  const [allTags, setAllTags] = useState<LeadTag[]>([]);
  const [selectedTags, setSelectedTags] = useState<Set<string>>(new Set());

  const fetchAIs = async () => {
    if (!user?.id) return;
    try {
      const { data: aisData, error: aisError } = await supabase
        .from("business_info")
        .select("id, ai_name")
        .eq("user_id", user.id);

      if (aisError) throw aisError;

      const { data: intData, error: intError } = await supabase
        .from("whatsapp_integrations")
        .select("ai_id")
        .eq("user_id", user.id);

      if (intError) throw intError;

      const validIds = new Set(intData?.map(i => i.ai_id) || []);
      setValidAiIds(validIds);

      if (aisData) {
        setAis(aisData);
        // Auto-select first AI if available
        if (aisData.length > 0 && !selectedAi) {
          setSelectedAi(aisData[0].id);
        }
      }
    } catch (error) {
      console.error("Error fetching AIs:", error);
    }
  };

  const fetchTemplates = async (aiId: string) => {
    if (!aiId) return;
    setLoadingTemplates(true);
    try {
      const response = await fetch(`/api/whatsapp/templates/list?ai_id=${aiId}&status=APPROVED`);
      const data = await response.json();

      if (data.success && data.templates) {
        // Map templates to ensure we have db_id (Supabase UUID)
        const mapped = data.templates
          .filter((t: any) => t.db_id) // Only include templates saved in our DB
          .map((t: any) => ({
            id: t.id, // Meta template ID
            db_id: t.db_id, // Supabase UUID (required for campaign creation)
            name: t.name,
            status: t.status,
            category: t.category,
            components: t.components ?? null,
            body_text: t.body_text ?? null,
            parameter_format: t.parameter_format ?? null
          }));
        setTemplates(mapped);
      } else {
        setTemplates([]);
      }
    } catch (error) {
      console.error("Error fetching templates:", error);
      toast.error("Failed to load templates");
    } finally {
      setLoadingTemplates(false);
    }
  };

  const fetchCampaigns = async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const aiParam = selectedAi ? `?ai_id=${selectedAi}` : "";
      const response = await fetch(`/api/whatsapp/campaigns/list${aiParam}`);
      const data = await response.json();

      if (data.success && data.campaigns) {
        setCampaigns(data.campaigns);
      } else {
        setCampaigns([]);
      }
    } catch (error) {
      console.error("Error fetching campaigns:", error);
      toast.error("Failed to load campaigns");
    } finally {
      setLoading(false);
    }
  };

  const fetchLeads = async () => {
    if (!user?.id) return;
    try {
      const { data, error } = await supabase
        .from("end_users")
        .select("id, name, email, phone, custom_attributes")
        .eq("client_id", user.id)
        .not("phone", "is", null);

      if (!error && data) {
        const customKeys = new Set<string>();
        data.forEach((lead: any) => {
          if (lead.custom_attributes && typeof lead.custom_attributes === "object") {
            Object.keys(lead.custom_attributes).forEach((key) => {
              if (key) customKeys.add(key);
            });
          }
        });
        setCustomAttributeKeys(Array.from(customKeys).sort((a, b) => a.localeCompare(b)));
        setLeads(data);
      }
    } catch (error) {
      console.error("Error fetching leads:", error);
    }
  };

  const fetchTags = async () => {
    if (!user?.id) return;
    try {
      const { data, error } = await supabase
        .from("lead_tags")
        .select("id, name, color")
        .eq("user_id", user.id)
        .order("name");

      if (!error && data) {
        setAllTags(data);
      }
    } catch (error) {
      console.error("Error fetching tags:", error);
    }
  };

  useEffect(() => {
    if (!selectedTemplate) {
      setTemplateBodyText("");
      setTemplatePlaceholders([]);
      setVariableMapping({});
      return;
    }

    const template = templates.find((t) => t.db_id === selectedTemplate);
    if (!template) {
      setTemplateBodyText("");
      setTemplatePlaceholders([]);
      setVariableMapping({});
      return;
    }

    let bodyText = template.body_text || "";

    if (!bodyText && Array.isArray(template.components)) {
      const bodyComponent = template.components.find((component: any) => component?.type === "BODY");
      if (bodyComponent?.text) {
        bodyText = bodyComponent.text;
      }
    }

    setTemplateBodyText(bodyText);
    const placeholders = extractPlaceholders(bodyText);
    setTemplatePlaceholders(placeholders);

    setVariableMapping((prev) => {
      const next: Record<string, VariableMappingEntry> = {};
      placeholders.forEach((placeholder) => {
        if (prev[placeholder]) {
          next[placeholder] = prev[placeholder];
        } else {
          next[placeholder] = {
            source: "lead_field",
            field: "name",
            fallback_value: ""
          };
        }
      });
      return next;
    });
  }, [selectedTemplate, templates]);

  useEffect(() => {
    if (user?.id) {
      fetchAIs();
      fetchLeads();
      fetchTags();
    }
  }, [user]);

  // Effect to update integration status (purely local state)
  useEffect(() => {
    if (selectedAi) {
      const hasInt = validAiIds.has(selectedAi);
      setHasIntegration(hasInt);
    }
  }, [selectedAi, validAiIds]);

  // Effect to fetch data (network calls) - Only triggers when selectedAi changes
  useEffect(() => {
    if (selectedAi) {
      // Always fetch campaigns to show history
      fetchCampaigns();

      // Only fetch templates if we think we might have an integration
      // We check validAiIds.has(selectedAi) directly here to avoid dependency on the separate hasIntegration state
      // preventing race conditions.
      const hasInt = validAiIds.has(selectedAi);
      if (hasInt) {
        fetchTemplates(selectedAi);
      } else {
        setTemplates([]);
      }
    }
  }, [selectedAi]); // Removed validAiIds from dependency to prevent double-fetching

  const filteredLeads = leads.filter(lead =>
    searchQuery === "" ||
    lead.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    lead.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    lead.phone?.includes(searchQuery)
  );

  const handleSelectAll = () => {
    if (selectedLeads.size === filteredLeads.length) {
      setSelectedLeads(new Set());
    } else {
      setSelectedLeads(new Set(filteredLeads.map(l => l.id)));
    }
  };

  // Auto-populate leads when tags are selected
  useEffect(() => {
    if (!user?.id) return;

    if (selectedTags.size === 0) {
      setSelectedLeads(new Set());
      return;
    }

    const fetchLeadsByTags = async () => {
      try {
        const { data, error } = await supabase
          .from("lead_tag_map")
          .select("lead_id")
          .eq("user_id", user.id)
          .in("tag_id", Array.from(selectedTags));

        if (!error && data) {
          const leadIds = new Set(data.map((mapping: any) => mapping.lead_id));
          setSelectedLeads(leadIds);
        }
      } catch (error) {
        console.error("Error fetching leads by tags:", error);
      }
    };

    fetchLeadsByTags();
  }, [selectedTags, user]);

  const updateMappingEntry = (placeholder: string, entry: VariableMappingEntry) => {
    setVariableMapping((prev) => ({
      ...prev,
      [placeholder]: entry
    }));
  };

  const handleSendCampaign = async () => {
    if (!campaignName.trim()) {
      toast.error("Campaign name is required");
      return;
    }
    if (!selectedAi) {
      toast.error("Please select an AI");
      return;
    }
    if (!selectedTemplate) {
      toast.error("Please select a template");
      return;
    }
    if (selectedLeads.size === 0) {
      toast.error("Please select at least one recipient");
      return;
    }

    // Validate follow-up steps
    if (followupEnabled) {
      if (followupSteps.length === 0) {
        toast.error("Please add at least one follow-up step or disable follow-ups");
        return;
      }
      for (let i = 0; i < followupSteps.length; i++) {
        if (!followupSteps[i].templateId) {
          toast.error(`Please select a template for Follow-up Step ${i + 1}`);
          return;
        }
      }
    }

    if (templatePlaceholders.length > 0) {
      for (const placeholder of templatePlaceholders) {
        const config = variableMapping[placeholder];
        if (!config) {
          toast.error(`Set a value for placeholder {{${placeholder}}}`);
          return;
        }

        if (config.source === "lead_field") {
          if (!config.field) {
            toast.error(`Choose a lead field for {{${placeholder}}}`);
            return;
          }
        } else if (config.source === "custom_attribute") {
          if (!config.attribute) {
            toast.error(`Choose a custom attribute for {{${placeholder}}}`);
            return;
          }
        } else if (config.source === "static") {
          if (!config.value || !config.value.trim()) {
            toast.error(`Provide a static value for {{${placeholder}}}`);
            return;
          }
        }
      }
    }

    setSending(true);
    setSendProgress(10);

    try {
      // Step 1: Create campaign
      // Find the selected template to get its db_id
      const template = templates.find(t => t.db_id === selectedTemplate);
      if (!template) {
        throw new Error("Selected template not found");
      }

      const payloadMapping: Record<string, VariableMappingEntry> | null = templatePlaceholders.length > 0
        ? templatePlaceholders.reduce((acc, placeholder) => {
          const config = variableMapping[placeholder];
          if (!config) return acc;
          const entry: VariableMappingEntry = {
            source: config.source
          };
          if (config.source === "lead_field" && config.field) {
            entry.field = config.field;
          }
          if (config.source === "custom_attribute" && config.attribute) {
            entry.attribute = config.attribute;
          }
          if (config.source === "static" && config.value) {
            entry.value = config.value.trim();
          }
          if (config.fallback_value && config.fallback_value.trim().length > 0) {
            entry.fallback_value = config.fallback_value.trim();
          }
          acc[placeholder] = entry;
          return acc;
        }, {} as Record<string, VariableMappingEntry>)
        : null;

      // Prepare follow-up config (Multi-step)
      let followupConfig = null;
      if (followupEnabled && followupSteps.length > 0) {
        followupConfig = followupSteps.map((step, index) => {
          const tpl = templates.find(t => t.db_id === step.templateId);

          // Build variable mapping for this step
          const stepVariableMapping: Record<string, VariableMappingEntry> | null =
            step.placeholders.length > 0
              ? step.placeholders.reduce((acc, placeholder) => {
                const config = step.variableMapping[placeholder];
                if (config) {
                  const entry: VariableMappingEntry = {
                    source: config.source,
                    fallback_value: config.fallback_value
                  };
                  if (config.source === "lead_field" && config.field) {
                    entry.field = config.field;
                  }
                  if (config.source === "custom_attribute" && config.attribute) {
                    entry.attribute = config.attribute;
                  }
                  if (config.source === "static" && config.value) {
                    entry.value = config.value;
                  }
                  acc[placeholder] = entry;
                }
                return acc;
              }, {} as Record<string, VariableMappingEntry>)
              : null;

          return {
            step: index + 1,
            enabled: true,
            delay_hours: parseFloat(step.delay),
            template_id: step.templateId,
            template_name: tpl?.name,
            image_url: step.imageUrl || null,
            variable_mapping: stepVariableMapping
          };
        });
      }

      const createResponse = await fetch("/api/whatsapp/campaigns/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ai_id: selectedAi,
          campaign_name: campaignName,
          template_id: template.db_id, // Use Supabase UUID, not Meta ID
          lead_ids: Array.from(selectedLeads),
          variable_mapping: payloadMapping,
          followup_config: followupConfig
        })
      });

      const createData = await createResponse.json();
      setSendProgress(30);

      if (!createData.success) {
        throw new Error(createData.error || "Failed to create campaign");
      }

      // Step 2: Send campaign
      const sendResponse = await fetch("/api/whatsapp/campaigns/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          campaign_id: createData.campaign_id
        })
      });

      const sendData = await sendResponse.json();
      setSendProgress(100);

      if (!sendData.success) {
        throw new Error(sendData.error || "Failed to send campaign");
      }

      toast.success(`Campaign sent! ${sendData.sent_count} messages sent, ${sendData.failed_count} failed.`);
      setCreateDialogOpen(false);
      fetchCampaigns();

      // Reset form
      setCampaignName("");
      setSelectedTemplate("");
      setSelectedLeads(new Set());
      setTemplateBodyText("");
      setTemplatePlaceholders([]);
      setVariableMapping({});
      setFollowupEnabled(false);
      setFollowupSteps([]);
    } catch (error: any) {
      console.error("Campaign error:", error);
      toast.error(error.message || "Failed to send campaign");
    } finally {
      setSending(false);
      setSendProgress(0);
    }
  };

  const stats = campaigns.reduce((acc, c) => ({
    total_sent: acc.total_sent + c.sent_count,
    total_delivered: acc.total_delivered + c.delivered_count,
    total_read: acc.total_read + c.read_count,
    total_replied: acc.total_replied + c.replied_count,
  }), { total_sent: 0, total_delivered: 0, total_read: 0, total_replied: 0 });

  // Helper to ensure consistent stats across List and Detail views
  const getCampaignStats = (c: Campaign) => {
    // User requested RAW counts from DB without manipulation.
    // This may result in Read > Delivered if webhooks are missed, but it reflects DB truth.
    const replied = c.replied_count || 0;
    const read = c.read_count || 0;
    const delivered = c.delivered_count || 0;

    const sent = c.sent_count || 0;
    const failed = c.failed_count || 0;
    const total = c.total_recipients || 1;

    // Pending = Sent - (Delivered + Failed).
    const pending = Math.max(0, sent - delivered - failed);

    return { replied, read, delivered, sent, failed, pending, total };
  };

  return (
    <div className="min-h-screen bg-white">
      <Header
        title="WhatsApp Campaigns"
        description="Send bulk messages and track campaign performance"
        showTitleInHeader={false}
      />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* AI Selector - Always Visible */}
        {ais.length > 0 && (
          <div className="mb-8">
            <Card className="bg-white/80 backdrop-blur-sm border-emerald-100 shadow-sm">
              <CardContent className="pt-6">
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                  <div className="flex items-center gap-2 text-emerald-900 font-medium sm:min-w-[120px]">
                    <Bot className="h-4 w-4" />
                    <label>Viewing campaigns for:</label>
                  </div>
                  <Select
                    value={selectedAi || undefined}
                    onValueChange={(value) => setSelectedAi(value)}
                  >
                    <SelectTrigger className="w-full sm:w-[300px] bg-white border-emerald-200 focus:ring-emerald-100">
                      <SelectValue placeholder="Select an AI" />
                    </SelectTrigger>
                    <SelectContent>
                      {ais.map((ai) => (
                        <SelectItem key={ai.id} value={ai.id}>
                          {ai.ai_name || "Untitled AI"}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Total Sent</p>
                    <p className="text-2xl font-bold text-gray-900">{stats.total_sent}</p>
                  </div>
                  <Send className="h-8 w-8 text-blue-400" />
                </div>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Delivered</p>
                    <p className="text-2xl font-bold text-emerald-600">{stats.total_delivered}</p>
                  </div>
                  <CheckCircle2 className="h-8 w-8 text-emerald-400" />
                </div>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Read</p>
                    <p className="text-2xl font-bold text-purple-600">{stats.total_read}</p>
                  </div>
                  <Eye className="h-8 w-8 text-purple-400" />
                </div>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Replied</p>
                    <p className="text-2xl font-bold text-orange-600">{stats.total_replied}</p>
                  </div>
                  <MessageSquare className="h-8 w-8 text-orange-400" />
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        <div className="mb-6 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 flex items-start gap-3">
          <AlertCircle className="h-5 w-5 shrink-0 text-amber-500" />
          <p>
            <span className="font-semibold">Reminder:</span> WhatsApp only reports message reads for recipients with read receipts enabled. Read counts may stay at zero even when recipients view your message but have receipts turned off.
          </p>
        </div>

        {/* Create Campaign Button */}
        <div className="mb-6">
          <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
            <Button onClick={() => setCreateDialogOpen(true)} className="bg-emerald-600 hover:bg-emerald-700">
              <Plus className="h-4 w-4 mr-2" />
              Create Campaign
            </Button>

            <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Create Bulk Campaign</DialogTitle>
                <DialogDescription>Select recipients and template to send bulk WhatsApp messages</DialogDescription>
              </DialogHeader>

              <div className="space-y-6 py-4">
                {/* Campaign Name */}
                <div className="space-y-2">
                  <Label htmlFor="campaignName">Campaign Name *</Label>
                  <Input
                    id="campaignName"
                    placeholder="e.g., Summer Sale 2024"
                    value={campaignName}
                    onChange={(e) => setCampaignName(e.target.value)}
                  />
                </div>

                {/* AI Selection */}
                <div className="space-y-2">
                  <Label htmlFor="ai">Select WhatsApp Number *</Label>
                  <Select value={selectedAi} onValueChange={(val) => {
                    setSelectedAi(val);
                    setSelectedTemplate(""); // Reset template when AI changes
                  }}>
                    <SelectTrigger id="ai">
                      <SelectValue placeholder="Choose a WhatsApp number" />
                    </SelectTrigger>
                    <SelectContent>
                      {ais.map(ai => (
                        <SelectItem key={ai.id} value={ai.id}>{ai.ai_name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {!hasIntegration && selectedAi && (
                  <div className="rounded-md bg-yellow-50 p-3 text-sm text-yellow-800 border border-yellow-200">
                    <p className="font-medium">No WhatsApp Integration Found</p>
                    <p className="mt-1">This AI does not have a connected WhatsApp number. Please connect one in Integrations.</p>
                  </div>
                )}

                {/* Template Selection */}
                <div className="space-y-2">
                  <Label htmlFor="template">Select Template *</Label>
                  <Select
                    value={selectedTemplate}
                    onValueChange={setSelectedTemplate}
                    disabled={!selectedAi || loadingTemplates || !hasIntegration}
                  >
                    <SelectTrigger id="template">
                      <SelectValue placeholder={
                        !selectedAi ? "Select a WhatsApp number first" :
                          loadingTemplates ? "Loading templates..." :
                            templates.length === 0 ? "No approved templates" :
                              "Choose an approved template"
                      } />
                    </SelectTrigger>
                    <SelectContent>
                      {templates.map(t => (
                        <SelectItem key={t.db_id} value={t.db_id}>
                          {t.name} {t.category && `(${t.category})`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {templateBodyText && (
                  <div className="space-y-2">
                    <Label>Template Preview</Label>
                    <div className="rounded-md border bg-slate-50 p-3 text-sm text-slate-700 whitespace-pre-line">
                      {templateBodyText}
                    </div>
                  </div>
                )}

                {templatePlaceholders.length > 0 && (
                  <div className="space-y-3">
                    <div>
                      <h4 className="text-sm font-semibold text-slate-700">Personalization</h4>
                      <p className="text-xs text-slate-500">Map each template variable to a lead field, custom attribute, or a fixed value.</p>
                    </div>
                    <div className="space-y-3">
                      {templatePlaceholders.map((placeholder) => {
                        const mapping = variableMapping[placeholder] ?? { source: "lead_field", field: "name", fallback_value: "" };
                        return (
                          <div key={placeholder} className="rounded-lg border p-3 space-y-3">
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-medium text-slate-700">{"Placeholder {{" + placeholder + "}}"}</span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                              <div className="space-y-2">
                                <Label className="text-xs uppercase tracking-wide text-slate-500">Source</Label>
                                <Select
                                  value={mapping.source}
                                  onValueChange={(value: "lead_field" | "custom_attribute" | "static") => {
                                    const next: VariableMappingEntry = {
                                      source: value,
                                      fallback_value: mapping.fallback_value ?? ""
                                    };
                                    if (value === "lead_field") {
                                      next.field = mapping.field ?? "name";
                                    }
                                    if (value === "custom_attribute") {
                                      next.attribute = mapping.attribute ?? customAttributeKeys[0] ?? "";
                                    }
                                    if (value === "static") {
                                      next.value = mapping.value ?? "";
                                    }
                                    updateMappingEntry(placeholder, next);
                                  }}
                                >
                                  <SelectTrigger>
                                    <SelectValue placeholder="Select source" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="lead_field">Lead field</SelectItem>
                                    <SelectItem value="custom_attribute" disabled={customAttributeKeys.length === 0}>
                                      Custom attribute
                                    </SelectItem>
                                    <SelectItem value="static">Static value</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                              <div className="space-y-2">
                                <Label className="text-xs uppercase tracking-wide text-slate-500">
                                  {mapping.source === "lead_field" && "Lead field"}
                                  {mapping.source === "custom_attribute" && "Custom attribute"}
                                  {mapping.source === "static" && "Static value"}
                                </Label>
                                {mapping.source === "lead_field" && (
                                  <Select
                                    value={mapping.field ?? "name"}
                                    onValueChange={(value: "name" | "email" | "phone") => {
                                      updateMappingEntry(placeholder, {
                                        ...mapping,
                                        source: "lead_field",
                                        field: value
                                      });
                                    }}
                                  >
                                    <SelectTrigger>
                                      <SelectValue placeholder="Choose field" />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {leadFieldOptions.map((option) => (
                                        <SelectItem key={option.value} value={option.value}>
                                          {option.label}
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                )}
                                {mapping.source === "custom_attribute" && (
                                  <Select
                                    value={mapping.attribute ?? (customAttributeKeys[0] ?? "")}
                                    onValueChange={(value: string) => {
                                      updateMappingEntry(placeholder, {
                                        ...mapping,
                                        source: "custom_attribute",
                                        attribute: value
                                      });
                                    }}
                                  >
                                    <SelectTrigger>
                                      <SelectValue placeholder={customAttributeKeys.length === 0 ? "No custom attributes" : "Choose attribute"} />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {customAttributeKeys.length === 0 ? (
                                        <SelectItem value="" disabled>
                                          No custom attributes available
                                        </SelectItem>
                                      ) : (
                                        customAttributeKeys.map((key) => (
                                          <SelectItem key={key} value={key}>
                                            {key}
                                          </SelectItem>
                                        ))
                                      )}
                                    </SelectContent>
                                  </Select>
                                )}
                                {mapping.source === "static" && (
                                  <Input
                                    value={mapping.value ?? ""}
                                    onChange={(event) => {
                                      updateMappingEntry(placeholder, {
                                        ...mapping,
                                        source: "static",
                                        value: event.target.value
                                      });
                                    }}
                                    placeholder="Enter value"
                                  />
                                )}
                              </div>
                              <div className="space-y-2">
                                <Label className="text-xs uppercase tracking-wide text-slate-500">Fallback (optional)</Label>
                                <Input
                                  value={mapping.fallback_value ?? ""}
                                  onChange={(event) => {
                                    updateMappingEntry(placeholder, {
                                      ...mapping,
                                      fallback_value: event.target.value
                                    });
                                  }}
                                  placeholder="Value to use if selected data is missing"
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Tag Filter */}
                {allTags.length > 0 && (
                  <div className="space-y-3 p-4 border rounded-lg bg-slate-50">
                    <div className="flex items-center gap-2">
                      <Tag className="h-4 w-4 text-slate-600" />
                      <Label className="text-sm font-medium">Filter by Tags (Optional)</Label>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Select tags to auto-populate recipients. You can still manually adjust selections below.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {allTags.map(tag => {
                        const isSelected = selectedTags.has(tag.id);
                        return (
                          <Badge
                            key={tag.id}
                            variant={isSelected ? "default" : "outline"}
                            className="cursor-pointer hover:opacity-80 transition-opacity"
                            onClick={() => {
                              const newTags = new Set(selectedTags);
                              if (isSelected) {
                                newTags.delete(tag.id);
                              } else {
                                newTags.add(tag.id);
                              }
                              setSelectedTags(newTags);
                            }}
                          >
                            {tag.name}
                          </Badge>
                        );
                      })}
                    </div>
                    {selectedTags.size > 0 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedTags(new Set())}
                        className="text-xs"
                      >
                        Clear tag filters
                      </Button>
                    )}
                  </div>
                )}

                {/* Recipients */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label>Select Recipients *</Label>
                    <Badge variant="secondary">{selectedLeads.size} selected</Badge>
                  </div>

                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      placeholder="Search by name, email, or phone..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-10"
                    />
                  </div>

                  <div className="flex items-center space-x-2 py-2">
                    <Checkbox
                      id="selectAll"
                      checked={selectedLeads.size === filteredLeads.length && filteredLeads.length > 0}
                      onCheckedChange={handleSelectAll}
                    />
                    <Label htmlFor="selectAll" className="text-sm font-medium cursor-pointer">
                      Select All ({filteredLeads.length})
                    </Label>
                  </div>

                  <ScrollArea className="h-[300px] border rounded-lg p-3">
                    <div className="space-y-2">
                      {filteredLeads.map((lead) => (
                        <div key={lead.id} className="flex items-center space-x-2 p-2 hover:bg-gray-50 rounded">
                          <Checkbox
                            id={lead.id}
                            checked={selectedLeads.has(lead.id)}
                            onCheckedChange={(checked) => {
                              const newSelected = new Set(selectedLeads);
                              if (checked) {
                                newSelected.add(lead.id);
                              } else {
                                newSelected.delete(lead.id);
                              }
                              setSelectedLeads(newSelected);
                            }}
                          />
                          <Label htmlFor={lead.id} className="flex-1 cursor-pointer">
                            <div className="flex items-center justify-between">
                              <div>
                                <p className="font-medium text-sm">{lead.name || "Unknown"}</p>
                                <p className="text-xs text-gray-500">
                                  {lead.email || lead.phone}
                                </p>
                              </div>
                              <span className="text-xs text-gray-400">{lead.phone}</span>
                            </div>
                          </Label>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                </div>

                {sending && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span>Sending messages...</span>
                      <span>{sendProgress}%</span>
                    </div>
                    <Progress value={sendProgress} className="h-2" />
                  </div>
                )}
              </div>

              {/* Follow-up Sequence */}
              <div className="space-y-4 pt-4 border-t">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <Label className="text-base font-semibold">Follow-up Sequence</Label>
                    <p className="text-sm text-slate-500">Automatically send follow-ups if no reply is received.</p>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="followup"
                      checked={followupEnabled}
                      onCheckedChange={(checked) => {
                        setFollowupEnabled(checked as boolean);
                        if (checked && followupSteps.length === 0) {
                          addFollowupStep();
                        }
                      }}
                    />
                    <Label htmlFor="followup">Enable Follow-ups</Label>
                  </div>
                </div>

                {followupEnabled && (
                  <div className="space-y-4 pl-4 border-l-2 border-slate-100">
                    {/* Pricing Disclaimer */}
                    <div className="rounded-md bg-blue-50 p-3 text-sm text-blue-800 border border-blue-200 flex items-start gap-2">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <p>
                        <strong>Note:</strong> Messages sent more than 24 hours after the first message may incur additional charges from Meta as they open a new conversation window.
                      </p>
                    </div>

                    {followupSteps.map((step, index) => (
                      <div key={step.id} className="relative rounded-lg border bg-slate-50 p-4 space-y-4">
                        <div className="flex items-center justify-between">
                          <h4 className="font-medium text-slate-700">Step {index + 1}</h4>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => removeFollowupStep(step.id)}
                            className="text-red-500 hover:text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label>Delay (Hours)</Label>
                            <div className="relative">
                              <Clock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                              <Input
                                type="number"
                                min="1"
                                className="pl-9"
                                value={step.delay}
                                onChange={(e) => updateFollowupStep(step.id, 'delay', e.target.value)}
                              />
                            </div>
                            <p className="text-xs text-slate-500">
                              {index === 0 ? "After campaign message" : `After Step ${index}`}
                            </p>
                          </div>

                          <div className="space-y-2">
                            <Label>Select Template</Label>
                            <Select
                              value={step.templateId}
                              onValueChange={(val) => updateFollowupStep(step.id, 'templateId', val)}
                            >
                              <SelectTrigger>
                                <SelectValue placeholder="Choose template" />
                              </SelectTrigger>
                              <SelectContent>
                                {templates.map(t => (
                                  <SelectItem key={t.db_id} value={t.db_id}>
                                    {t.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>

                        {/* Image Upload for this step */}
                        {step.templateId && (() => {
                          const tpl = templates.find(t => t.db_id === step.templateId);
                          const hasImageHeader = tpl?.components?.some(
                            (c: any) => c.type === "HEADER" && c.format === "IMAGE"
                          );

                          if (hasImageHeader) {
                            return (
                              <div className="space-y-2">
                                <Label>Header Image (Optional Override)</Label>
                                <div className="flex items-center gap-4">
                                  {step.imageUrl ? (
                                    <div className="relative h-20 w-20 rounded-md border overflow-hidden group">
                                      <img src={step.imageUrl} alt="Follow-up header" className="h-full w-full object-cover" />
                                      <button
                                        onClick={() => updateFollowupStep(step.id, 'imageUrl', "")}
                                        className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                                      >
                                        <Trash2 className="h-4 w-4 text-white" />
                                      </button>
                                    </div>
                                  ) : (
                                    <div className="flex-1">
                                      <Label
                                        htmlFor={`followup-image-${step.id}`}
                                        className="flex h-20 w-full cursor-pointer flex-col items-center justify-center rounded-md border border-dashed border-slate-300 bg-white hover:bg-slate-50"
                                      >
                                        <div className="flex flex-col items-center justify-center pt-5 pb-6">
                                          {step.uploading ? (
                                            <div className="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-blue-600" />
                                          ) : (
                                            <>
                                              <Upload className="h-6 w-6 text-slate-400 mb-1" />
                                              <p className="text-xs text-slate-500">Click to upload image</p>
                                            </>
                                          )}
                                        </div>
                                        <Input
                                          id={`followup-image-${step.id}`}
                                          type="file"
                                          accept="image/*"
                                          className="hidden"
                                          onChange={(e) => handleFollowupImageUpload(step.id, e)}
                                          disabled={step.uploading}
                                        />
                                      </Label>
                                    </div>
                                  )}
                                  <div className="text-xs text-slate-500 max-w-[200px]">
                                    <p>Upload an image to override the template's default media.</p>
                                    <p className="mt-1">If left empty, the default template image will be used.</p>
                                  </div>
                                </div>
                              </div>
                            );
                          }
                          return null;
                        })()}

                        {/* Variable Mapping for this step */}
                        {step.templateId && step.placeholders.length > 0 && (
                          <div className="space-y-3">
                            <div>
                              <h5 className="text-sm font-semibold text-slate-700">Personalization</h5>
                              <p className="text-xs text-slate-500">Map each template variable to a lead field, custom attribute, or a fixed value.</p>
                            </div>
                            <div className="space-y-3">
                              {step.placeholders.map((placeholder) => {
                                const mapping = step.variableMapping[placeholder] ?? { source: "lead_field", field: "name", fallback_value: "" };
                                return (
                                  <div key={placeholder} className="rounded-lg border p-3 space-y-3">
                                    <div className="flex items-center justify-between">
                                      <span className="text-sm font-medium text-slate-700">{"Placeholder {{" + placeholder + "}}"}</span>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                      <div className="space-y-2">
                                        <Label className="text-xs uppercase tracking-wide text-slate-500">Source</Label>
                                        <Select
                                          value={mapping.source}
                                          onValueChange={(value: "lead_field" | "custom_attribute" | "static") => {
                                            const next: VariableMappingEntry = {
                                              source: value,
                                              fallback_value: mapping.fallback_value ?? ""
                                            };
                                            if (value === "lead_field") {
                                              next.field = mapping.field ?? "name";
                                            }
                                            if (value === "custom_attribute") {
                                              next.attribute = mapping.attribute ?? customAttributeKeys[0] ?? "";
                                            }
                                            if (value === "static") {
                                              next.value = mapping.value ?? "";
                                            }
                                            updateFollowupStepMapping(step.id, placeholder, next);
                                          }}
                                        >
                                          <SelectTrigger>
                                            <SelectValue placeholder="Select source" />
                                          </SelectTrigger>
                                          <SelectContent>
                                            <SelectItem value="lead_field">Lead field</SelectItem>
                                            <SelectItem value="custom_attribute" disabled={customAttributeKeys.length === 0}>
                                              Custom attribute
                                            </SelectItem>
                                            <SelectItem value="static">Static value</SelectItem>
                                          </SelectContent>
                                        </Select>
                                      </div>
                                      <div className="space-y-2">
                                        <Label className="text-xs uppercase tracking-wide text-slate-500">
                                          {mapping.source === "lead_field" && "Lead field"}
                                          {mapping.source === "custom_attribute" && "Custom attribute"}
                                          {mapping.source === "static" && "Static value"}
                                        </Label>
                                        {mapping.source === "lead_field" && (
                                          <Select
                                            value={mapping.field ?? "name"}
                                            onValueChange={(value: "name" | "email" | "phone") => {
                                              updateFollowupStepMapping(step.id, placeholder, {
                                                ...mapping,
                                                source: "lead_field",
                                                field: value
                                              });
                                            }}
                                          >
                                            <SelectTrigger>
                                              <SelectValue placeholder="Choose field" />
                                            </SelectTrigger>
                                            <SelectContent>
                                              {leadFieldOptions.map((option) => (
                                                <SelectItem key={option.value} value={option.value}>
                                                  {option.label}
                                                </SelectItem>
                                              ))}
                                            </SelectContent>
                                          </Select>
                                        )}
                                        {mapping.source === "custom_attribute" && (
                                          <Select
                                            value={mapping.attribute ?? (customAttributeKeys[0] ?? "")}
                                            onValueChange={(value: string) => {
                                              updateFollowupStepMapping(step.id, placeholder, {
                                                ...mapping,
                                                source: "custom_attribute",
                                                attribute: value
                                              });
                                            }}
                                          >
                                            <SelectTrigger>
                                              <SelectValue placeholder={customAttributeKeys.length === 0 ? "No custom attributes" : "Choose attribute"} />
                                            </SelectTrigger>
                                            <SelectContent>
                                              {customAttributeKeys.length === 0 ? (
                                                <SelectItem value="" disabled>
                                                  No custom attributes available
                                                </SelectItem>
                                              ) : (
                                                customAttributeKeys.map((key) => (
                                                  <SelectItem key={key} value={key}>
                                                    {key}
                                                  </SelectItem>
                                                ))
                                              )}
                                            </SelectContent>
                                          </Select>
                                        )}
                                        {mapping.source === "static" && (
                                          <Input
                                            value={mapping.value ?? ""}
                                            onChange={(event) => {
                                              updateFollowupStepMapping(step.id, placeholder, {
                                                ...mapping,
                                                source: "static",
                                                value: event.target.value
                                              });
                                            }}
                                            placeholder="Enter value"
                                          />
                                        )}
                                      </div>
                                      <div className="space-y-2">
                                        <Label className="text-xs uppercase tracking-wide text-slate-500">Fallback (optional)</Label>
                                        <Input
                                          value={mapping.fallback_value ?? ""}
                                          onChange={(event) => {
                                            updateFollowupStepMapping(step.id, placeholder, {
                                              ...mapping,
                                              fallback_value: event.target.value
                                            });
                                          }}
                                          placeholder="Value to use if selected data is missing"
                                        />
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}

                    {followupSteps.length < 3 && (
                      <Button
                        variant="outline"
                        onClick={addFollowupStep}
                        className="w-full border-dashed"
                      >
                        <Plus className="h-4 w-4 mr-2" />
                        Add Follow-up Step
                      </Button>
                    )}
                  </div>
                )}
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setCreateDialogOpen(false)} disabled={sending}>
                  Cancel
                </Button>
                <Button onClick={handleSendCampaign} disabled={sending || !hasIntegration} className="bg-emerald-600 hover:bg-emerald-700">
                  {sending ? "Sending..." : `Send to ${selectedLeads.size} Recipients`}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        {/* Campaigns List */}
        <Card>
          <CardHeader>
            <CardTitle>Campaign History</CardTitle>
            <CardDescription>Track performance of your WhatsApp campaigns</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-center py-12">
                <Clock className="h-8 w-8 animate-spin mx-auto text-gray-400 mb-3" />
                <p className="text-gray-500">Loading campaigns...</p>
              </div>
            ) : campaigns.length === 0 ? (
              <div className="text-center py-12">
                <Send className="h-12 w-12 mx-auto text-gray-300 mb-3" />
                <p className="text-gray-500 mb-2">No campaigns yet</p>
                <Button variant="outline" onClick={() => setCreateDialogOpen(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Create Your First Campaign
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                {campaigns.map((campaign) => {
                  const stats = getCampaignStats(campaign);
                  return (
                    <motion.div
                      key={campaign.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="border rounded-lg p-4 hover:shadow-md transition-shadow"
                    >
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <h3 className="font-semibold text-gray-900">{campaign.campaign_name}</h3>
                          <p className="text-sm text-gray-500">Template: {campaign.template_name}</p>
                        </div>
                        <Badge variant={campaign.status === "COMPLETED" ? "default" : "secondary"}>
                          {campaign.status}
                        </Badge>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-7 gap-4 mb-3">
                        <div>
                          <p className="text-xs text-gray-500">Recipients</p>
                          <p className="text-lg font-semibold">{stats.total}</p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">Sent</p>
                          <p className="text-lg font-semibold text-blue-600">{stats.sent}</p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">Pending</p>
                          <p className="text-lg font-semibold text-amber-500">{stats.pending}</p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">Failed</p>
                          <p className="text-lg font-semibold text-red-500">{stats.failed}</p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">Delivered</p>
                          <p className="text-lg font-semibold text-emerald-600">{stats.delivered}</p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">Read</p>
                          <p className="text-lg font-semibold text-purple-600">{stats.read}</p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">Replied</p>
                          <p className="text-lg font-semibold text-orange-600">{stats.replied}</p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs text-gray-500">
                        <span>Created {format(parseISO(campaign.created_at), "MMM d, yyyy 'at' h:mm a")}</span>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setSelectedCampaign(campaign);
                            setViewDialogOpen(true);
                          }}
                        >
                          <Eye className="h-3 w-3 mr-1" />
                          View Details
                        </Button>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Campaign Details Dialog */}
        <Dialog
          open={viewDialogOpen}
          onOpenChange={(open) => {
            setViewDialogOpen(open);
            if (!open) {
              setSelectedCampaign(null);
            }
          }}
        >
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader className="mb-6">
              <div className="flex items-start justify-between">
                <div>
                  <DialogTitle className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-emerald-600 to-green-600">
                    {selectedCampaign?.campaign_name || "Campaign Details"}
                  </DialogTitle>
                  <DialogDescription className="text-base mt-2">
                    {selectedCampaign?.created_at
                      ? `Launched on ${format(parseISO(selectedCampaign.created_at), "MMMM d, yyyy 'at' h:mm a")}`
                      : "Detailed performance analytics."}
                  </DialogDescription>
                </div>
                <Badge className={cn(
                  "px-3 py-1 text-sm font-medium",
                  selectedCampaign?.status === "COMPLETED" ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-100" : "bg-blue-100 text-blue-800 hover:bg-blue-100"
                )}>
                  {selectedCampaign?.status}
                </Badge>
              </div>
            </DialogHeader>

            {selectedCampaign ? (
              <div className="space-y-8">
                {/* Logic Correction:
                   We use a "Waterfall" or "Watermark" approach to ensure the funnel is always valid (count >= next_stage).
                   1. Replied: The absolute truth of engagement.
                   2. Read: Must be at least `Replied` (you can't reply without reading, even if receipts are off).
                   3. Delivered: Must be at least `Read` (you can't read without delivery).
                */}
                {(() => {
                  const stats = getCampaignStats(selectedCampaign);
                  return (
                    <>
                      {/* 1. Key Metrics Cards */}
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                          <p className="text-sm font-medium text-slate-500 mb-1">Total Audience</p>
                          <p className="text-3xl font-bold text-slate-800">{stats.total}</p>
                        </div>
                        <div className="bg-blue-50 p-4 rounded-xl border border-blue-100">
                          <p className="text-sm font-medium text-blue-600 mb-1">Sent Successfully</p>
                          <p className="text-3xl font-bold text-blue-700">{stats.sent}</p>
                          <div className="flex gap-2 mt-1">
                            {stats.failed > 0 && <span className="text-xs text-red-500 font-medium">{stats.failed} Failed</span>}
                            {stats.pending > 0 && <span className="text-xs text-amber-500 font-medium">{stats.pending} Pending</span>}
                          </div>
                        </div>
                        <div className="bg-purple-50 p-4 rounded-xl border border-purple-100">
                          <p className="text-sm font-medium text-purple-600 mb-1">Open Rate</p>
                          <p className="text-3xl font-bold text-purple-700">
                            {Math.round((stats.read / (stats.delivered || 1)) * 100)}%
                          </p>
                          <p className="text-xs text-purple-500 mt-1">
                            {stats.read} Read
                          </p>
                        </div>
                        <div className="bg-orange-50 p-4 rounded-xl border border-orange-100">
                          <p className="text-sm font-medium text-orange-600 mb-1">Response Rate</p>
                          <p className="text-3xl font-bold text-orange-700">
                            {Math.round((stats.replied / (stats.read || 1)) * 100)}%
                          </p>
                          <p className="text-xs text-orange-500 mt-1">
                            {stats.replied} Replied
                          </p>
                        </div>
                      </div>

                      {/* 2. Visual Funnel Analysis */}
                      <div className="bg-white rounded-xl border shadow-sm p-6">
                        <div className="flex items-center justify-between mb-6">
                          <h3 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
                            <TrendingUp className="h-5 w-5 text-emerald-500" />
                            Conversion Funnel
                          </h3>
                          <div className="flex gap-4 text-xs font-medium">
                            {stats.failed > 0 && <span className="text-red-600 flex items-center gap-1"><AlertCircle className="h-3 w-3" /> {stats.failed} Failed</span>}
                            {stats.pending > 0 && <span className="text-amber-600 flex items-center gap-1"><Clock className="h-3 w-3" /> {stats.pending} Pending</span>}
                          </div>
                        </div>

                        <div className="space-y-6">
                          {/* Sent Stage */}
                          <div className="relative">
                            <div className="flex justify-between text-sm mb-2">
                              <span className="font-medium text-blue-700">Sent</span>
                              <span className="font-bold text-slate-700">{stats.sent}</span>
                            </div>
                            <div className="h-4 bg-slate-100 rounded-full overflow-hidden">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: "100%" }}
                                transition={{ duration: 1 }}
                                className="h-full bg-blue-500 rounded-full"
                              />
                            </div>
                          </div>

                          {/* Delivered Stage (Cumulative) */}
                          <div className="relative">
                            <div className="flex justify-between text-sm mb-2">
                              <span className="font-medium text-emerald-700">Delivered</span>
                              <span className="font-bold text-slate-700">{stats.delivered}</span>
                            </div>
                            <div className="h-4 bg-slate-100 rounded-full overflow-hidden">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${(stats.delivered / (stats.sent || 1)) * 100}%` }}
                                transition={{ duration: 1, delay: 0.2 }}
                                className="h-full bg-emerald-500 rounded-full"
                              />
                            </div>
                            <div className="absolute right-0 -top-6 text-xs text-slate-400">
                              {Math.round((stats.delivered / (stats.sent || 1)) * 100)}% Delivery
                            </div>
                          </div>

                          {/* Read Stage (Cumulative) */}
                          <div className="relative">
                            <div className="flex justify-between text-sm mb-2">
                              <span className="font-medium text-purple-700">Read</span>
                              <span className="font-bold text-slate-700">{stats.read}</span>
                            </div>
                            <div className="h-4 bg-slate-100 rounded-full overflow-hidden">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${(stats.read / (stats.sent || 1)) * 100}%` }}
                                transition={{ duration: 1, delay: 0.4 }}
                                className="h-full bg-purple-500 rounded-full"
                              />
                            </div>
                            <div className="absolute right-0 -top-6 text-xs text-slate-400">
                              {Math.round((stats.read / (stats.sent || 1)) * 100)}% of Sent
                            </div>
                          </div>

                          {/* Replied Stage (Base) */}
                          <div className="relative">
                            <div className="flex justify-between text-sm mb-2">
                              <span className="font-medium text-orange-700">Replied</span>
                              <span className="font-bold text-slate-700">{stats.replied}</span>
                            </div>
                            <div className="h-4 bg-slate-100 rounded-full overflow-hidden">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${(stats.replied / (stats.sent || 1)) * 100}%` }}
                                transition={{ duration: 1, delay: 0.6 }}
                                className="h-full bg-orange-500 rounded-full"
                              />
                            </div>
                            <div className="absolute right-0 -top-6 text-xs text-slate-400">
                              {Math.round((stats.replied / (stats.sent || 1)) * 100)}% of Sent
                            </div>
                          </div>
                        </div>
                      </div>
                    </>
                  );
                })()}

                {/* 3. Campaign Configuration Details */}
                <div className="bg-slate-50 rounded-xl p-6 border border-slate-100">
                  <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-4">Configuration</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <span className="text-sm text-slate-500 block mb-1">Template Used</span>
                      <span className="font-medium text-slate-800 flex items-center gap-2">
                        <FileText className="h-4 w-4 text-slate-400" />
                        {selectedCampaign.template_name}
                      </span>
                    </div>
                    <div>
                      <span className="text-sm text-slate-500 block mb-1">Schedule</span>
                      <div className="space-y-1">
                        {selectedCampaign.started_at && (
                          <p className="text-sm">
                            <span className="text-emerald-600 font-medium">Started:</span>{" "}
                            {format(parseISO(selectedCampaign.started_at), "MMM d, h:mm a")}
                          </p>
                        )}
                        {selectedCampaign.completed_at && (
                          <p className="text-sm">
                            <span className="text-blue-600 font-medium">Completed:</span>{" "}
                            {format(parseISO(selectedCampaign.completed_at), "MMM d, h:mm a")}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-slate-500">
                <Search className="h-12 w-12 mb-4 text-slate-300" />
                <p>Select a campaign to view detailed analytics.</p>
              </div>
            )}

            <DialogFooter className="mt-6 border-t pt-4">
              <Button variant="outline" onClick={() => setViewDialogOpen(false)}>Close Analytics</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
