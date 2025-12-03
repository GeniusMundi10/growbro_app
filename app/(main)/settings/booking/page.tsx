"use client";

import { useEffect, useMemo, useState } from "react";
import { useUser } from "@/context/UserContext";
import { cn } from "@/lib/utils";
import Header from "@/components/header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Settings, Layers, ClipboardList, Clock, Save, Plus, Trash2, Workflow, Sparkles, Calendar, Box, Ticket, Globe, MessageCircle, Phone, Mail, Edit2, X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { TemplateSelector } from "@/components/agent-workflows/TemplateSelector";
import { WorkflowVisualizer } from "@/components/agent-workflows/WorkflowVisualizer";

interface BusinessHoursDay {
  open: string;
  close: string;
  enabled: boolean;
}

interface BusinessHours {
  [key: string]: BusinessHoursDay;
}

type WorkflowType = "appointment" | "on_demand" | "event" | "scheduled" | "request" | "custom";

type FormFieldType = "text" | "textarea" | "select" | "number" | "email" | "phone";

interface BookingService {
  key: string;
  name: string;
  booking_type?: WorkflowType;  // New field
  workflow_type?: WorkflowType;  // Legacy field for backward compatibility
  description?: string;
  active: boolean;
  channels: string[];
  duration_minutes?: number;
  order?: number;  // NEW: Display order for drag-drop
  advanced_params?: {  // NEW: Advanced configuration
    max_bookings_per_slot?: number;
    max_bookings_per_day?: number;
    buffer_minutes_before?: number;
    buffer_minutes_after?: number;
    cancellation_window_hours?: number;
    custom_confirmation_message?: string;
    price?: {
      amount: number;
      currency: string;
      display: string;
    };
  };
}

interface BookingFormField {
  id: string;
  label: string;
  type: FormFieldType;
  required: boolean;
  placeholder?: string;
  helper_text?: string;
  options?: string[];
  service_keys: string[];
  order?: number;  // NEW: Display order for drag-drop
  validation_rules?: {  // NEW: Validation rules
    min_length?: number;
    max_length?: number;
    pattern?: string;
    custom_error?: string;
  };
  conditional_logic?: {  // NEW: Conditional display logic
    show_if?: {
      field_id: string;
      operator: "equals" | "not_equals" | "contains";
      value: string;
    };
  };
}

interface BookingConfig {
  version: number;
  enabled: boolean;
  industry_type: string;
  services: BookingService[];
  forms: BookingFormField[];
  labels: {
    dashboard_title: string;
    scheduled_tab: string;
    request_tab: string;
  };
  slot_settings: {
    duration_minutes: number;
  };
  request_settings: Record<string, any>;
  confirmation_templates: {
    scheduled: string;
    request: string;
  };
}

const DAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
];

const WORKFLOW_OPTIONS: { value: WorkflowType; label: string; description: string; examples: string }[] = [
  {
    value: "appointment",
    label: "📅 Scheduled Appointments",
    description: "Customers book a specific date and time slot",
    examples: "Doctor visits, consultations, haircuts, meetings"
  },
  {
    value: "on_demand",
    label: "📦 On-Demand Requests",
    description: "Customers request service, you schedule it later",
    examples: "Delivery orders, repair requests, quote inquiries"
  },
  {
    value: "event",
    label: "🎟️ Group Events",
    description: "Multiple customers book the same time slot",
    examples: "Fitness classes, webinars, workshops, tours"
  },
];

const SERVICE_CHANNELS = ["web", "whatsapp", "phone", "email"];

const LABEL_OPTIONS: Array<{
  value: string;
  label: string;
  dashboard_title: string;
  scheduled_tab: string;
  request_tab: string;
}> = [
    { value: "healthcare", label: "Healthcare", dashboard_title: "Patient Bookings", scheduled_tab: "Appointments", request_tab: "Walk-ins & Consultations" },
    { value: "legal", label: "Legal Services", dashboard_title: "Client Bookings", scheduled_tab: "Scheduled Consultations", request_tab: "Inquiry Requests" },
    { value: "real_estate", label: "Real Estate", dashboard_title: "Property Bookings", scheduled_tab: "Scheduled Viewings", request_tab: "Property Inquiries" },
    { value: "fitness", label: "Fitness & Wellness", dashboard_title: "Class & Session Bookings", scheduled_tab: "Scheduled Classes", request_tab: "Personal Training Requests" },
    { value: "education", label: "Education & Training", dashboard_title: "Student Bookings", scheduled_tab: "Scheduled Sessions", request_tab: "Tutoring Requests" },
    { value: "home_services", label: "Home Services", dashboard_title: "Service Bookings", scheduled_tab: "Scheduled Appointments", request_tab: "Service Requests" },
    { value: "beauty_salon", label: "Beauty & Salon", dashboard_title: "Client Appointments", scheduled_tab: "Scheduled Appointments", request_tab: "Walk-in Requests" },
    { value: "restaurant", label: "Restaurant & Dining", dashboard_title: "Reservations", scheduled_tab: "Table Reservations", request_tab: "Waitlist & Inquiries" },
    { value: "automotive", label: "Automotive Services", dashboard_title: "Service Bookings", scheduled_tab: "Scheduled Services", request_tab: "Quote Requests" },
    { value: "professional", label: "Professional Services", dashboard_title: "Client Meetings", scheduled_tab: "Scheduled Meetings", request_tab: "Consultation Requests" },
    { value: "custom", label: "Custom / Other", dashboard_title: "Bookings", scheduled_tab: "Scheduled Bookings", request_tab: "Booking Requests" }
  ];

