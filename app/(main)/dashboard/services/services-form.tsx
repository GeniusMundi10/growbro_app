"use client"

import { useState, useEffect, useRef } from "react"
import { useSearchParams } from "next/navigation"
import { useUser } from "@/context/UserContext"
import { getAIServices, upsertAIServices } from "@/lib/supabase"
import { toast } from "sonner"
import { Textarea } from "@/components/ui/textarea"
import HelpButton from "@/components/help-button"
import ActionButtons from "@/components/action-buttons"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Briefcase, Sparkles, Mic, ArrowRight, Bot, User } from "lucide-react"
import { cn } from "@/lib/utils"
import { motion, AnimatePresence } from "framer-motion"

export default function ServicesForm() {
  const searchParams = useSearchParams();
  const aiId = searchParams.get("aiId");
  const { user } = useUser();
  const [fields, setFields] = useState({
    business_services: "",
    differentiation: "",
    profitable_line_items: "",
    best_sales_lines: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (aiId && user?.id) {
      loadServices();
    }
    // eslint-disable-next-line
  }, [aiId, user?.id]);

  async function loadServices() {
    setLoading(true);
    const data = await getAIServices(aiId!, user!.id);
    setFields({
      business_services: data?.business_services || "",
      differentiation: data?.differentiation || "",
      profitable_line_items: data?.profitable_line_items || "",
      best_sales_lines: data?.best_sales_lines || "",
    });
    setLoading(false);
  }

  function handleChange(field: string, value: string) {
    setFields({ ...fields, [field]: value });
  }

  async function handleSave() {
    if (!aiId || !user?.id) return;
    setSaving(true);
    const data = await upsertAIServices(aiId, user.id, fields);
    if (data) {
      toast.success("Services saved!");
    } else {
      toast.error("Failed to save services");
    }
    setSaving(false);
  };

  // Autosave services when fields change (debounced 800ms)
  const firstRenderRef = useRef(true);
  useEffect(() => {
    if (loading) return;
    if (firstRenderRef.current) {
      firstRenderRef.current = false;
      return;
    }
    const t = setTimeout(() => {
      handleSave();
    }, 800);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fields]);

  if (loading) {
    return (
      <div className="rounded-2xl border border-white/50 bg-white/40 backdrop-blur-xl p-12 text-center shadow-xl shadow-emerald-900/5">
        <div className="flex flex-col items-center justify-center space-y-4">
          <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-emerald-600"></div>
          <p className="text-slate-600 font-medium">Loading services...</p>
        </div>
      </div>
    );
  }

  const ServiceCard = ({
    title,
    description,
    value,
    field,
    placeholder
  }: {
    title: string,
    description: string,
    value: string,
    field: string,
    placeholder: string
  }) => (
    <div className="group relative rounded-2xl bg-white/60 backdrop-blur-xl border border-white/50 p-6 shadow-lg shadow-emerald-900/5 transition-all hover:shadow-emerald-900/10 hover:bg-white/80">
      <div className="mb-4">
        <h3 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
          {title}
        </h3>
        <p className="text-sm text-slate-500 mt-1">{description}</p>
      </div>

      <div className="relative">
        <Textarea
          value={value}
          onChange={e => handleChange(field, e.target.value)}
          placeholder={placeholder}
          className="min-h-[120px] resize-none border-slate-200 bg-white/50 focus:border-emerald-500 focus:ring-emerald-500/20 rounded-xl p-4 text-base leading-relaxed transition-all"
        />
        <div className="absolute bottom-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity">
          <Button size="sm" variant="ghost" className="h-8 w-8 p-0 rounded-full hover:bg-emerald-50 text-emerald-600">
            <Mic className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-8">
      {/* Header Section */}
      <div className="rounded-2xl bg-gradient-to-r from-emerald-900 to-green-800 p-8 text-white shadow-xl shadow-emerald-900/20 relative overflow-hidden">
        <div className="absolute top-0 right-0 p-12 opacity-10">
          <Briefcase className="w-64 h-64 transform rotate-12 translate-x-12 -translate-y-12" />
        </div>
        <div className="relative z-10">
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <Briefcase className="h-8 w-8 text-emerald-400" />
            Business Services
          </h1>
          <p className="mt-2 text-emerald-100 text-lg max-w-2xl">
            Teach your AI about what you sell and how you sell it. The more details you provide, the better it can sell for you.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-6">
          <div className="grid grid-cols-1 gap-6">
            <ServiceCard
              title="Core Offerings"
              description="What services or products does your business provide?"
              value={fields.business_services}
              field="business_services"
              placeholder="e.g., We offer residential plumbing services including leak repair, pipe installation, and emergency maintenance..."
            />

            <ServiceCard
              title="Competitive Advantage"
              description="How are you different from your competitors?"
              value={fields.differentiation}
              field="differentiation"
              placeholder="e.g., We offer a 100% satisfaction guarantee and 24/7 emergency response time under 1 hour..."
            />

            <ServiceCard
              title="High-Value Items"
              description="What are your most profitable line items?"
              value={fields.profitable_line_items}
              field="profitable_line_items"
              placeholder="e.g., Full system replacements, tankless water heater installations..."
            />

            <ServiceCard
              title="Closing Lines"
              description="What are your best sales lines to close a deal?"
              value={fields.best_sales_lines}
              field="best_sales_lines"
              placeholder="e.g., 'Would you like to secure this pricing by booking today?'..."
            />
          </div>
        </div>

        {/* Sales Pitch Preview Sidebar */}
        <div className="lg:col-span-4 space-y-6">
          <div className="rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden sticky top-6">
            <div className="bg-slate-100 p-3 border-b border-slate-200 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-emerald-500" />
              <span className="text-xs font-medium text-slate-500">Sales Pitch Preview</span>
            </div>
            <div className="p-4 bg-slate-50 min-h-[300px] flex flex-col gap-4">
              {/* User Message */}
              <div className="flex gap-3">
                <div className="h-8 w-8 rounded-full bg-slate-200 flex items-center justify-center flex-shrink-0">
                  <User className="h-4 w-4 text-slate-500" />
                </div>
                <div className="bg-white p-3 rounded-2xl rounded-tl-none shadow-sm border border-slate-100 text-sm text-slate-600 max-w-[85%]">
                  Why should I choose your company?
                </div>
              </div>

              {/* AI Response */}
              <div className="flex gap-3 flex-row-reverse">
                <div className="h-8 w-8 rounded-full bg-emerald-100 flex items-center justify-center flex-shrink-0">
                  <Bot className="h-4 w-4 text-emerald-600" />
                </div>
                <div className="bg-emerald-600 p-3 rounded-2xl rounded-tr-none shadow-sm text-sm text-white max-w-[85%]">
                  {fields.differentiation ? (
                    <p>{fields.differentiation}</p>
                  ) : (
                    <p className="italic opacity-80">Add your competitive advantage to see how I'll sell it!</p>
                  )}
                </div>
              </div>

              {/* User Message */}
              <div className="flex gap-3 mt-2">
                <div className="h-8 w-8 rounded-full bg-slate-200 flex items-center justify-center flex-shrink-0">
                  <User className="h-4 w-4 text-slate-500" />
                </div>
                <div className="bg-white p-3 rounded-2xl rounded-tl-none shadow-sm border border-slate-100 text-sm text-slate-600 max-w-[85%]">
                  What services do you offer?
                </div>
              </div>

              {/* AI Response */}
              <div className="flex gap-3 flex-row-reverse">
                <div className="h-8 w-8 rounded-full bg-emerald-100 flex items-center justify-center flex-shrink-0">
                  <Bot className="h-4 w-4 text-emerald-600" />
                </div>
                <div className="bg-emerald-600 p-3 rounded-2xl rounded-tr-none shadow-sm text-sm text-white max-w-[85%]">
                  {fields.business_services ? (
                    <p>{fields.business_services}</p>
                  ) : (
                    <p className="italic opacity-80">List your services to see my response.</p>
                  )}
                </div>
              </div>
            </div>
            <div className="p-3 bg-white border-t border-slate-100 text-xs text-center text-slate-400">
              Live preview of your AI's sales knowledge
            </div>
          </div>
        </div>
      </div>

      <div className="flex justify-end pt-4">
        <ActionButtons
          showCustomize={true}
          onCustomize={() => { if (aiId) window.location.href = `/customize?aiId=${aiId}`; }}
          showSave={false}
          saving={saving}
        />
      </div>
    </div>
  );
}
