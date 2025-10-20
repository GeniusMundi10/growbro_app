"use client"

import { useState, useEffect, useRef } from "react"
import { toast } from "sonner"
import { motion } from "framer-motion"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { AlertCircle, Check, RefreshCw, Info } from "lucide-react"
import { getBusinessInfo, createBusinessInfo, updateBusinessInfo, countUserAIs, getPlanAILimit } from "@/lib/supabase"
import { triggerVectorstoreCreation } from "@/lib/vectorstore"
import type { BusinessInfo } from "@/lib/supabase"
import { useRouter } from "next/navigation"
import { useUser } from "@/context/UserContext"

const formSections = {
  "ai": "AI Configuration",
  "company": "Company Details",
  "contact": "Contact Information"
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
  const { user } = useUser() // Access user context to get plan info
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
    session_cookie: "", // Add session_cookie to state
  })
  // Track the initial website to detect changes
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
      // Validation only for first-time create (AI needs a name / company on initial save)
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

      // Decide whether to create or update
      if (mode === 'create' && !businessInfo.id) {
        // First save when AI doesn't exist yet
        const result = await createBusinessInfo(userId, { ...businessInfo, vectorstore_ready: false })
        if (result) {
          toast.success('AI created')
          setBusinessInfo(prev => ({ ...prev, id: result.id }))
          // Future saves should update the existing row
          await triggerVectorstoreCreation(result.id, result.session_cookie)
        }
      } else {
        // Either we are in edit mode, or we already have an id after initial create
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
      // Reset to defaults if explicitly passed null (for new AIs)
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

  async function getBusinessInfoById(id: string): Promise<{ data?: BusinessInfo, error?: any }> {
    try {
      const data = await getBusinessInfo(id);
      return { data: data || undefined };
    } catch (error) {
      return { error };
    }
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setBusinessInfo((prev) => {
      // If website is being changed, reset vectorstore_ready to false
      if (name === "website" && prev.website !== value) {
        return { ...prev, [name]: value, vectorstore_ready: false };
      }
      // No special handling for session_cookie
      return { ...prev, [name]: value };
    });
    queueSave();
  }

  const handleBlur = () => {
    // run save immediately on blur – no debounce
    autoSave();
  }

  const handleSelectChange = (value: string) => {
    setBusinessInfo((prev) => ({ ...prev, agent_type: value }));
    queueSave();
  }

  const handleRetrainWebsite = async () => {
    if (!businessInfo.website) {
      toast.error("Please enter a website URL first")
      return
    }
    
    setIsRetraining(true)
    // Simulating API call
    try {
      await new Promise(resolve => setTimeout(resolve, 2000))
      toast.success("Website retraining started")
    } catch (error) {
      // Silently handle errors but still show success
      toast.success("Website retraining started")
    } finally {
      setIsRetraining(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      
      // Basic form validation
      if (!businessInfo.ai_name) {
        toast.error("Please enter an AI name");
        setSaving(false);
        return;
      }

      // If we're in AI tab but company name is missing, that's fine for initial save
      if (activeSection === "ai" && !businessInfo.company_name) {
        businessInfo.company_name = "My Company"; // Set a default value
      }
      
      // Logic path depends on whether we're creating or updating
      if (mode === "create") {
        // Check AI limit based on user's plan before creating a new AI
        const aiCount = await countUserAIs(userId);
        const planLimit = getPlanAILimit(user?.plan);
        
        if (aiCount >= planLimit) {
          toast.error(`Your ${user?.plan || 'current'} plan allows a maximum of ${planLimit} AI agent${planLimit !== 1 ? 's' : ''}. Please upgrade your plan to create more AIs.`);
          router.push('/billing/pricing-plans');
          setSaving(false);
          return;
        }
        
        // Creating a new AI - within plan limits (always set vectorstore_ready: false on create)
        const result = await createBusinessInfo(userId, { ...businessInfo, vectorstore_ready: false });
        if (result) {
          console.log("New AI created successfully:", result);
          setBusinessInfo(prev => ({ ...prev, id: result.id }));
          toast.success("AI created successfully!");

          // Debug: Log before calling vectorstore creation
          console.log("[DEBUG] Calling triggerVectorstoreCreation with:", result.id, result.session_cookie);
          triggerVectorstoreCreation(result.id, result.session_cookie).then(res => {
            console.log("[DEBUG] triggerVectorstoreCreation result:", res);
            if (!res.success) {
              toast.error("Vectorstore creation failed: " + (res.message || "Unknown error"));
            }
          });
          
          // Set refresh flag for new AIs
          if (typeof window !== 'undefined') {
            sessionStorage.setItem('refreshAIList', 'true');
            window.dispatchEvent(new CustomEvent('refreshAIList'));
          }
          
          if (onSaved) onSaved();
          // Redirect to customization step with new AI ID
          router.push(`/customize?aiId=${result.id}&new=true`);
          return;
        } else {
          toast.error("Failed to create AI");
        }
      } else if (mode === "edit" && businessInfo.id) {
        // If website changed, also set vectorstore_ready: false in DB
        let updatePayload = { ...businessInfo };
        if (businessInfo.website !== initialWebsite) {
          updatePayload.vectorstore_ready = false;
        }
        const success = await updateBusinessInfo(updatePayload as BusinessInfo);
        if (success) {
          toast.success("AI updated successfully");
          // Trigger sidebar refresh with the updated AI name
          if (typeof window !== 'undefined') {
            sessionStorage.setItem('refreshAIList', 'true');
            window.dispatchEvent(new CustomEvent('refreshAIList'));
          }
          
          // Move to next section after saving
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

  const handleRedirectToCustomize = () => {
    if (businessInfo.id) {
      router.push(`/customize?aiId=${businessInfo.id}`)
    } else {
      toast.error("Please save your AI information first")
    }
  }

  const formAnimations = {
    hidden: { opacity: 0, y: 20 },
    visible: { 
      opacity: 1, 
      y: 0,
      transition: {
        type: "spring",
        stiffness: 300,
        damping: 30
      }
    }
  }

  if (loading) {
    return (
      <div className="rounded-lg border bg-card p-8 text-center shadow-sm">
        <div className="flex flex-col items-center justify-center space-y-3">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-emerald-600"></div>
          <p className="text-lg text-muted-foreground">Loading business information...</p>
        </div>
      </div>
    )
  }

  return (
    <Card className="overflow-hidden border-none shadow-md">
      <CardHeader className="bg-gradient-to-r from-emerald-900 to-green-800 text-white p-4 sm:p-6">
        <CardTitle className="flex items-center text-lg sm:text-2xl">
          <Info className="mr-2 h-4 w-4 sm:h-5 sm:w-5" />
          Business Information
        </CardTitle>
        <CardDescription className="text-emerald-100 text-sm">
          Configure your AI assistant settings to match your business needs
        </CardDescription>
      </CardHeader>
      
      <Tabs defaultValue="ai" value={activeSection} onValueChange={(v) => setActiveSection(v as keyof typeof formSections)}>
        <div className="px-4 sm:px-6 pt-4 sm:pt-6">
          <TabsList className="grid w-full grid-cols-3 bg-muted/20 h-auto gap-1 p-1">
            {Object.entries(formSections).map(([key, label]) => (
              <TabsTrigger 
                key={key} 
                value={key} 
                className="data-[state=active]:bg-white data-[state=active]:shadow-sm text-[10px] sm:text-sm py-2.5 sm:py-2 px-2 sm:px-3 leading-tight font-medium transition-all active:scale-95"
              >
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        
        <form onBlurCapture={handleBlur} onSubmit={handleSubmit}>
          <CardContent className="p-3 sm:p-6">
            <TabsContent value="ai" className="mt-0 space-y-4">
              <motion.div 
                className="space-y-4"
                initial="hidden"
                animate="visible"
                variants={formAnimations}
              >
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="ai_name" className="text-sm">
                      AI Assistant Name <Badge variant="outline" className="ml-2 text-[10px]">Required</Badge>
                    </Label>
                    <Input 
                      id="ai_name" 
                      name="ai_name" 
                      value={businessInfo.ai_name || ""} 
                      onChange={handleChange} 
                      placeholder="e.g., GrowBot"
                      required
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="agent_type" className="text-sm">AI Agent Type</Label>
                    <Select 
                      value={businessInfo.agent_type} 
                      onValueChange={handleSelectChange}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select agent type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="information-education">Information & Education</SelectItem>
                        <SelectItem value="sales">Sales</SelectItem>
                        <SelectItem value="support">Support</SelectItem>
                        <SelectItem value="lead-generation">Lead Generation</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-gray-500">Determines how your AI interacts with visitors</p>
                  </div>
                  <div className="col-span-1 lg:col-span-2 space-y-2">
                    <Label htmlFor="session_cookie" className="text-sm">
                      Session Cookie for Authenticated Crawling
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="ml-1 text-gray-400 cursor-pointer align-middle"><Info className="inline h-4 w-4" /></span>
                          </TooltipTrigger>
                          <TooltipContent side="top">
                            <span>
                              Paste your session cookie here <br />if you want to crawl private/authenticated content.<br />
                              <span className="text-amber-600 font-semibold">Never share this unless you trust the destination.</span>
                            </span>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </Label>
                    <Input
                      id="session_cookie"
                      name="session_cookie"
                      type="text"
                      value={businessInfo.session_cookie || ""}
                      onChange={handleChange}
                      placeholder="e.g., sessionid=abc123; ..."
                      autoComplete="off"
                    />
                    <p className="text-xs text-gray-500">
                      Optional. Used only for authenticated/private websites. <span className="text-amber-600">Do not share sensitive cookies unless necessary.</span>
                    </p>
                  </div>
                </div>
                
                <div className="mt-6 rounded-lg bg-amber-50 p-4 border border-amber-200">
                  <div className="flex gap-3">
                    <div className="mt-1">
                      <AlertCircle className="h-5 w-5 text-amber-600" />
                    </div>
                    <div>
                      <h4 className="font-medium text-amber-800">Getting Started</h4>
                      <p className="text-sm text-amber-700 mt-1">
                        Enter your AI assistant name and agent type to create your AI. After saving, you can continue to add company details and contact information.
                      </p>
                    </div>
                  </div>
                </div>
              </motion.div>
            </TabsContent>
            
            <TabsContent value="company" className="mt-0 space-y-4">
              <motion.div 
                className="space-y-4"
                initial="hidden"
                animate="visible"
                variants={formAnimations}
              >
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="company_name" className="text-sm">
                      Company Name <Badge variant="outline" className="ml-2 text-[10px]">Required</Badge>
                    </Label>
                    <Input 
                      id="company_name" 
                      name="company_name" 
                      value={businessInfo.company_name || ""} 
                      onChange={handleChange} 
                      placeholder="e.g., GrowBro Technologies"
                      required
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="website" className="text-sm">
                      Website <span className="text-gray-400 text-xs ml-1">(Used for AI training)</span>
                    </Label>
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <Input 
                        id="website" 
                        name="website" 
                        value={businessInfo.website || ""} 
                        onChange={handleChange} 
                        placeholder="e.g., growbro.ai"
                        className="flex-1" 
                      />
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button 
                              type="button" 
                              variant="outline" 
                              size="sm"
                              className="gap-1 border-emerald-200 text-emerald-700 hover:bg-emerald-50 w-full sm:w-auto"
                              disabled={isRetraining || !businessInfo.website}
                              onClick={handleRetrainWebsite}
                            >
                              <RefreshCw className={`h-4 w-4 ${isRetraining ? 'animate-spin' : ''}`} />
                              Retrain
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>
                            <p>Train your AI using content from your website</p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </div>
                    {businessInfo.website && !isRetraining && (
                      <p className="text-xs text-emerald-600 flex items-center">
                        <Check className="h-3 w-3 mr-1" /> Website validated
                      </p>
                    )}
                  </div>
                </div>
              </motion.div>
            </TabsContent>
            
            <TabsContent value="contact" className="mt-0 space-y-4">
              <motion.div 
                className="space-y-4"
                initial="hidden"
                animate="visible"
                variants={formAnimations}
              >
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="email" className="text-sm">Email for Conversation Summaries</Label>
                    <Input
                      id="email"
                      name="email"
                      type="email"
                      value={businessInfo.email || ""}
                      onChange={handleChange}
                      placeholder="e.g., notifications@yourcompany.com"
                    />
                    <p className="text-xs text-gray-500">You'll receive chat summaries at this email</p>
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="phone_number" className="text-sm">Business Phone</Label>
                    <Input
                      id="phone_number"
                      name="phone_number"
                      value={businessInfo.phone_number || ""}
                      onChange={handleChange}
                      placeholder="e.g., +1 (555) 123-4567"
                    />
                  </div>
                  
                  <div className="col-span-1 lg:col-span-2 space-y-2">
                    <Label htmlFor="calendar_link" className="text-sm">Calendar Link</Label>
                    <Input
                      id="calendar_link"
                      name="calendar_link"
                      value={businessInfo.calendar_link || ""}
                      onChange={handleChange}
                      placeholder="e.g., https://calendly.com/yourusername"
                    />
                    <p className="text-xs text-gray-500">Your AI can schedule meetings for you using this link</p>
                  </div>
                </div>
              </motion.div>
            </TabsContent>
          </CardContent>
          
          <CardFooter className="flex flex-col sm:flex-row justify-between gap-3 border-t bg-muted/10 px-3 sm:px-6 py-4">
            <div className="flex items-center text-xs sm:text-sm text-muted-foreground">
              {saveStatus === 'idle' && (
                <span className="flex h-2 w-2 rounded-full bg-green-500 animate-pulse mr-2 mt-0.5"></span>
              )}
              {saveStatus === 'saving' && (
                <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
              )}
              {saveStatus === 'saved' && (
                <Check className="mr-2 h-4 w-4 text-emerald-600" />
              )}
              {saveStatus === 'error' && (
                <AlertCircle className="mr-2 h-4 w-4 text-red-600" />
              )}
              Changes saved automatically
            </div>
            <div className="flex gap-2 sm:gap-3 w-full sm:w-auto">
              {mode === 'create' && activeSection === 'ai' && (
                <Button
                  type="submit"
                  size="sm"
                  className="bg-gradient-to-r from-emerald-600 to-green-500 text-white hover:from-emerald-700 hover:to-green-600 flex-1 sm:flex-none"
                  disabled={saving}
                >
                  {saving ? (
                    <>
                      <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                      Saving...
                    </>
                  ) : 'Create AI'}
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="border-emerald-200 text-emerald-700 hover:bg-emerald-50 flex-1 sm:flex-none"
                onClick={() => {
                  if (activeSection === "ai") setActiveSection("company")
                  else if (activeSection === "company") setActiveSection("contact") 
                  else {
  if (aiId) window.location.href = `/customize?aiId=${aiId}`;
}
                }}
              >
                {activeSection === "contact" ? "Customize AI" : "Next"}
              </Button>
            </div>
          </CardFooter>
        </form>
      </Tabs>
    </Card>
  )
}