const FORM_FIELD_TYPES: FormFieldType[] = ["text", "textarea", "select", "number", "email", "phone"];

const slugify = (value: string) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

const generateServiceKey = (value: string) => {
  const base = slugify(value) || "service";
  return `${base}_${Math.random().toString(36).slice(2, 8)}`;
};

const generateFieldId = (value: string) => {
  const base = slugify(value) || "field";
  return `${base}_${Math.random().toString(36).slice(2, 8)}`;
};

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

const getButtonVariant = (selected: boolean) => (selected ? "default" : "outline");

const normalizeBookingConfig = (config?: Partial<BookingConfig>): BookingConfig => {
  const defaults = getDefaultBookingConfig();

  const services = Array.isArray(config?.services)
    ? config!.services.map((service) => {
      const key = service.key || generateServiceKey(service.name || "Service");
      const channels = Array.isArray(service.channels) && service.channels.length > 0 ? Array.from(new Set(service.channels)) : ["web"];
      const workflowType = (service.booking_type || service.workflow_type) as WorkflowType;
      // Map legacy values to new values
      let bookingType: WorkflowType = workflowType || "appointment";
      if (workflowType === "scheduled") bookingType = "appointment";
      if (workflowType === "request") bookingType = "on_demand";

      return {
        key,
        name: service.name || "Untitled Service",
        booking_type: bookingType,
        workflow_type: bookingType,  // Keep both for compatibility
        description: service.description || "",
        active: service.active ?? true,
        channels,
        duration_minutes: typeof service.duration_minutes === "number" ? service.duration_minutes : undefined,
        // NEW: Preserve template fields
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
        // NEW: Preserve template fields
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

const getServiceBadgeVariant = (selected: boolean) => (selected ? "default" : "outline");

export default function AgentWorkflowsPage() {
  const { user } = useUser();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [aiList, setAiList] = useState<any[]>([]);
  const [aiId, setAiId] = useState<string | null>(null);
  const [businessHours, setBusinessHours] = useState<BusinessHours>(() => getDefaultBusinessHours());
  const [bookingConfig, setBookingConfig] = useState<BookingConfig>(() => getDefaultBookingConfig());
  const [newService, setNewService] = useState({
    name: "",
    description: "",
    booking_type: "appointment" as WorkflowType,
    workflow_type: "appointment" as WorkflowType,  // Keep both for compatibility
    channels: ["web", "whatsapp"],
    duration_minutes: 30 as number | undefined,
    active: true,
  });
  const [formDraft, setFormDraft] = useState<BookingFormField>({
    id: "",
    label: "",
    type: "text",
    required: true,
    placeholder: "",
    helper_text: "",
    options: [],
    service_keys: [],
  });
  const [formOptionsInput, setFormOptionsInput] = useState("");
  const [templateSelectorOpen, setTemplateSelectorOpen] = useState(false);
  const [isCreateServiceOpen, setIsCreateServiceOpen] = useState(false);
  const [isCreateFieldOpen, setIsCreateFieldOpen] = useState(false);

  const rawLabels = bookingConfig?.labels;
  const labels = {
    dashboard_title: "Agent Workflows",
    scheduled_tab: "Scheduled",
    request_tab: "Requests",
    ...(rawLabels ? {
      scheduled_tab: rawLabels.scheduled_tab || "Scheduled",
      request_tab: rawLabels.request_tab || "Requests"
    } : {})
  };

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
        const selected = data[0];
        setAiList(data);
        setAiId(selected.id);
        setBusinessHours(selected.business_hours || getDefaultBusinessHours());
        setBookingConfig(normalizeBookingConfig(selected.booking_config));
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
    const selected = aiList.find((item) => item.id === id);
    if (selected) {
      setAiId(selected.id);
      setBusinessHours(selected.business_hours || getDefaultBusinessHours());
      setBookingConfig(normalizeBookingConfig(selected.booking_config));
    }
  };

  const updateBusinessHours = (day: string, field: keyof BusinessHoursDay, value: string | boolean) => {
    setHasUnsavedChanges(true);
    setBusinessHours((prev) => ({
      ...prev,
      [day]: {
        ...prev[day],
        [field]: value,
      },
    }));
  };

  // Removed toggleDayAvailability - days are now managed in Business Hours tab

  const updateService = (key: string, updates: Partial<BookingService>) => {
    setHasUnsavedChanges(true);
    setBookingConfig((prev) => ({
      ...prev,
      services: prev.services.map((service) => (service.key === key ? { ...service, ...updates } : service)),
    }));
  };

  const toggleServiceChannel = (key: string, channel: string) => {
    setBookingConfig((prev) => ({
      ...prev,
      services: prev.services.map((service) => {
        if (service.key !== key) return service;
        const exists = service.channels.includes(channel);
        const channels = exists
          ? service.channels.filter((value) => value !== channel)
          : [...service.channels, channel];
        return {
          ...service,
          channels: channels.length > 0 ? channels : ["web"],
        };
      }),
    }));
  };

  const toggleDraftServiceChannel = (channel: string) => {
    setNewService((prev) => {
      const exists = prev.channels.includes(channel);
      const channels = exists ? prev.channels.filter((value) => value !== channel) : [...prev.channels, channel];
      return {
        ...prev,
        channels: channels.length > 0 ? channels : ["web"],
      };
    });
  };

  const handleAddService = () => {
    const trimmed = newService.name.trim();
    if (!trimmed) {
      alert("Service name is required");
      return;
    }

    setBookingConfig((prev) => {
      const existing = new Set(prev.services.map((item) => item.key));
      let key = generateServiceKey(trimmed);
      while (existing.has(key)) {
        key = generateServiceKey(`${trimmed}_${Math.random().toString(36).slice(2, 4)}`);
      }

      const service: BookingService = {
        key,
        name: trimmed,
        booking_type: newService.booking_type,
        workflow_type: newService.booking_type,  // Keep both for compatibility
        description: newService.description.trim(),
        active: newService.active,
        channels: Array.from(new Set(newService.channels)),
        duration_minutes: typeof newService.duration_minutes === "number" ? newService.duration_minutes : undefined,
      };

      return {
        ...prev,
        services: [...prev.services, service],
      };
    });

    setNewService({
      name: "",
      description: "",
      booking_type: "appointment",
      workflow_type: "appointment",  // Keep both for compatibility
      channels: ["web", "whatsapp"],
      duration_minutes: 30,
      active: true,
    });
  };

  const handleRemoveService = (key: string) => {
    setBookingConfig((prev) => ({
      ...prev,
      services: prev.services.filter((service) => service.key !== key),
      forms: prev.forms.map((field) => ({
        ...field,
        service_keys: field.service_keys.filter((value) => value !== key),
      })),
    }));
  };

  const resetFormDraft = () => {
    setFormDraft({
      id: "",
      label: "",
      type: "text",
      required: true,
      placeholder: "",
      helper_text: "",
      options: [],
      service_keys: [],
    });
    setFormOptionsInput("");
  };

  const toggleDraftServiceKey = (key: string) => {
    setFormDraft((prev) => {
      const exists = prev.service_keys.includes(key);
      return {
        ...prev,
        service_keys: exists ? prev.service_keys.filter((value) => value !== key) : [...prev.service_keys, key],
      };
    });
  };

  const toggleFieldServiceKey = (id: string, key: string) => {
    setBookingConfig((prev) => ({
      ...prev,
      forms: prev.forms.map((field) => {
        if (field.id !== id) return field;
        const exists = field.service_keys.includes(key);
        return {
          ...field,
          service_keys: exists ? field.service_keys.filter((value) => value !== key) : [...field.service_keys, key],
        };
      }),
    }));
  };

  const updateField = (id: string, updates: Partial<BookingFormField>) => {
    setHasUnsavedChanges(true);
    setBookingConfig((prev) => ({
      ...prev,
      forms: prev.forms.map((field) => (field.id === id ? { ...field, ...updates } : field)),
    }));
  };

  const handleAddField = () => {
    const label = formDraft.label.trim();
    if (!label) {
      alert("Field label is required");
      return;
    }

    if (formDraft.type === "select") {
      const options = formOptionsInput
        .split(/\r?\n|,/)
        .map((value) => value.trim())
        .filter((value) => value.length > 0);
      if (options.length === 0) {
        alert("Select fields require at least one option");
        return;
      }
    }

    const validKeys = bookingConfig.services.map((service) => service.key);
    const field: BookingFormField = {
      id: generateFieldId(label),
      label,
      type: formDraft.type,
      required: formDraft.required,
      placeholder: formDraft.placeholder?.trim() || "",
      helper_text: formDraft.helper_text?.trim() || "",
      options:
        formDraft.type === "select"
          ? formOptionsInput
            .split(/\r?\n|,/)
            .map((value) => value.trim())
            .filter((value) => value.length > 0)
          : [],
      service_keys: formDraft.service_keys.filter((key) => validKeys.includes(key)),
    };

    setBookingConfig((prev) => ({
      ...prev,
      forms: [...prev.forms, field],
    }));

    resetFormDraft();
  };

  const handleRemoveField = (id: string) => {
    setBookingConfig((prev) => ({
      ...prev,
      forms: prev.forms.filter((field) => field.id !== id),
    }));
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

      setHasUnsavedChanges(false);
      alert("Settings saved successfully");
    } catch (err) {
      console.error("Error saving booking settings", err);
      alert("Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  const handleApplyTemplate = (config: any) => {
    setHasUnsavedChanges(true);
    setBookingConfig(config);
    // Also update business hours if template has them
    if (config.business_hours) {
      setBusinessHours(config.business_hours);
    }
  };

  const availableServiceOptions = useMemo(() => bookingConfig.services, [bookingConfig.services]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50">
        <Header
          title={labels.dashboard_title || "Agent Workflows"}
          description="Define agent automations, service flows, and intake forms."
          showTitleInHeader={false}
        />
        <div className="flex items-center justify-center h-96">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50">
      <Header
        title={labels.dashboard_title || "Agent Workflows"}
        description="Orchestrate agent workflows: services, forms, hours, and automation rules."
        showTitleInHeader={false}
      />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 lg:py-8">
        <div className="space-y-4 sm:space-y-6 pb-16 sm:pb-24">

          {/* AI Selector */}
          {aiList.length > 1 && (
            <Card className="mb-4 sm:mb-6">
              <CardContent className="pt-4 sm:pt-6">
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
                  <label className="text-sm font-medium sm:min-w-[110px]">Select AI:</label>
                  <Select value={aiId ?? undefined} onValueChange={handleAiChange}>
                    <SelectTrigger className="w-full sm:w-[260px]">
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

          <Tabs defaultValue="general" className="space-y-4 sm:space-y-6">
            <TabsList className="bg-white w-full justify-start overflow-x-auto">
              <TabsTrigger value="general" className="flex items-center gap-1.5 sm:gap-2 text-sm whitespace-nowrap">
                <Settings className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                General
              </TabsTrigger>
              <TabsTrigger value="services" className="flex items-center gap-1.5 sm:gap-2 text-sm whitespace-nowrap">
                <Layers className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                Services
              </TabsTrigger>
              <TabsTrigger value="forms" className="flex items-center gap-1.5 sm:gap-2 text-sm whitespace-nowrap">
                <ClipboardList className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                Forms
              </TabsTrigger>
              <TabsTrigger value="hours" className="flex items-center gap-1.5 sm:gap-2 text-sm whitespace-nowrap">
                <Clock className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                Hours
              </TabsTrigger>
            </TabsList>

            <TabsContent value="general" className="space-y-6">
              <WorkflowVisualizer />

              <Card>
                <CardHeader>
                  <CardTitle>Platform Configuration</CardTitle>
                  <CardDescription>Control global booking behaviour and labels</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="flex items-center justify-between p-4 bg-slate-50 rounded-lg border border-slate-100">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center">
                        <Globe className="h-5 w-5" />
                      </div>
                      <div>
                        <Label className="text-base font-semibold">Enable Booking System</Label>
                        <p className="text-sm text-gray-500">Allow customers to submit bookings across supported channels</p>
                      </div>
                    </div>
                    <Switch
                      checked={bookingConfig.enabled}
                      onCheckedChange={(checked) => setBookingConfig((prev) => ({ ...prev, enabled: checked }))}
                    />
                  </div>

                  {/* Template Selector Section */}
                  <div className="p-6 bg-gradient-to-br from-indigo-50 to-purple-50 rounded-xl border border-indigo-100">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <Sparkles className="h-5 w-5 text-indigo-600" />
                          <h3 className="text-lg font-semibold text-indigo-900">Quick Start with Templates</h3>
                        </div>
                        <p className="text-sm text-indigo-700/80 mb-4 max-w-xl">
                          Don't start from scratch. Choose from our industry-specific templates to instantly configure your services, forms, and settings.
                        </p>
                        <Button
                          onClick={() => setTemplateSelectorOpen(true)}
                          className="bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm"
                        >
                          <Sparkles className="h-4 w-4 mr-2" />
                          Browse Templates
                        </Button>
                      </div>
                      <div className="hidden sm:block text-6xl opacity-20 select-none">
                        🚀
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-6">
                    <div>
                      <Label className="mb-2 block">Industry Type</Label>
                      <Input
                        placeholder="e.g. healthcare"
                        value={bookingConfig.industry_type}
                        onChange={(event) => setBookingConfig((prev) => ({ ...prev, industry_type: event.target.value }))}
                        className="max-w-md"
                      />
                      <p className="text-xs text-gray-500 mt-1">Used to optimize AI responses for your specific field.</p>
                    </div>

                    <div className="space-y-4 pt-4 border-t border-gray-100">
                      <div className="flex items-center gap-2">
                        <Edit2 className="h-4 w-4 text-gray-500" />
                        <h3 className="text-lg font-semibold">Interface Labels</h3>
                      </div>
                      <p className="text-sm text-gray-600">Customize how the booking interface appears to your customers and agents.</p>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-3 p-4 bg-gray-50 rounded-lg border border-gray-200">
                          <Label htmlFor="label-preset" className="text-gray-700 font-medium">Load a Preset</Label>
                          <Select
                            value={LABEL_OPTIONS.find(opt => opt.dashboard_title === bookingConfig.labels.dashboard_title && opt.scheduled_tab === bookingConfig.labels.scheduled_tab && opt.request_tab === bookingConfig.labels.request_tab)?.value || "custom"}
                            onValueChange={(value) => {
                              if (value === "custom") {
                                // Keep current custom values
                              } else {
                                const preset = LABEL_OPTIONS.find(opt => opt.value === value);
                                if (preset) {
                                  setBookingConfig(prev => ({
                                    ...prev,
                                    labels: {
                                      dashboard_title: preset.dashboard_title,
                                      scheduled_tab: preset.scheduled_tab,
                                      request_tab: preset.request_tab
                                    }
                                  }));
                                }
                              }
                            }}
                          >
                            <SelectTrigger className="bg-white">
                              <SelectValue placeholder="Select a label preset" />
                            </SelectTrigger>
                            <SelectContent>
                              {LABEL_OPTIONS.map(option => (
                                <SelectItem key={option.value} value={option.value}>
                                  {option.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-4">
                          <div className="grid grid-cols-1 gap-4">
                            <div>
                              <Label htmlFor="dashboard-title" className="text-xs text-gray-500 uppercase tracking-wide">Dashboard Title</Label>
                              <Input
                                id="dashboard-title"
                                value={bookingConfig.labels.dashboard_title}
                                onChange={(e) => setBookingConfig(prev => ({
                                  ...prev,
                                  labels: { ...prev.labels, dashboard_title: e.target.value }
                                }))}
                                placeholder="e.g., Patient Bookings"
                                className="mt-1"
                              />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                              <div>
                                <Label htmlFor="scheduled-tab" className="text-xs text-gray-500 uppercase tracking-wide">Scheduled Tab</Label>
                                <Input
                                  id="scheduled-tab"
                                  value={bookingConfig.labels.scheduled_tab}
                                  onChange={(e) => setBookingConfig(prev => ({
                                    ...prev,
                                    labels: { ...prev.labels, scheduled_tab: e.target.value }
                                  }))}
                                  placeholder="e.g., Appointments"
                                  className="mt-1"
                                />
                              </div>
                              <div>
                                <Label htmlFor="request-tab" className="text-xs text-gray-500 uppercase tracking-wide">Request Tab</Label>
                                <Input
                                  id="request-tab"
                                  value={bookingConfig.labels.request_tab}
                                  onChange={(e) => setBookingConfig(prev => ({
                                    ...prev,
                                    labels: { ...prev.labels, request_tab: e.target.value }
                                  }))}
                                  placeholder="e.g., Consultations"
                                  className="mt-1"
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="services" className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">Service Configuration</h3>
                  <p className="text-sm text-gray-500">Define the services your AI agent can offer to customers.</p>
                </div>
                <Dialog open={isCreateServiceOpen} onOpenChange={setIsCreateServiceOpen}>
                  <DialogTrigger asChild>
                    <Button className="bg-blue-600 hover:bg-blue-700 shadow-sm">
                      <Plus className="h-4 w-4 mr-2" />
                      Create New Service
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-[600px]">
                    <DialogHeader>
                      <DialogTitle>Create New Service</DialogTitle>
                      <DialogDescription>
                        Configure a new service flow for your customers.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-6 py-4">
                      <div className="space-y-2">
                        <Label>Service Name</Label>
                        <Input
                          placeholder="e.g., General Consultation"
                          value={newService.name}
                          onChange={(e) => setNewService(prev => ({ ...prev, name: e.target.value }))}
                        />
                      </div>

                      <div className="space-y-2">
                        <Label>Description</Label>
                        <Textarea
                          placeholder="Briefly describe this service..."
                          value={newService.description}
                          onChange={(e) => setNewService(prev => ({ ...prev, description: e.target.value }))}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>Workflow Type</Label>
                          <Select
                            value={newService.booking_type}
                            onValueChange={(value: WorkflowType) => setNewService(prev => ({ ...prev, booking_type: value, workflow_type: value }))}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {WORKFLOW_OPTIONS.map(opt => (
                                <SelectItem key={opt.value} value={opt.value}>
                                  <span className="flex items-center gap-2">
                                    {opt.value === 'appointment' && <Calendar className="h-4 w-4" />}
                                    {opt.value === 'on_demand' && <Box className="h-4 w-4" />}
                                    {opt.value === 'event' && <Ticket className="h-4 w-4" />}
                                    {opt.label}
                                  </span>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label>Duration (min)</Label>
                          <Input
                            type="number"
                            step={5}
                            min={5}
                            value={newService.duration_minutes || ''}
                            onChange={(e) => setNewService(prev => ({ ...prev, duration_minutes: parseInt(e.target.value) || undefined }))}
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label>Allowed Channels</Label>
                        <div className="flex flex-wrap gap-2">
                          {SERVICE_CHANNELS.map(channel => (
                            <Button
                              key={channel}
                              type="button"
                              variant={newService.channels.includes(channel) ? "default" : "outline"}
                              size="sm"
                              onClick={() => toggleDraftServiceChannel(channel)}
                              className="capitalize"
                            >
                              {channel === 'web' && <Globe className="h-3 w-3 mr-1.5" />}
                              {channel === 'whatsapp' && <MessageCircle className="h-3 w-3 mr-1.5" />}
                              {channel === 'phone' && <Phone className="h-3 w-3 mr-1.5" />}
                              {channel === 'email' && <Mail className="h-3 w-3 mr-1.5" />}
                              {channel}
                            </Button>
                          ))}
                        </div>
                      </div>
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setIsCreateServiceOpen(false)}>Cancel</Button>
                      <Button onClick={() => { handleAddService(); setIsCreateServiceOpen(false); }}>Create Service</Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </div>

              {bookingConfig.services.length === 0 ? (
                <div className="text-center py-12 bg-white rounded-xl border-2 border-dashed border-gray-200">
                  <div className="h-12 w-12 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Layers className="h-6 w-6" />
                  </div>
                  <h3 className="text-lg font-medium text-gray-900">No services configured</h3>
                  <p className="text-gray-500 mt-1 max-w-sm mx-auto">
                    Create your first service to start accepting bookings and requests from your customers.
                  </p>
                  <Button
                    className="mt-6"
                    variant="outline"
                    onClick={() => setIsCreateServiceOpen(true)}
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Create Service
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4">
                  {bookingConfig.services.map((service) => (
                    <Card key={service.key} className="group hover:shadow-md transition-shadow border-gray-200">
                      <CardHeader className="pb-3">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex items-center gap-3">
                            <div className={cn(
                              "h-10 w-10 rounded-lg flex items-center justify-center",
                              service.booking_type === 'appointment' ? "bg-purple-100 text-purple-600" :
                                service.booking_type === 'on_demand' ? "bg-orange-100 text-orange-600" :
                                  "bg-blue-100 text-blue-600"
                            )}>
                              {service.booking_type === 'appointment' && <Calendar className="h-5 w-5" />}
                              {service.booking_type === 'on_demand' && <Box className="h-5 w-5" />}
                              {(!service.booking_type || service.booking_type === 'event') && <Ticket className="h-5 w-5" />}
                            </div>
                            <div>
                              <CardTitle className="text-base font-semibold flex items-center gap-2">
                                {service.name}
                                {!service.active && (
                                  <Badge variant="secondary" className="text-xs font-normal">Inactive</Badge>
                                )}
                              </CardTitle>
                              <CardDescription className="line-clamp-1">
                                {WORKFLOW_OPTIONS.find(o => o.value === (service.booking_type || service.workflow_type))?.label}
                              </CardDescription>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Switch
                              checked={service.active}
                              onCheckedChange={(checked) => updateService(service.key, { active: checked })}
                            />
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-gray-400 hover:text-red-600"
                              onClick={() => handleRemoveService(service.key)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          <div className="space-y-4">
                            <div className="space-y-2">
                              <Label className="text-xs font-medium text-gray-500 uppercase tracking-wider">Basic Info</Label>
                              <Input
                                value={service.name}
                                onChange={(e) => updateService(service.key, { name: e.target.value })}
                                className="font-medium"
                              />
                              <Textarea
                                value={service.description}
                                onChange={(e) => updateService(service.key, { description: e.target.value })}
                                placeholder="Service description..."
                                rows={2}
                                className="resize-none"
                              />
                            </div>
                          </div>
                          <div className="space-y-4">
                            <div className="space-y-2">
                              <Label className="text-xs font-medium text-gray-500 uppercase tracking-wider">Configuration</Label>
                              <div className="grid grid-cols-2 gap-3">
                                <div>
                                  <Label className="text-xs text-gray-400 mb-1.5 block">Type</Label>
                                  <Select
                                    value={service.booking_type || service.workflow_type}
                                    onValueChange={(value: WorkflowType) => updateService(service.key, { booking_type: value, workflow_type: value })}
                                  >
                                    <SelectTrigger className="h-9">
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {WORKFLOW_OPTIONS.map(opt => (
                                        <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                </div>
                                <div>
                                  <Label className="text-xs text-gray-400 mb-1.5 block">Duration (min)</Label>
                                  <Input
                                    type="number"
                                    className="h-9"
                                    value={service.duration_minutes || ''}
                                    onChange={(e) => updateService(service.key, { duration_minutes: parseInt(e.target.value) || undefined })}
                                  />
                                </div>
                              </div>
                            </div>
                            <div className="space-y-2">
                              <Label className="text-xs font-medium text-gray-500 uppercase tracking-wider">Channels</Label>
                              <div className="flex flex-wrap gap-2">
                                {SERVICE_CHANNELS.map(channel => (
                                  <Button
                                    key={channel}
                                    type="button"
                                    variant={service.channels.includes(channel) ? "secondary" : "ghost"}
                                    size="sm"
                                    onClick={() => toggleServiceChannel(service.key, channel)}
                                    className={cn(
                                      "h-7 text-xs capitalize",
                                      service.channels.includes(channel) ? "bg-blue-50 text-blue-700 hover:bg-blue-100" : "text-gray-500 border border-gray-200"
                                    )}
                                  >
                                    {channel}
                                  </Button>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="forms" className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">Intake Form Configuration</h3>
                  <p className="text-sm text-gray-500">Design the questions your agent asks when booking a service.</p>
                </div>
                <Dialog open={isCreateFieldOpen} onOpenChange={setIsCreateFieldOpen}>
                  <DialogTrigger asChild>
                    <Button className="bg-blue-600 hover:bg-blue-700 shadow-sm">
                      <Plus className="h-4 w-4 mr-2" />
                      Add Form Field
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-[600px]">
                    <DialogHeader>
                      <DialogTitle>Add Form Field</DialogTitle>
                      <DialogDescription>
                        Create a new question for your intake form.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-6 py-4">
                      <div className="space-y-2">
                        <Label>Field Label (Question)</Label>
                        <Input
                          placeholder="e.g., What is your budget?"
                          value={formDraft.label}
                          onChange={(e) => setFormDraft(prev => ({ ...prev, label: e.target.value }))}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>Response Type</Label>
                          <Select
                            value={formDraft.type}
                            onValueChange={(value: FormFieldType) => {
                              setFormDraft(prev => ({
                                ...prev,
                                type: value,
                                options: value === "select" ? prev.options : [],
                              }));
                              if (value !== "select") setFormOptionsInput("");
                            }}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {FORM_FIELD_TYPES.map(type => (
                                <SelectItem key={type} value={type} className="capitalize">
                                  {type}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="flex items-center justify-between border rounded-md px-3">
                          <Label className="cursor-pointer flex-1">Required Field</Label>
                          <Switch
                            checked={formDraft.required}
                            onCheckedChange={(checked) => setFormDraft(prev => ({ ...prev, required: checked }))}
                          />
                        </div>
                      </div>

                      {formDraft.type === "select" && (
                        <div className="space-y-2">
                          <Label>Options (one per line)</Label>
                          <Textarea
                            rows={4}
                            placeholder={"Option A\nOption B\nOption C"}
                            value={formOptionsInput}
                            onChange={(e) => setFormOptionsInput(e.target.value)}
                          />
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>Placeholder Text</Label>
                          <Input
                            placeholder="e.g., Enter amount..."
                            value={formDraft.placeholder || ''}
                            onChange={(e) => setFormDraft(prev => ({ ...prev, placeholder: e.target.value }))}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>Helper Text</Label>
                          <Input
                            placeholder="Small hint text..."
                            value={formDraft.helper_text || ''}
                            onChange={(e) => setFormDraft(prev => ({ ...prev, helper_text: e.target.value }))}
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label>Attach to Services</Label>
                        <div className="flex flex-wrap gap-2 p-3 bg-gray-50 rounded-lg border border-gray-100">
                          {availableServiceOptions.length === 0 ? (
                            <p className="text-sm text-gray-500 italic">No services available. Create a service first.</p>
                          ) : (
                            availableServiceOptions.map(service => (
                              <Button
                                key={service.key}
                                type="button"
                                variant={formDraft.service_keys.includes(service.key) ? "default" : "outline"}
                                size="sm"
                                onClick={() => toggleDraftServiceKey(service.key)}
                                className="text-xs"
                              >
                                {service.name}
                              </Button>
                            ))
                          )}
                        </div>
                        <p className="text-xs text-gray-500">Select which services will trigger this question.</p>
                      </div>
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setIsCreateFieldOpen(false)}>Cancel</Button>
                      <Button onClick={() => { handleAddField(); setIsCreateFieldOpen(false); }}>Add Field</Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </div>

              {bookingConfig.forms.length === 0 ? (
                <div className="text-center py-12 bg-white rounded-xl border-2 border-dashed border-gray-200">
                  <div className="h-12 w-12 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-4">
                    <ClipboardList className="h-6 w-6" />
                  </div>
                  <h3 className="text-lg font-medium text-gray-900">No form fields configured</h3>
                  <p className="text-gray-500 mt-1 max-w-sm mx-auto">
                    Add questions to collect information from your customers when they book.
                  </p>
                  <Button
                    className="mt-6"
                    variant="outline"
                    onClick={() => setIsCreateFieldOpen(true)}
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Add Form Field
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4">
                  {bookingConfig.forms.map((field) => (
                    <Card key={field.id} className="group hover:shadow-md transition-shadow border-gray-200">
                      <CardHeader className="pb-3">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex items-center gap-3">
                            <div className="h-10 w-10 bg-indigo-50 text-indigo-600 rounded-lg flex items-center justify-center">
                              <ClipboardList className="h-5 w-5" />
                            </div>
                            <div>
                              <CardTitle className="text-base font-semibold flex items-center gap-2">
                                {field.label}
                                {field.required && (
                                  <Badge variant="secondary" className="text-xs font-normal bg-red-50 text-red-700 hover:bg-red-100 border-red-100">Required</Badge>
                                )}
                              </CardTitle>
                              <CardDescription className="capitalize">
                                {field.type} Input
                              </CardDescription>
                            </div>
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-gray-400 hover:text-red-600"
                            onClick={() => handleRemoveField(field.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          <div className="space-y-4">
                            <div className="space-y-2">
                              <Label className="text-xs font-medium text-gray-500 uppercase tracking-wider">Field Settings</Label>
                              <Input
                                value={field.label}
                                onChange={(e) => updateField(field.id, { label: e.target.value })}
                                className="font-medium"
                              />
                              <Input
                                value={field.helper_text || ''}
                                onChange={(e) => updateField(field.id, { helper_text: e.target.value })}
                                placeholder="Helper text..."
                                className="text-sm text-gray-500"
                              />
                            </div>
                          </div>
                          <div className="space-y-4">
                            <div className="space-y-2">
                              <Label className="text-xs font-medium text-gray-500 uppercase tracking-wider">Configuration</Label>
                              <div className="grid grid-cols-2 gap-3">
                                <div>
                                  <Label className="text-xs text-gray-400 mb-1.5 block">Type</Label>
                                  <Select
                                    value={field.type}
                                    onValueChange={(value: FormFieldType) => {
                                      if (value !== "select") {
                                        updateField(field.id, { type: value, options: [] });
                                      } else {
                                        updateField(field.id, { type: value });
                                      }
                                    }}
                                  >
                                    <SelectTrigger className="h-9">
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {FORM_FIELD_TYPES.map(type => (
                                        <SelectItem key={type} value={type} className="capitalize">{type}</SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                </div>
                                <div className="flex items-center justify-between border rounded-md px-3 h-9">
                                  <Label className="text-xs text-gray-600">Required</Label>
                                  <Switch
                                    checked={field.required}
                                    onCheckedChange={(checked) => updateField(field.id, { required: checked })}
                                    className="scale-75"
                                  />
                                </div>
                              </div>
                            </div>
                            <div className="space-y-2">
                              <Label className="text-xs font-medium text-gray-500 uppercase tracking-wider">Attached Services</Label>
                              <div className="flex flex-wrap gap-2">
                                {availableServiceOptions.map(service => (
                                  <Button
                                    key={service.key}
                                    type="button"
                                    variant={field.service_keys.includes(service.key) ? "secondary" : "ghost"}
                                    size="sm"
                                    onClick={() => toggleFieldServiceKey(field.id, service.key)}
                                    className={cn(
                                      "h-7 text-xs",
                                      field.service_keys.includes(service.key) ? "bg-indigo-50 text-indigo-700 hover:bg-indigo-100" : "text-gray-500 border border-gray-200"
                                    )}
                                  >
                                    {service.name}
                                  </Button>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="hours">
              <Card>
                <CardHeader>
                  <CardTitle>Business Hours & Availability</CardTitle>
                  <CardDescription>Configure when your agents can schedule appointments.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-8">
                  {/* Slot Duration Setting */}
                  <div className="bg-blue-50/50 p-6 rounded-xl border border-blue-100 flex flex-col md:flex-row items-center justify-between gap-6">
                    <div className="flex items-center gap-4">
                      <div className="h-12 w-12 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center">
                        <Clock className="h-6 w-6" />
                      </div>
                      <div>
                        <Label className="text-base font-semibold text-gray-900">Appointment Duration</Label>
                        <p className="text-sm text-gray-500">Base duration for generated time slots</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Input
                        type="number"
                        min={5}
                        step={5}
                        value={bookingConfig.slot_settings.duration_minutes}
                        onChange={(event) =>
                          setBookingConfig((prev) => ({
                            ...prev,
                            slot_settings: {
                              ...prev.slot_settings,
                              duration_minutes: Math.max(5, Number(event.target.value) || 5),
                            },
                          }))
                        }
                        className="w-24 text-center font-semibold text-lg h-12"
                      />
                      <span className="text-gray-600 font-medium">minutes</span>
                    </div>
                  </div>

                  {/* Business Hours Grid */}
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <Label className="text-lg font-semibold">Weekly Schedule</Label>
                      <Badge variant="outline" className="text-gray-500 font-normal">
                        {Object.values(businessHours).filter(d => d.enabled).length} days active
                      </Badge>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {DAYS.map((day) => (
                        <div
                          key={day}
                          className={cn(
                            "p-4 rounded-xl border transition-all duration-200",
                            businessHours[day]?.enabled
                              ? "bg-white border-gray-200 shadow-sm hover:border-blue-300 hover:shadow-md"
                              : "bg-gray-50 border-gray-100 opacity-70"
                          )}
                        >
                          <div className="flex items-center justify-between mb-4">
                            <Label className="capitalize font-semibold text-base">{day}</Label>
                            <Switch
                              checked={businessHours[day]?.enabled ?? false}
                              onCheckedChange={(checked) => updateBusinessHours(day, "enabled", checked)}
                            />
                          </div>

                          {(businessHours[day]?.enabled ?? false) ? (
                            <div className="space-y-3">
                              <div className="grid grid-cols-2 gap-3">
                                <div className="space-y-1.5">
                                  <Label className="text-xs text-gray-500 uppercase tracking-wider">Start</Label>
                                  <div className="relative">
                                    <Input
                                      type="time"
                                      value={businessHours[day]?.open || "09:00"}
                                      onChange={(event) => updateBusinessHours(day, "open", event.target.value)}
                                      className="pl-8"
                                    />
                                    <Clock className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-400" />
                                  </div>
                                </div>
                                <div className="space-y-1.5">
                                  <Label className="text-xs text-gray-500 uppercase tracking-wider">End</Label>
                                  <div className="relative">
                                    <Input
                                      type="time"
                                      value={businessHours[day]?.close || "18:00"}
                                      onChange={(event) => updateBusinessHours(day, "close", event.target.value)}
                                      className="pl-8"
                                    />
                                    <Clock className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-400" />
                                  </div>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="h-[66px] flex items-center justify-center bg-gray-100/50 rounded-lg border border-dashed border-gray-200">
                              <span className="text-sm text-gray-400 font-medium">Closed</span>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          {/* Sticky Save Button Footer */}
          <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 shadow-lg z-10">
            <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-3 sm:py-4 flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-0">
              <div className="flex items-center gap-2 sm:gap-3">
                <p className="text-xs sm:text-sm text-gray-600">
                  Saving to <strong>{aiList.find(a => a.id === aiId)?.ai_name || "Selected AI"}</strong>
                </p>
                {hasUnsavedChanges && (
                  <Badge variant="outline" className="bg-orange-50 text-orange-700 border-orange-200 text-xs">
                    Unsaved changes
                  </Badge>
                )}
              </div>
              <Button
                onClick={saveSettings}
                disabled={saving}
                size="lg"
                className="bg-blue-600 hover:bg-blue-700 shadow-lg w-full sm:w-auto"
              >
                {saving ? (
                  <span className="flex items-center gap-2">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-b-transparent"></span>
                    Saving...
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <Save className="h-4 w-4" />
                    <span className="hidden sm:inline">Save All Settings</span>
                    <span className="sm:hidden">Save</span>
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
