"use client";

import { useEffect, useMemo, useState } from "react";
import { useUser } from "@/context/UserContext";
import Header from "@/components/header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Settings, Layers, ClipboardList, Clock, Save, Bot } from "lucide-react";
import { TemplateSelector } from "@/components/agent-workflows/TemplateSelector";
import {
  BookingConfig,
  BookingService,
  BookingFormField,
  BusinessHours,
  WorkflowType,
  FormFieldType,
  DAYS
} from "./types";
import { GeneralTab } from "./tabs/general-tab";
import { ServicesTab } from "./tabs/services-tab";
import { FormsTab } from "./tabs/forms-tab";
import { HoursTab } from "./tabs/hours-tab";
import { toast } from "sonner"; // Assuming sonner is used as seen in other files, otherwise I'd use alert or custom toast. Original file used alert(). I'll stick to alert() for safety or check imports. Original file import { Toaster } from "@/components/ui/sonner"; in layout. so toast is available. Original page.tsx used `alert()`. I will upgrade to `toast` if available or `alert`. I see `toast` in sidebar.tsx. I'll use `toast` from "sonner".

// --- Helper Functions (moved from original page or types) ---

const getDefaultBusinessHours = (): BusinessHours => {
  const hours: BusinessHours = {};
  DAYS.forEach((day) => {
    hours[day] = {
      open: "09:00",
      close: "18:00",
      enabled: day !== "sunday",
    };
  });
  return hours;
};

const getDefaultBookingConfig = (): BookingConfig => ({
  version: 1,
  enabled: false,
  industry_type: "custom",
  services: [],
  forms: [],
  labels: {
    dashboard_title: "Agent Workflows",
    scheduled_tab: "Scheduled",
    request_tab: "Requests",
  },
  slot_settings: {
    duration_minutes: 30,
  },
  request_settings: {},
  confirmation_templates: {
    scheduled: "",
    request: "",
  },
});

const generateServiceKey = (value: string) => {
  const slugify = (text: string) => text.toLowerCase().trim().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  const base = slugify(value) || "service";
  return `${base}_${Math.random().toString(36).slice(2, 8)}`;
};

const generateFieldId = (value: string) => {
  const slugify = (text: string) => text.toLowerCase().trim().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  const base = slugify(value) || "field";
  return `${base}_${Math.random().toString(36).slice(2, 8)}`;
};


const normalizeBookingConfig = (config?: Partial<BookingConfig>): BookingConfig => {
  const defaults = getDefaultBookingConfig();

  const services = Array.isArray(config?.services)
    ? config!.services.map((service) => {
      const key = service.key || generateServiceKey(service.name || "Service");
      const channels = Array.isArray(service.channels) && service.channels.length > 0 ? Array.from(new Set(service.channels)) : ["web"];
      const workflowType = (service.booking_type || service.workflow_type) as WorkflowType;
      let bookingType: WorkflowType = workflowType || "appointment";
      if (workflowType === "scheduled") bookingType = "appointment";
      if (workflowType === "request") bookingType = "on_demand";

      return {
        key,
        name: service.name || "Untitled Service",
        booking_type: bookingType,
        workflow_type: bookingType,
        description: service.description || "",
        active: service.active ?? true,
        channels,
        duration_minutes: typeof service.duration_minutes === "number" ? service.duration_minutes : undefined,
        order: service.order,
        advanced_params: service.advanced_params,
      } satisfies BookingService;
    })
    : [];

  const validKeys = new Set(services.map((service) => service.key));

  const forms = Array.isArray(config?.forms)
    ? config!.forms.map((field) => {
      const type = (field.type as FormFieldType) || "text";
      const options = type === "select" && Array.isArray(field.options) ? field.options : [];
      return {
        id: field.id || generateFieldId(field.label || "Field"),
        label: field.label || "Untitled Field",
        type,
        required: field.required ?? true,
        placeholder: field.placeholder || "",
        helper_text: field.helper_text || "",
        options,
        service_keys: Array.isArray(field.service_keys)
          ? field.service_keys.filter((key) => validKeys.has(key))
          : [],
        order: field.order,
        validation_rules: field.validation_rules,
        conditional_logic: field.conditional_logic,
      } satisfies BookingFormField;
    })
    : [];

  return {
    ...defaults,
    ...config,
    services,
    forms,
    labels: {
      ...defaults.labels,
      ...(config?.labels || {}),
    },
    slot_settings: {
      duration_minutes: config?.slot_settings?.duration_minutes || defaults.slot_settings.duration_minutes,
    },
    request_settings: config?.request_settings ?? {},
    confirmation_templates: {
      ...defaults.confirmation_templates,
      ...(config?.confirmation_templates || {}),
    },
  };
};

