"use client"

import { useState, useEffect, useRef } from "react"
import { useSearchParams } from "next/navigation"
import { Switch } from "@/components/ui/switch"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { AlertTriangle, SlidersHorizontal, User, Mail, Phone, Info, ArrowRight, MessageSquare, Database } from "lucide-react"
import HelpButton from "@/components/help-button"
import ActionButtons from "@/components/action-buttons"
import { useUser } from "@/context/UserContext"
import { getLeadCapture, createLeadCapture, updateLeadCapture } from "@/lib/supabase"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { motion, AnimatePresence } from "framer-motion"

export default function LeadCaptureForm() {
  const searchParams = useSearchParams();
  const aiId = searchParams.get('aiId');
  const { user } = useUser();
  const [captureSettings, setCaptureSettings] = useState({
    name: false,
    email: false,
    phone: false,
  });
  const [leadCaptureId, setLeadCaptureId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!aiId) {
      setLoading(false);
      setError("No AI selected. Please select an AI from the sidebar.");
      return;
    }
    if (user && aiId) {
      loadLeadCaptureSettings();
    }
    // eslint-disable-next-line
  }, [user, aiId]);

  const loadLeadCaptureSettings = async () => {
    if (!aiId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await getLeadCapture(aiId);
      if (data) {
        setLeadCaptureId(data.id);
        setCaptureSettings(data.form_config || {
          name: false,
          email: false,
          phone: false,
        });
      } else {
        setLeadCaptureId(null);
        setCaptureSettings({
          name: false,
          email: false,
          phone: false,
        });
      }
    } catch (err) {
      setError("Failed to load lead capture settings. Please try again or contact support.");
    } finally {
      setLoading(false);
    }
  };

  const handleCheckboxChange = (field: string, checked: boolean) => {
    setCaptureSettings((prev) => ({
      ...prev,
      [field]: checked,
    }));
  };

  const saveSettings = async () => {
    if (!aiId) {
      toast.error("AI not identified");
      return;
    }
    setSaving(true);
    try {
      let success = false;
      if (leadCaptureId) {
        // Update existing record
        success = await updateLeadCapture({
          id: leadCaptureId,
          form_config: captureSettings
        });
      } else {
        // Create new record
        if (!user?.id) {
          toast.error("User not identified. Please log in again.");
          setSaving(false);
          return;
        }
        const result = await createLeadCapture(aiId, {
          user_id: user.id,
          form_config: captureSettings
        });
        success = !!result;
        if (result) {
          setLeadCaptureId(result.id);
        }
      }
      if (success) {
        toast.success("Lead capture settings saved successfully");
      } else {
        toast.error("Failed to save lead capture settings");
      }
    } catch (error) {
      toast.error("An error occurred while saving");
    } finally {
      setSaving(false);
    }
  };

  // Debounced autosave: runs 800ms after last change
  const initialRenderRef = useRef(true);
  useEffect(() => {
    if (loading) return;
    if (initialRenderRef.current) {
      initialRenderRef.current = false;
      return;
    }
    const timer = setTimeout(() => {
      saveSettings();
    }, 800);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [captureSettings]);

  if (loading) {
    return (
      <div className="rounded-2xl border border-white/50 bg-white/40 backdrop-blur-xl p-12 text-center shadow-xl shadow-emerald-900/5">
        <div className="flex flex-col items-center justify-center space-y-4">
          <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-emerald-600"></div>
          <p className="text-slate-600 font-medium">Loading settings...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 rounded-xl p-6 text-center border border-red-200">
        <p className="text-red-600 font-semibold">{error}</p>
      </div>
    );
  }

  const SettingCard = ({
    id,
    label,
    description,
    icon: Icon,
    checked,
    onChange
  }: {
    id: string,
    label: string,
    description: string,
    icon: any,
    checked: boolean,
    onChange: (checked: boolean) => void
  }) => (
    <div className={cn(
      "flex items-start gap-4 p-6 rounded-xl border transition-all duration-300",
      checked
        ? "bg-emerald-50/50 border-emerald-200 shadow-sm"
        : "bg-white/60 border-white/50 hover:bg-white/80"
    )}>
      <div className={cn(
        "p-3 rounded-full transition-colors",
        checked ? "bg-emerald-100 text-emerald-600" : "bg-slate-100 text-slate-400"
      )}>
        <Icon className="h-6 w-6" />
      </div>
      <div className="flex-1">
        <div className="flex items-center justify-between mb-1">
          <h3 className={cn("font-semibold text-lg", checked ? "text-emerald-900" : "text-slate-700")}>
            {label}
          </h3>
          <Switch
            checked={checked}
            onCheckedChange={onChange}
            className="data-[state=checked]:bg-emerald-500"
          />
        </div>
        <p className="text-slate-500 text-sm leading-relaxed">
          {description}
        </p>
      </div>
    </div>
  );

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="rounded-2xl bg-gradient-to-r from-emerald-900 to-green-800 p-8 text-white shadow-xl shadow-emerald-900/20 relative overflow-hidden">
        <div className="absolute top-0 right-0 p-12 opacity-10">
          <SlidersHorizontal className="w-64 h-64 transform -rotate-12 translate-x-12 -translate-y-12" />
        </div>
        <div className="relative z-10">
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <SlidersHorizontal className="h-8 w-8 text-emerald-400" />
            Lead Capture
          </h1>
          <p className="mt-2 text-emerald-100 text-lg max-w-2xl">
            Choose what information your AI collects from visitors. We'll ask for these details during the conversation.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-4">
          <SettingCard
            id="name"
            label="Visitor Name"
            description="Collect the visitor's name so you can personalize follow-ups and address them properly."
            icon={User}
            checked={captureSettings.name}
            onChange={(checked) => handleCheckboxChange("name", checked)}
          />

          <SettingCard
            id="email"
            label="Email Address"
            description="Capture an email address for direct outreach, newsletters, or sending requested information."
            icon={Mail}
            checked={captureSettings.email}
            onChange={(checked) => handleCheckboxChange("email", checked)}
          />

          <SettingCard
            id="phone"
            label="Phone Number"
            description="Optionally gather a phone number for quick contact via SMS or calls."
            icon={Phone}
            checked={captureSettings.phone}
            onChange={(checked) => handleCheckboxChange("phone", checked)}
          />
        </div>

        <div className="lg:col-span-4 space-y-6">
          {/* Flow Visualizer */}
          <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm overflow-hidden">
            <div className="flex items-center gap-2 mb-6">
              <Database className="h-5 w-5 text-emerald-500" />
              <h3 className="font-semibold text-slate-800">Lead Collection Flow</h3>
            </div>

            <div className="relative flex flex-col items-center space-y-4">
              {/* Start Node */}
              <div className="flex flex-col items-center">
                <div className="h-12 w-12 rounded-full bg-slate-100 flex items-center justify-center border-2 border-slate-200">
                  <User className="h-6 w-6 text-slate-400" />
                </div>
                <span className="text-xs font-medium text-slate-500 mt-2">Visitor</span>
              </div>

              <div className="h-6 w-0.5 bg-slate-200" />

              {/* Chat Node */}
              <div className="flex flex-col items-center">
                <div className="h-12 w-12 rounded-full bg-emerald-100 flex items-center justify-center border-2 border-emerald-200">
                  <MessageSquare className="h-6 w-6 text-emerald-600" />
                </div>
                <span className="text-xs font-medium text-emerald-600 mt-2">Chat</span>
              </div>

              {/* Dynamic Nodes */}
              <AnimatePresence>
                {(captureSettings.name || captureSettings.email || captureSettings.phone) && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 24, opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="w-0.5 bg-emerald-200"
                  />
                )}

                {captureSettings.name && (
                  <motion.div
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0, opacity: 0 }}
                    className="flex flex-col items-center"
                  >
                    <div className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-700 flex items-center gap-2">
                      <User className="h-3 w-3" /> Ask Name
                    </div>
                    {(captureSettings.email || captureSettings.phone) && <div className="h-4 w-0.5 bg-emerald-200 mt-2" />}
                  </motion.div>
                )}

                {captureSettings.email && (
                  <motion.div
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0, opacity: 0 }}
                    className="flex flex-col items-center"
                  >
                    <div className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-700 flex items-center gap-2">
                      <Mail className="h-3 w-3" /> Ask Email
                    </div>
                    {captureSettings.phone && <div className="h-4 w-0.5 bg-emerald-200 mt-2" />}
                  </motion.div>
                )}

                {captureSettings.phone && (
                  <motion.div
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0, opacity: 0 }}
                    className="flex flex-col items-center"
                  >
                    <div className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-700 flex items-center gap-2">
                      <Phone className="h-3 w-3" /> Ask Phone
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="h-6 w-0.5 bg-slate-200" />

              {/* End Node */}
              <div className="flex flex-col items-center">
                <div className="h-12 w-12 rounded-full bg-slate-900 flex items-center justify-center border-2 border-slate-800 shadow-lg">
                  <Database className="h-6 w-6 text-white" />
                </div>
                <span className="text-xs font-medium text-slate-700 mt-2">CRM</span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-amber-50 border border-amber-100 p-6 shadow-sm">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-600 mt-0.5 flex-shrink-0" />
              <div>
                <h3 className="font-semibold text-amber-900 mb-2">Balance is Key</h3>
                <p className="text-sm text-amber-800/80 leading-relaxed">
                  Asking for too much information upfront can reduce the number of leads you get.
                  Consider starting with just Name and Email for higher conversion rates.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex justify-end pt-4">
        <ActionButtons
          showSave={false}
          showCustomize={true}
          onCustomize={() => {
            if (aiId) window.location.href = `/customize?aiId=${aiId}`;
          }}
        />
      </div>
    </div>
  );
}
