"use client"

import { useState, useEffect, useRef } from "react"
import { toast } from "sonner"
import { motion, AnimatePresence } from "framer-motion"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { AlertCircle, Check, RefreshCw, Info, Building2, Phone, Bot, ArrowRight, Sparkles, MessageSquare, User, Globe } from "lucide-react"
import { getBusinessInfo, createBusinessInfo, updateBusinessInfo, countUserAIs, getPlanAILimit } from "@/lib/supabase"
import { triggerVectorstoreCreation } from "@/lib/vectorstore"
import type { BusinessInfo } from "@/lib/supabase"
import { useRouter } from "next/navigation"
import { useUser } from "@/context/UserContext"
import { cn } from "@/lib/utils"
import { COMMON_TIMEZONES, getBrowserTimezone, findMatchingTimezone } from "@/lib/timezones"

const formSections = {
  "ai": { label: "AI Identity", icon: Bot },
  "company": { label: "Company Profile", icon: Building2 },
  "contact": { label: "Contact Details", icon: Phone }
}

interface BusinessInfoFormProps {
  aiId?: string
  initialData?: Partial<BusinessInfo>
  mode: "edit" | "create"
  userId: string
  onSaved?: () => void
}

export default function BusinessInfoForm({ aiId, initialData, mode, userId, onSaved }: BusinessInfoFormProps) {
  const router = useRouter()
  const { user } = useUser()
  const [loading, setLoading] = useState(true)
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const saveTimeout = useRef<NodeJS.Timeout | null>(null)
  const [saving, setSaving] = useState(false)
  const [activeSection, setActiveSection] = useState<keyof typeof formSections>("ai")
  const [businessInfo, setBusinessInfo] = useState<Partial<BusinessInfo>>({
    ai_name: "",
    company_name: "",
    website: "",
    email: "",
    calendar_link: "",
    phone_number: "",
    agent_type: "information-education",
    vectorstore_ready: false,
    session_cookie: "",
    timezone: getBrowserTimezone(), // Default to browser timezone
  })
  const [initialWebsite, setInitialWebsite] = useState<string>("");
  const [isRetraining, setIsRetraining] = useState(false)

  // Debounced auto-save
  const queueSave = () => {
    setSaveStatus('saving')
    if (saveTimeout.current) clearTimeout(saveTimeout.current)
    saveTimeout.current = setTimeout(() => {
      autoSave()
    }, 800)
  }

  const autoSave = async () => {
    try {
      if (!businessInfo.id && mode === 'create') {
        if (activeSection === 'ai' && !businessInfo.ai_name?.trim()) {
          setSaveStatus('idle');
          return;
        }
        if (activeSection === 'company' && !businessInfo.company_name?.trim()) {
          setSaveStatus('idle');
          return;
        }
      }

      if (mode === 'create' && !businessInfo.id) {
        const result = await createBusinessInfo(userId, { ...businessInfo, vectorstore_ready: false })
        if (result) {
          toast.success('AI created')
          setBusinessInfo(prev => ({ ...prev, id: result.id }))
          await triggerVectorstoreCreation(result.id, result.session_cookie)
        }
      } else {
        if (businessInfo.id) {
          await updateBusinessInfo(businessInfo as BusinessInfo)
        }
      }
      setSaveStatus('saved')
      setTimeout(() => setSaveStatus('idle'), 2000)
    } catch (err) {
      console.error(err)
      toast.error('Save failed')
      setSaveStatus('error')
    }
  }

  useEffect(() => {
    async function loadData() {
      if (initialData === null) {
        setBusinessInfo({
          ai_name: "",
          company_name: "",
          website: "",
          email: "",
          calendar_link: "",
          phone_number: "",
          agent_type: "information-education"
        });
        setLoading(false);
        return;
      }

      if (initialData && Object.keys(initialData).length > 0) {
        setBusinessInfo(initialData)
        setInitialWebsite(initialData.website || "");
        setLoading(false)
        return
      }

      if (mode === "edit" && aiId) {
        try {
          const data = await getBusinessInfo(aiId)
          if (data) {
            setBusinessInfo(data);
            setInitialWebsite(data.website || "");
          }
        } catch (error) {
          console.error("Error loading business info:", error)
        }
      }
      setLoading(false)
    }
    loadData()
  }, [aiId, initialData, mode])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setBusinessInfo((prev) => {
      if (name === "website" && prev.website !== value) {
        return { ...prev, [name]: value, vectorstore_ready: false };
      }
      return { ...prev, [name]: value };
    });
    queueSave();
  }

  const handleBlur = () => {
    autoSave();
  }

  const handleSelectChange = (value: string) => {
    setBusinessInfo((prev) => ({ ...prev, agent_type: value }));
    queueSave();
  }

  const handleTimezoneChange = (value: string) => {
    setBusinessInfo((prev) => ({ ...prev, timezone: value }));
    queueSave();
  }

  const handleRetrainWebsite = async () => {
    if (!businessInfo.website) {
      toast.error("Please enter a website URL first")
      return
    }

    if (!businessInfo.id) {
      toast.error("Please save the AI first before retraining")
      return
    }

    setIsRetraining(true)
    try {
      const result = await triggerVectorstoreCreation(businessInfo.id, businessInfo.session_cookie);
      if (result.success) {
        toast.success("Website retraining started successfully")
      } else {
        toast.error("Retraining failed: " + (result.message || "Unknown error"))
      }
    } catch (error) {
      console.error(error);
      toast.error("Failed to trigger retraining")
    } finally {
      setIsRetraining(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);

      if (!businessInfo.ai_name) {
        toast.error("Please enter an AI name");
        setSaving(false);
        return;
      }

      if (activeSection === "ai" && !businessInfo.company_name) {
        businessInfo.company_name = "My Company";
      }

      if (mode === "create") {
        const aiCount = await countUserAIs(userId);
        const planLimit = getPlanAILimit(user?.plan);

        if (aiCount >= planLimit) {
          toast.error(`Your ${user?.plan || 'current'} plan allows a maximum of ${planLimit} AI agent${planLimit !== 1 ? 's' : ''}. Please upgrade your plan to create more AIs.`);
          router.push('/billing/pricing-plans');
          setSaving(false);
          return;
        }

        const result = await createBusinessInfo(userId, { ...businessInfo, vectorstore_ready: false });
        if (result) {
          setBusinessInfo(prev => ({ ...prev, id: result.id }));
          toast.success("AI created successfully!");

          triggerVectorstoreCreation(result.id, result.session_cookie).then(res => {
            if (!res.success) {
              toast.error("Vectorstore creation failed: " + (res.message || "Unknown error"));
            }
          });

          if (typeof window !== 'undefined') {
            sessionStorage.setItem('refreshAIList', 'true');
            window.dispatchEvent(new CustomEvent('refreshAIList'));
          }

          if (onSaved) onSaved();
          router.push(`/customize?aiId=${result.id}&new=true`);
          return;
        } else {
          toast.error("Failed to create AI");
        }
      } else if (mode === "edit" && businessInfo.id) {
        let updatePayload = { ...businessInfo };
        if (businessInfo.website !== initialWebsite) {
          updatePayload.vectorstore_ready = false;
        }
        const success = await updateBusinessInfo(updatePayload as BusinessInfo);
        if (success) {
          toast.success("AI updated successfully");
          if (typeof window !== 'undefined') {
            sessionStorage.setItem('refreshAIList', 'true');
            window.dispatchEvent(new CustomEvent('refreshAIList'));
          }

          if (activeSection === "ai") {
            setActiveSection("company");
          } else if (activeSection === "company") {
            setActiveSection("contact");
          }

          if (onSaved) onSaved();
        } else {
          toast.error("Failed to update AI");
        }
      }
    } catch (error) {
      console.error("Error saving AI:", error);
      toast.error("An error occurred while saving");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-white/50 bg-white/40 backdrop-blur-xl p-12 text-center shadow-xl shadow-emerald-900/5">
        <div className="flex flex-col items-center justify-center space-y-4">
          <div className="relative">
            <div className="absolute inset-0 rounded-full bg-emerald-500/20 animate-ping" />
            <div className="relative rounded-full bg-gradient-to-br from-emerald-500 to-green-600 p-4 shadow-lg">
              <RefreshCw className="h-6 w-6 text-white animate-spin" />
            </div>
          </div>
          <p className="text-lg font-medium text-slate-600">Loading your AI assistant...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      {/* Sidebar Navigation */}
      <div className="lg:col-span-3 space-y-4">
        <div className="rounded-2xl bg-white/60 backdrop-blur-xl border border-white/50 p-2 shadow-lg shadow-emerald-900/5">
          {Object.entries(formSections).map(([key, { label, icon: Icon }]) => (
            <button
              key={key}
              onClick={() => setActiveSection(key as keyof typeof formSections)}
              className={cn(
                "w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200",
                activeSection === key
                  ? "bg-gradient-to-r from-emerald-600 to-green-500 text-white shadow-md shadow-emerald-500/20"
                  : "text-slate-600 hover:bg-white/50 hover:text-emerald-700"
              )}
            >
              <Icon className={cn("h-4 w-4", activeSection === key ? "text-emerald-50" : "text-slate-400")} />
              {label}
            </button>
          ))}
        </div>

        {/* Save Status Indicator */}
        <div className="rounded-xl bg-white/40 backdrop-blur-md border border-white/30 p-4">
          <div className="flex items-center gap-3 text-sm">
            {saveStatus === 'idle' && (
              <>
                <div className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
                <span className="text-slate-600">All changes saved</span>
              </>
            )}
            {saveStatus === 'saving' && (
              <>
                <RefreshCw className="h-4 w-4 text-emerald-600 animate-spin" />
                <span className="text-emerald-700 font-medium">Saving changes...</span>
              </>
            )}
            {saveStatus === 'saved' && (
              <>
                <Check className="h-4 w-4 text-emerald-600" />
                <span className="text-emerald-700 font-medium">Saved successfully</span>
              </>
            )}
            {saveStatus === 'error' && (
              <>
                <AlertCircle className="h-4 w-4 text-red-500" />
                <span className="text-red-600 font-medium">Save failed</span>
              </>
            )}
          </div>
        </div>

        {/* Live Identity Preview - Sticky on Desktop */}
        <div className="hidden lg:block sticky top-6">
          <div className="rounded-2xl bg-white border border-slate-200 shadow-xl shadow-emerald-900/5 overflow-hidden">
            <div className="bg-gradient-to-r from-emerald-900 to-green-800 p-4 text-white">
              <div className="flex items-center gap-2 text-sm font-medium opacity-90">
                <Sparkles className="h-4 w-4" />
                Live Identity Preview
              </div>
            </div>
            <div className="p-6 space-y-6">
              <div className="flex flex-col items-center text-center">
                <div className="h-20 w-20 rounded-full bg-emerald-100 flex items-center justify-center mb-4 border-4 border-white shadow-lg">
                  <Bot className="h-10 w-10 text-emerald-600" />
                </div>
                <h3 className="text-xl font-bold text-slate-800">
                  {businessInfo.ai_name || "Your Assistant"}
                </h3>
                <p className="text-sm text-emerald-600 font-medium mt-1">
                  {businessInfo.company_name || "Your Company"}
                </p>
                <Badge variant="outline" className="mt-3 border-emerald-200 bg-emerald-50 text-emerald-700">
                  {businessInfo.agent_type?.replace("-", " ") || "Assistant"}
                </Badge>
              </div>

              <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                <div className="flex gap-3">
                  <div className="h-8 w-8 rounded-full bg-emerald-100 flex-shrink-0 flex items-center justify-center">
                    <Bot className="h-4 w-4 text-emerald-600" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-slate-500">
                      {businessInfo.ai_name || "Assistant"}
                    </p>
                    <div className="bg-white p-3 rounded-tr-xl rounded-b-xl shadow-sm text-sm text-slate-600">
                      Hello! I'm {businessInfo.ai_name || "your assistant"}. How can I help you learn more about {businessInfo.company_name || "us"} today?
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Form Area */}
      <div className="lg:col-span-9">
        <form onBlurCapture={handleBlur} onSubmit={handleSubmit}>
          <AnimatePresence mode="wait">
            <motion.div
              key={activeSection}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
            >
              <Card className="border-none shadow-xl shadow-emerald-900/5 bg-white/80 backdrop-blur-xl overflow-hidden">
                <CardHeader className="border-b border-slate-100 bg-white/50 px-8 py-6">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="p-2 rounded-lg bg-gradient-to-br from-emerald-100 to-green-50">
                      {(() => {
                        const Icon = formSections[activeSection].icon;
                        return <Icon className="h-5 w-5 text-emerald-600" />;
                      })()}
                    </div>
                    <CardTitle className="text-xl text-slate-800">
                      {formSections[activeSection].label}
                    </CardTitle>
                  </div>
                  <CardDescription className="text-slate-500 text-base">
                    {activeSection === 'ai' && "Configure your AI's personality and core identity."}
                    {activeSection === 'company' && "Tell us about your business to train the AI."}
                    {activeSection === 'contact' && "How should the AI handle communications?"}
                  </CardDescription>
                </CardHeader>

                <CardContent className="p-8 space-y-8">
                  {activeSection === "ai" && (
                    <div className="space-y-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-3">
                          <Label htmlFor="ai_name" className="text-slate-700 font-medium">
                            Assistant Name <span className="text-red-400">*</span>
                          </Label>
                          <Input
                            id="ai_name"
                            name="ai_name"
                            value={businessInfo.ai_name || ""}
                            onChange={handleChange}
                            placeholder="e.g., GrowBot"
                            className="h-11 border-slate-200 focus:border-emerald-500 focus:ring-emerald-500/20 bg-white/50"
                            required
                          />
                        </div>

                        <div className="space-y-3">
                          <Label htmlFor="agent_type" className="text-slate-700 font-medium">Role & Personality</Label>
                          <Select
                            value={businessInfo.agent_type}
                            onValueChange={handleSelectChange}
                          >
                            <SelectTrigger className="h-11 border-slate-200 focus:border-emerald-500 focus:ring-emerald-500/20 bg-white/50">
                              <SelectValue placeholder="Select agent type" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="information-education">Information & Education</SelectItem>
                              <SelectItem value="sales">Sales & Conversion</SelectItem>
                              <SelectItem value="support">Customer Support</SelectItem>
                              <SelectItem value="lead-generation">Lead Generation</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>



                      <div className="rounded-xl bg-gradient-to-r from-emerald-50 to-green-50/50 border border-emerald-100 p-4 flex gap-4">
                        <div className="p-2 rounded-full bg-white shadow-sm h-fit">
                          <Sparkles className="h-4 w-4 text-emerald-600" />
                        </div>
                        <div>
                          <h4 className="font-medium text-emerald-900">Pro Tip</h4>
                          <p className="text-sm text-emerald-700/80 mt-1">
                            Choose a name that reflects your brand's tone. "Sarah" feels personal, while "SupportBot" feels functional.
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {activeSection === "company" && (
                    <div className="space-y-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-3">
                          <Label htmlFor="company_name" className="text-slate-700 font-medium">
                            Company Name <span className="text-red-400">*</span>
                          </Label>
                          <Input
                            id="company_name"
                            name="company_name"
                            value={businessInfo.company_name || ""}
                            onChange={handleChange}
                            placeholder="e.g., GrowBro Technologies"
                            className="h-11 border-slate-200 focus:border-emerald-500 focus:ring-emerald-500/20 bg-white/50"
                            required
                          />
                        </div>

                        <div className="space-y-3">
                          <Label htmlFor="website" className="text-slate-700 font-medium">Website URL</Label>
                          <div className="flex gap-2">
                            <Input
                              id="website"
                              name="website"
                              value={businessInfo.website || ""}
                              onChange={handleChange}
                              placeholder="e.g., growbro.ai"
                              className="h-11 border-slate-200 focus:border-emerald-500 focus:ring-emerald-500/20 bg-white/50"
                            />
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    className="h-11 px-4 border-emerald-200 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-300 transition-all"
                                    disabled={isRetraining || !businessInfo.website}
                                    onClick={handleRetrainWebsite}
                                  >
                                    <RefreshCw className={cn("h-4 w-4", isRetraining && "animate-spin")} />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Retrain AI on website content</TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {activeSection === "contact" && (
                    <div className="space-y-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-3">
                          <Label htmlFor="email" className="text-slate-700 font-medium">Notification Email</Label>
                          <Input
                            id="email"
                            name="email"
                            type="email"
                            value={businessInfo.email || ""}
                            onChange={handleChange}
                            placeholder="notifications@company.com"
                            className="h-11 border-slate-200 focus:border-emerald-500 focus:ring-emerald-500/20 bg-white/50"
                          />
                        </div>

                        <div className="space-y-3">
                          <Label htmlFor="phone_number" className="text-slate-700 font-medium">Business Phone</Label>
                          <Input
                            id="phone_number"
                            name="phone_number"
                            value={businessInfo.phone_number || ""}
                            onChange={handleChange}
                            placeholder="+1 (555) 000-0000"
                            className="h-11 border-slate-200 focus:border-emerald-500 focus:ring-emerald-500/20 bg-white/50"
                          />
                        </div>

                        <div className="col-span-1 md:col-span-2 space-y-3">
                          <Label htmlFor="calendar_link" className="text-slate-700 font-medium">Calendar / Booking Link</Label>
                          <Input
                            id="calendar_link"
                            name="calendar_link"
                            value={businessInfo.calendar_link || ""}
                            onChange={handleChange}
                            placeholder="https://calendly.com/..."
                            className="h-11 border-slate-200 focus:border-emerald-500 focus:ring-emerald-500/20 bg-white/50"
                          />
                          <p className="text-xs text-slate-500">The AI will use this link to schedule appointments for you.</p>
                        </div>

                        <div className="col-span-1 md:col-span-2 space-y-3">
                          <div className="flex items-center gap-2">
                            <Globe className="h-4 w-4 text-slate-400" />
                            <Label htmlFor="timezone" className="text-slate-700 font-medium">Business Timezone</Label>
                          </div>
                          <Select
                            value={businessInfo.timezone || getBrowserTimezone()}
                            onValueChange={handleTimezoneChange}
                          >
                            <SelectTrigger className="h-11 border-slate-200 focus:border-emerald-500 focus:ring-emerald-500/20 bg-white/50">
                              <SelectValue placeholder="Select your timezone" />
                            </SelectTrigger>
                            <SelectContent className="max-h-[300px]">
                              {COMMON_TIMEZONES.map((tz) => (
                                <SelectItem key={tz.value} value={tz.value}>
                                  {tz.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <p className="text-xs text-slate-500">Used for displaying booking times in your local timezone.</p>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-end pt-6 border-t border-slate-100">
                    {mode === 'create' && activeSection === 'ai' ? (
                      <Button
                        type="submit"
                        className="h-11 px-8 bg-gradient-to-r from-emerald-600 to-green-500 hover:from-emerald-700 hover:to-green-600 text-white shadow-lg shadow-emerald-500/25 rounded-xl transition-all hover:scale-[1.02] active:scale-[0.98]"
                        disabled={saving}
                      >
                        {saving ? (
                          <>
                            <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                            Creating AI...
                          </>
                        ) : (
                          <>
                            Create Assistant <ArrowRight className="ml-2 h-4 w-4" />
                          </>
                        )}
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        onClick={() => {
                          if (activeSection === "ai") setActiveSection("company")
                          else if (activeSection === "company") setActiveSection("contact")
                          else if (aiId) window.location.href = `/customize?aiId=${aiId}`;
                        }}
                        className="h-11 px-8 bg-slate-900 hover:bg-slate-800 text-white rounded-xl transition-all hover:scale-[1.02] active:scale-[0.98]"
                      >
                        {activeSection === "contact" ? "Customize Behavior" : "Next Step"}
                        <ArrowRight className="ml-2 h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          </AnimatePresence>
        </form>
      </div>
    </div>
  )
}