export default function AgentWorkflowsPage() {
  const { user } = useUser();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [aiList, setAiList] = useState<any[]>([]);
  const [aiId, setAiId] = useState<string | null>(null);

  const [businessHours, setBusinessHours] = useState<BusinessHours>(() => getDefaultBusinessHours());
  const [bookingConfig, setBookingConfig] = useState<BookingConfig>(() => getDefaultBookingConfig());

  // Initial state for change detection
  const [initialBusinessHours, setInitialBusinessHours] = useState<string>("");
  const [initialBookingConfig, setInitialBookingConfig] = useState<string>("");

  const [templateSelectorOpen, setTemplateSelectorOpen] = useState(false);

  // Check for changes
  const hasUnsavedChanges = useMemo(() => {
    if (!initialBusinessHours || !initialBookingConfig) return false;
    const currentHours = JSON.stringify(businessHours);
    const currentConfig = JSON.stringify(bookingConfig);
    return currentHours !== initialBusinessHours || currentConfig !== initialBookingConfig;
  }, [businessHours, bookingConfig, initialBusinessHours, initialBookingConfig]);

  useEffect(() => {
    if (user?.id) {
      fetchSettings();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const fetchSettings = async () => {
    try {
      const { supabase } = await import("@/lib/supabase");
      const { data, error } = await supabase
        .from("business_info")
        .select("id, ai_name, business_hours, booking_config")
        .eq("user_id", user?.id);

      if (error) throw error;

      if (data && data.length > 0) {
        const selected = data[0]; // Logic for multi-AI selector handles switching later
        setAiList(data);
        setAiId(selected.id);

        const hours = selected.business_hours || getDefaultBusinessHours();
        const config = normalizeBookingConfig(selected.booking_config);

        setBusinessHours(hours);
        setBookingConfig(config);

        setInitialBusinessHours(JSON.stringify(hours));
        setInitialBookingConfig(JSON.stringify(config));
      } else {
        setAiList([]);
        setAiId(null);
        setBusinessHours(getDefaultBusinessHours());
        setBookingConfig(getDefaultBookingConfig());
      }
    } catch (err) {
      console.error("Error fetching booking settings", err);
    } finally {
      setLoading(false);
    }
  };

  const handleAiChange = (id: string) => {
    // If unsaved changes, maybe warn? For now we just switch.
    const selected = aiList.find((item) => item.id === id);
    if (selected) {
      setAiId(selected.id);

      const hours = selected.business_hours || getDefaultBusinessHours();
      const config = normalizeBookingConfig(selected.booking_config);

      setBusinessHours(hours);
      setBookingConfig(config);

      setInitialBusinessHours(JSON.stringify(hours));
      setInitialBookingConfig(JSON.stringify(config));
    }
  };

  const saveSettings = async () => {
    if (!aiId) return;

    setSaving(true);
    try {
      const normalized = normalizeBookingConfig(bookingConfig);
      const { supabase } = await import("@/lib/supabase");
      const { error } = await supabase
        .from("business_info")
        .update({
          business_hours: businessHours,
          booking_config: normalized,
        })
        .eq("id", aiId);

      if (error) throw error;

      setInitialBusinessHours(JSON.stringify(businessHours));
      setInitialBookingConfig(JSON.stringify(normalized));

      toast.success("Settings saved successfully");
    } catch (err) {
      console.error("Error saving booking settings", err);
      toast.error("Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  const handleApplyTemplate = (config: any) => {
    setBookingConfig(config);
    if (config.business_hours) {
      setBusinessHours(config.business_hours);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-emerald-50/30">
        <Header
          title={bookingConfig.labels.dashboard_title || "Agent Workflows"}
          description="Define agent automations, service flows, and intake forms."
          showTitleInHeader={false}
        />
        <div className="flex items-center justify-center h-[60vh]">
          <div className="relative">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-emerald-50/30">
      <Header
        title={bookingConfig.labels.dashboard_title || "Agent Workflows"}
        description="Orchestrate agent workflows: services, forms, hours, and automation rules."
        showTitleInHeader={false}
      />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <div className="space-y-6 pb-24 max-w-6xl mx-auto">

          {/* AI Selector */}
          {aiList.length > 1 && (
            <Card className="bg-white/80 backdrop-blur-sm border-emerald-100 shadow-sm">
              <CardContent className="pt-6">
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                  <div className="flex items-center gap-2 text-emerald-900 font-medium sm:min-w-[120px]">
                    <Bot className="h-4 w-4" />
                    <label>Select Agent:</label>
                  </div>
                  <Select value={aiId ?? undefined} onValueChange={handleAiChange}>
                    <SelectTrigger className="w-full sm:w-[300px] bg-white border-emerald-200 focus:ring-emerald-100">
                      <SelectValue placeholder="Choose an AI" />
                    </SelectTrigger>
                    <SelectContent>
                      {aiList.map((ai) => (
                        <SelectItem key={ai.id} value={ai.id}>
                          {ai.ai_name || "Untitled AI"}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>
          )}

          <Tabs defaultValue="general" className="space-y-6">
            <TabsList className="bg-white p-1 shadow-sm border border-gray-100 rounded-xl h-auto flex-wrap justify-start">
              <TabsTrigger value="general" className="flex items-center gap-2 px-4 py-2.5 rounded-lg data-[state=active]:bg-emerald-50 data-[state=active]:text-emerald-700 transition-all">
                <Settings className="h-4 w-4" />
                General
              </TabsTrigger>
              <TabsTrigger value="services" className="flex items-center gap-2 px-4 py-2.5 rounded-lg data-[state=active]:bg-emerald-50 data-[state=active]:text-emerald-700 transition-all">
                <Layers className="h-4 w-4" />
                Services
              </TabsTrigger>
              <TabsTrigger value="forms" className="flex items-center gap-2 px-4 py-2.5 rounded-lg data-[state=active]:bg-emerald-50 data-[state=active]:text-emerald-700 transition-all">
                <ClipboardList className="h-4 w-4" />
                Forms
              </TabsTrigger>
              <TabsTrigger value="hours" className="flex items-center gap-2 px-4 py-2.5 rounded-lg data-[state=active]:bg-emerald-50 data-[state=active]:text-emerald-700 transition-all">
                <Clock className="h-4 w-4" />
                Hours
              </TabsTrigger>
            </TabsList>

            <TabsContent value="general">
              <GeneralTab
                bookingConfig={bookingConfig}
                setBookingConfig={setBookingConfig}
                setTemplateSelectorOpen={setTemplateSelectorOpen}
              />
            </TabsContent>

            <TabsContent value="services">
              <ServicesTab
                bookingConfig={bookingConfig}
                setBookingConfig={setBookingConfig}
              />
            </TabsContent>

            <TabsContent value="forms">
              <FormsTab
                bookingConfig={bookingConfig}
                setBookingConfig={setBookingConfig}
              />
            </TabsContent>

            <TabsContent value="hours">
              <HoursTab
                bookingConfig={bookingConfig}
                setBookingConfig={setBookingConfig}
                businessHours={businessHours}
                setBusinessHours={setBusinessHours}
              />
            </TabsContent>
          </Tabs>

          {/* Sticky Save Button Footer */}
          <div className="fixed bottom-0 left-0 right-0 bg-white/90 backdrop-blur-md border-t border-emerald-100 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)] z-20">
            <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 max-w-6xl">
              <div className="flex items-center gap-3">
                <p className="text-sm text-gray-500">
                  Configuration for <strong className="text-gray-900">{aiList.find(a => a.id === aiId)?.ai_name || "Selected AI"}</strong>
                </p>
                {hasUnsavedChanges && (
                  <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 animate-in fade-in zoom-in">
                    Unsaved changes
                  </Badge>
                )}
              </div>
              <Button
                onClick={saveSettings}
                disabled={saving || !hasUnsavedChanges}
                size="lg"
                className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg w-full sm:w-auto transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {saving ? (
                  <span className="flex items-center gap-2">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-b-transparent"></span>
                    Saving...
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <Save className="h-4 w-4" />
                    Save Changes
                  </span>
                )}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Template Selector Dialog */}
      <TemplateSelector
        open={templateSelectorOpen}
        onOpenChange={setTemplateSelectorOpen}
        onSelectTemplate={handleApplyTemplate}
      />
    </div>
  );
}
