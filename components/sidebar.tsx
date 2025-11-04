"use client"

import { useState, useEffect, useRef } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { motion, AnimatePresence } from "framer-motion"
import {
  BarChart3,
  MessageSquare,
  Settings,
  Users,
  FileText,
  HelpCircle,
  PlusCircle,
  History,
  CreditCard,
  Map,
  Plug,
  ChevronRight,
  Menu,
  Loader2,
  Circle,
  Bot,
  Calendar,
  Package,
  Send,
  Megaphone,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import AnimatedLogoSprout from "@/components/AnimatedLogoSprout"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { supabase, getAIsForUser, deleteAIAndData, getPlanAILimit } from "@/lib/supabase"
import { useUser } from "@/context/UserContext"
import React from "react"
import { toast } from "sonner"

interface SidebarLink {
  name: string;
  icon: React.ReactNode;
  path: string;
  lockedExempt?: boolean;
}

interface SidebarGroup {
  id: string;
  label: string;
  icon: React.ReactNode;
  items?: SidebarLink[];
  defaultExpanded?: boolean;
  includeManageAISection?: boolean;
}

const coreMenuItems: SidebarLink[] = [
  { name: "Analytics", icon: <BarChart3 className="h-5 w-5" />, path: "/analytics" },
  { name: "Live Chat", icon: <History className="h-5 w-5" />, path: "/chat-history" },
  { name: "Sales Leads", icon: <Users className="h-5 w-5" />, path: "/sales-leads" },
  { name: "Bookings", icon: <Calendar className="h-5 w-5" />, path: "/bookings" },
]

const sidebarGroups: SidebarGroup[] = [
  {
    id: "ai-management",
    label: "AI Management",
    icon: <Bot className="h-4 w-4" />,
    defaultExpanded: true,
    includeManageAISection: true,
    items: [
      { name: "Customize", icon: <Settings className="h-5 w-5" />, path: "/customize" },
      { name: "Get AI Code & Test AI", icon: <FileText className="h-5 w-5" />, path: "/ai-code" },
    ],
  },
  {
    id: "marketing",
    label: "Marketing",
    icon: <Megaphone className="h-4 w-4" />,
    items: [
      { name: "WhatsApp Templates", icon: <MessageSquare className="h-5 w-5" />, path: "/whatsapp-templates" },
      { name: "Campaigns", icon: <Send className="h-5 w-5" />, path: "/whatsapp-campaigns" },
      { name: "Booking Settings", icon: <Package className="h-5 w-5" />, path: "/settings/booking" },
    ],
  },
  {
    id: "settings",
    label: "Settings & Admin",
    icon: <Settings className="h-4 w-4" />,
    items: [
      { name: "Team", icon: <Users className="h-5 w-5" />, path: "/team" },
      { name: "Account", icon: <Settings className="h-5 w-5" />, path: "/account" },
      { name: "Integrations", icon: <Plug className="h-5 w-5" />, path: "/integrations" },
      { name: "Billing", icon: <CreditCard className="h-5 w-5" />, path: "/billing", lockedExempt: true },
    ],
  },
  {
    id: "support",
    label: "Help & Support",
    icon: <HelpCircle className="h-4 w-4" />,
    items: [
      { name: "Help Center", icon: <HelpCircle className="h-5 w-5" />, path: "/help" },
      { name: "Take a Tour", icon: <Map className="h-5 w-5" />, path: "/tour" },
    ],
  },
]

interface SidebarProps {
  locked?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
}

export default function Sidebar({ locked = false, onExpandedChange }: SidebarProps) {
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; ai: any } | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<any>(null);

  const pathname = usePathname()
  const [expanded, setExpanded] = useState(() => {
    if (typeof window !== "undefined") {
      return window.innerWidth >= 1600
    }
    return false
  })
  const [mounted, setMounted] = useState(false)
  const [isHovering, setIsHovering] = useState(false)
  const sidebarRef = useRef<HTMLDivElement>(null)
  const { user, loading: loadingUserContext } = useUser();
  const [aiList, setAIList] = useState<any[]>([])
  const [loadingAIs, setLoadingAIs] = useState(true)
  const [aiTrainingStatus, setAiTrainingStatus] = useState<Record<string, boolean>>({});
  const [screenSize, setScreenSize] = useState<'mobile' | 'laptop' | 'desktop' | 'large'>('desktop');
  const [groupStates, setGroupStates] = useState<Record<string, boolean>>({});
  const groupStatesLoaded = useRef(false);

  useEffect(() => {
    console.log('Sidebar expanded state changed:', expanded);
    onExpandedChange?.(expanded);
  }, [expanded, onExpandedChange]);
  
  // Handle window resize to collapse sidebar on mobile
  const getDefaultGroupStates = (size: typeof screenSize) => {
    switch (size) {
      case 'large':
        return { 'ai-management': true, marketing: true, settings: false, support: false };
      case 'desktop':
        return { 'ai-management': true, marketing: false, settings: false, support: false };
      case 'laptop':
      case 'mobile':
      default:
        return { 'ai-management': false, marketing: false, settings: false, support: false };
    }
  };

  useEffect(() => {
    setMounted(true)

    const handleResize = () => {
      if (typeof window === "undefined") return
      const width = window.innerWidth
      let size: typeof screenSize = 'desktop'
      if (width < 768) size = 'mobile'
      else if (width < 1600) size = 'laptop'
      else if (width < 1920) size = 'desktop'
      else size = 'large'

      setScreenSize(size)

      setExpanded(size === 'desktop' || size === 'large')

      if (!groupStatesLoaded.current) {
        try {
          const saved = localStorage.getItem('sidebarGroupStates')
          if (saved) {
            const parsed = JSON.parse(saved)
            setGroupStates({ ...getDefaultGroupStates(size), ...parsed })
          } else {
            setGroupStates(getDefaultGroupStates(size))
          }
        } catch {
          setGroupStates(getDefaultGroupStates(size))
        } finally {
          groupStatesLoaded.current = true
        }
      }
    }

    const handleClickOutside = (event: MouseEvent) => {
      if (
        typeof window !== "undefined" &&
        window.innerWidth < 768 &&
        sidebarRef.current &&
        !sidebarRef.current.contains(event.target as Node)
      ) {
        setExpanded(prev => (prev ? false : prev))
      }
    }

    handleResize()
    window.addEventListener("resize", handleResize)
    document.addEventListener("mousedown", handleClickOutside)

    return () => {
      window.removeEventListener("resize", handleResize)
      document.removeEventListener("mousedown", handleClickOutside)
    }
  }, [])

  useEffect(() => {
    if (typeof window === "undefined") return
    try {
      localStorage.setItem('sidebarGroupStates', JSON.stringify(groupStates))
    } catch {}
  }, [groupStates])

  // Fix the fetchUserAIs function reference and dependencies
  const fetchUserAIs = React.useCallback(async () => {
    if (!user?.id) return;
    setLoadingAIs(true);
    try {
      const ais = await getAIsForUser(user.id);
      setAIList(ais || []);
      
      // Check vectorstore_ready status for each AI
      const trainingStatus: Record<string, boolean> = {};
      for (const ai of ais || []) {
        const { data } = await supabase
          .from("business_info")
          .select("vectorstore_ready")
          .eq("id", ai.id)
          .single();
        
        // Set to true if vectorstore is not ready (still training)
        trainingStatus[ai.id] = !(data?.vectorstore_ready === true);
      }
      setAiTrainingStatus(trainingStatus);
    } catch (e) {
      setAIList([]);
    } finally {
      setLoadingAIs(false);
    }
  }, [user]);

  // Check for window to handle SSR and for refresh flag in session storage
  useEffect(() => {
    if (typeof window !== "undefined") {
      // Check session storage flag
      const shouldRefreshAIs = sessionStorage.getItem('refresh_ais') === 'true';
      if (shouldRefreshAIs) {
        sessionStorage.removeItem('refresh_ais');
        fetchUserAIs();
      }

      // Add event listener for custom refresh event
      const handleRefreshEvent = () => {
        fetchUserAIs();
      };
      
      window.addEventListener('refreshAIList', handleRefreshEvent);
      
      // Cleanup
      return () => {
        window.removeEventListener('refreshAIList', handleRefreshEvent);
      };
    }
  }, [fetchUserAIs]);
  
  // Fetch AI data when user changes
  useEffect(() => {
    if (user?.id && mounted) {
      fetchUserAIs();
    }
  }, [user, fetchUserAIs, mounted]);
  
  // Setup polling for training status for all AIs in the list
  useEffect(() => {
    if (aiList.length === 0) return;
    
    // Initial check for all AIs
    const checkTrainingStatus = async () => {
      const updatedStatus = {...aiTrainingStatus};
      let hasChanges = false;
      
      for (const ai of aiList) {
        const { data } = await supabase
          .from("business_info")
          .select("vectorstore_ready")
          .eq("id", ai.id)
          .single();
        
        // If vectorstore is ready, update status (false means no longer in training)
        const isStillTraining = !(data?.vectorstore_ready === true);
        if (updatedStatus[ai.id] !== isStillTraining) {
          updatedStatus[ai.id] = isStillTraining;
          hasChanges = true;
        }
      }
      
      if (hasChanges) {
        setAiTrainingStatus(updatedStatus);
      }
    };
    
    // Check initial status
    checkTrainingStatus();
    
    // Set up polling interval to check for training status
    const interval = setInterval(checkTrainingStatus, 10000); // Poll every 10 seconds
    
    return () => clearInterval(interval);
  }, [aiList]);

  if (!mounted) return null

  // Plan-based Add AI gating
  const planLimit = getPlanAILimit(user?.plan);
  const aiCount = aiList.length;
  const canAddAI = !locked && aiCount < planLimit;
  const addAiHref = canAddAI ? "/dashboard/info?new=true" : "/billing/pricing-plans";

  const isGroupExpanded = (groupId: string, fallback?: boolean) => {
    if (groupId in groupStates) return groupStates[groupId]
    return fallback ?? false
  }

  const toggleGroup = (groupId: string, fallback?: boolean) => {
    const isMobile = typeof window !== "undefined" && window.innerWidth < 768
    if ((!expanded && !isHovering) || isMobile) {
      setExpanded(true)
      setIsHovering(false)
    }
    setGroupStates(prev => {
      const current = groupId in prev ? prev[groupId] : fallback ?? false
      return { ...prev, [groupId]: !current }
    })
  }

  return (
    <div
      ref={sidebarRef}
      className={cn(
        "fixed top-0 left-0 z-40 h-screen bg-gradient-to-b from-emerald-900 to-green-700 text-white shadow-lg transition-all duration-300",
        expanded ? "w-[260px]" : (isHovering ? "w-[260px]" : "w-14")
      )}
      onMouseEnter={() => {
        // Only allow hover expansion on large desktops
        if (window.innerWidth >= 1440 && !expanded) {
          setIsHovering(true);
        }
      }}
      onMouseLeave={() => setIsHovering(false)}
>
      {/* Context menu for AI delete, rendered at root level for correct positioning */}
      {contextMenu && (
        <div
          className="fixed z-50 bg-white text-gray-900 rounded shadow-md border p-2 min-w-[120px]"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={e => e.stopPropagation()}
          onMouseLeave={() => setContextMenu(null)}
        >
          <button
            className="w-full text-left px-2 py-1 hover:bg-red-50 hover:text-red-600 rounded"
            onClick={() => {
              setShowDeleteConfirm(contextMenu.ai);
              setContextMenu(null);
            }}
          >Delete</button>
        </div>
      )}

      {/* Delete Confirmation Dialog (root level, not inside AI list) */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
          <div className="bg-white rounded shadow-lg p-6 min-w-[320px] max-w-[90vw]">
            <h2 className="font-bold text-lg mb-2 text-gray-900">Delete AI?</h2>
            <p className="mb-4 text-gray-700">Are you sure you want to delete <b>{showDeleteConfirm.ai_name || 'this AI'}</b> and all its data? This action cannot be undone.</p>
            <div className="flex justify-end gap-2">
              <button
                className="px-4 py-2 rounded bg-gray-200 hover:bg-gray-300 text-gray-800"
                onClick={() => setShowDeleteConfirm(null)}
              >Cancel</button>
              <button
                className="px-4 py-2 rounded bg-red-600 hover:bg-red-700 text-white"
                onClick={async () => {
                  if (!user?.id) return;
                  const ok = await deleteAIAndData(showDeleteConfirm.id, user.id);
                  if (ok) {
                    setAIList(list => list.filter(ai => ai.id !== showDeleteConfirm.id));
                    toast.success('AI and all data deleted');
                  } else {
                    toast.error('Failed to delete AI');
                  }
                  setShowDeleteConfirm(null);
                }}
              >Delete</button>
            </div>
          </div>
        </div>
      )}
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between px-5 py-4 relative">
            <div 
              className={cn(
                "flex items-center transition-opacity duration-200",
                expanded || isHovering ? "opacity-100" : "opacity-60"
              )}
            >
              <div className="mr-3 flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 backdrop-blur-sm">
                <AnimatedLogoSprout size={32} colorScheme="light" />
              </div>
              {(expanded || isHovering) && (
                <Link href="/dashboard" className="flex items-center">
                  <h1 className="text-xl font-bold">growbro.ai</h1>
                </Link>
              )}
            </div>
            
            <button
              type="button"
              className="rounded-full text-white hover:bg-white/10 focus:outline-none p-2 relative z-[100] cursor-pointer"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                console.log('Hamburger clicked! Current expanded:', expanded, 'Setting to:', !expanded);
                setExpanded(!expanded);
                console.log('setExpanded called');
              }}
              onTouchEnd={(e) => {
                e.preventDefault();
                e.stopPropagation();
                console.log('Hamburger touched!');
                setExpanded(!expanded);
              }}
            >
              <span className={expanded ? "transition-transform duration-300" : "rotate-180 transition-transform duration-300"}>
                {expanded ? (
                  <ChevronRight className="h-5 w-5" />
                ) : (
                  <Menu className="h-5 w-5" />
                )}
              </span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-4 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
            <nav className="space-y-2">
              <div className="space-y-1">
                {coreMenuItems.map((item) => {
                  const isActive = pathname === item.path || (pathname.startsWith(item.path + "/") && item.path !== "/");
                  const showTooltip = !expanded && !isHovering;
                  return (
                    <Tooltip key={item.name}>
                      <TooltipTrigger asChild>
                        <Link
                          href={item.path}
                          className={cn(
                            "group relative flex items-center rounded-lg px-3 py-2 text-sm transition-all duration-200",
                            isActive
                              ? "bg-white/15 text-white ring-1 ring-white/25 shadow-[0_12px_28px_-16px_rgba(16,185,129,0.65)]"
                              : "text-emerald-100 hover:bg-white/10 hover:ring-1 hover:ring-white/10",
                            !expanded && !isHovering && "justify-center"
                          )}
                        >
                          {isActive && (
                            <motion.span
                              layoutId="sidebarActiveIndicator"
                              className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-4 h-8 w-1.5 rounded-full bg-emerald-200/90 shadow-[0_0_14px_rgba(16,185,129,0.7)]"
                              transition={{ type: "spring", stiffness: 500, damping: 30 }}
                            />
                          )}
                          <span className="flex items-center">
                            {item.icon}
                          </span>
                          {(expanded || isHovering) && (
                            <span className="ml-3 flex-1 truncate">{item.name}</span>
                          )}
                        </Link>
                      </TooltipTrigger>
                      {showTooltip && (
                        <TooltipContent side="right" className="border-none bg-gray-900 text-white">
                          {item.name}
                        </TooltipContent>
                      )}
                    </Tooltip>
                  )
                })}
              </div>

              {sidebarGroups.map((group) => {
                const expandedGroup = isGroupExpanded(group.id, group.defaultExpanded)
                const showTooltip = !expanded && !isHovering

                return (
                  <div key={group.id} className="space-y-1">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          onClick={() => toggleGroup(group.id, group.defaultExpanded)}
                          className={cn(
                            "flex w-full items-center rounded-lg px-3 py-2 text-xs uppercase tracking-wide text-white/70 hover:text-white/90 transition-colors",
                            (expanded || isHovering) ? "justify-between" : "justify-center"
                          )}
                        >
                          <span className="flex items-center gap-2">
                            <span>{group.icon}</span>
                            {(expanded || isHovering) && <span>{group.label}</span>}
                          </span>
                          {(expanded || isHovering) && (
                            <ChevronRight
                              className={cn(
                                "h-3 w-3 transition-transform",
                                expandedGroup && "rotate-90"
                              )}
                            />
                          )}
                        </button>
                      </TooltipTrigger>
                      {showTooltip && (
                        <TooltipContent side="right" className="border-none bg-gray-900 text-white">
                          {group.label}
                        </TooltipContent>
                      )}
                    </Tooltip>

                    <AnimatePresence initial={false}>
                      {(expandedGroup && (expanded || isHovering)) && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.2 }}
                          className="ml-3 space-y-1 overflow-hidden"
                        >
                          {group.includeManageAISection && (
                            <div className="rounded-lg bg-white/10 px-3 py-3 text-sm text-green-50">
                              <div className="flex items-center text-xs uppercase tracking-wide text-white/70">
                                <MessageSquare className="mr-2 h-4 w-4" />
                                Manage AI
                              </div>
                              <div className="mt-2 space-y-1.5">
                                <div className="text-xs text-emerald-100">All AIs</div>
                                {loadingAIs ? (
                                  <div className="text-xs text-gray-200">Loading...</div>
                                ) : aiList.length === 0 ? (
                                  <div className="text-xs text-gray-200">No AIs found</div>
                                ) : (
                                  aiList.map(ai => (
                                    <div
                                      key={ai.id}
                                      onContextMenu={e => {
                                        e.preventDefault();
                                        setContextMenu({ x: e.clientX, y: e.clientY, ai });
                                      }}
                                      className="relative"
                                    >
                                      <Link
                                        href={`/dashboard/info?aiId=${ai.id}`}
                                        className="flex items-center rounded-md px-2 py-2 text-xs text-emerald-50 hover:bg-white/15"
                                      >
                                        <div className="relative mr-2">
                                          <div className="h-6 w-6 rounded-full bg-gradient-to-br from-emerald-400 to-green-600 flex items-center justify-center ring-1 ring-white/20">
                                            <Bot className="h-3.5 w-3.5 text-white" />
                                          </div>
                                          <span
                                            className={cn(
                                              "absolute -bottom-0 -right-0 h-2.5 w-2.5 rounded-full ring-2 ring-emerald-900",
                                              aiTrainingStatus[ai.id] ? "bg-amber-400 animate-pulse" : "bg-emerald-400"
                                            )}
                                            aria-hidden="true"
                                          />
                                        </div>
                                        <span className="flex-1 truncate">{ai.ai_name || "Untitled AI"}</span>
                                        <div className="ml-2">
                                          {aiTrainingStatus[ai.id] ? (
                                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 text-amber-100 border border-amber-400/20 px-2 py-0.5 text-[10px]">
                                              <Loader2 className="h-3 w-3 animate-spin" />
                                              Training
                                            </span>
                                          ) : (
                                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 text-emerald-100 border border-emerald-400/20 px-2 py-0.5 text-[10px]">
                                              <span className="h-2 w-2 rounded-full bg-emerald-400" />
                                              Ready
                                            </span>
                                          )}
                                        </div>
                                      </Link>
                                    </div>
                                  ))
                                )}
                                <div>
                                  <Button
                                    asChild
                                    variant="secondary"
                                    className={cn(
                                      "w-full justify-center bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm text-sm",
                                      !canAddAI && "bg-emerald-700/30 hover:bg-emerald-700/40 text-emerald-100",
                                    )}
                                  >
                                    <Link
                                      href={addAiHref}
                                      tabIndex={0}
                                      aria-disabled={canAddAI ? undefined : "true"}
                                    >
                                      {canAddAI ? (
                                        <span className="inline-flex items-center"><PlusCircle className="h-4 w-4 mr-2" />Add AI</span>
                                      ) : (
                                        <span className="inline-flex items-center"><CreditCard className="h-4 w-4 mr-2" />Upgrade to add more</span>
                                      )}
                                    </Link>
                                  </Button>
                                  <div className="mt-1 text-[11px] text-white/70">
                                    {aiCount} of {planLimit} agents used
                                  </div>
                                </div>
                              </div>
                            </div>
                          )}

                          {group.items?.map((item) => {
                            const isBilling = item.name === "Billing"
                            const isDisabled = locked && !item.lockedExempt && !isBilling
                            const isActive = pathname === item.path || (pathname.startsWith(item.path + "/") && item.path !== "/")

                            return (
                              <Tooltip key={item.name}>
                                <TooltipTrigger asChild>
                                  <Link
                                    href={item.path}
                                    tabIndex={isDisabled ? -1 : 0}
                                    className={cn(
                                      "group relative flex items-center rounded-md px-3 py-2 text-sm transition-all duration-200",
                                      isActive
                                        ? "bg-white/12 text-white ring-1 ring-white/25 shadow-[0_8px_20px_-16px_rgba(16,185,129,0.6)]"
                                        : "text-emerald-100 hover:bg-white/10",
                                      isDisabled && "opacity-50 pointer-events-none select-none cursor-not-allowed"
                                    )}
                                    aria-disabled={isDisabled ? "true" : undefined}
                                  >
                                    {isActive && (
                                      <motion.span
                                        layoutId="sidebarActiveIndicator"
                                        className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-3.5 h-7 w-1.5 rounded-full bg-emerald-200/90 shadow-[0_0_12px_rgba(16,185,129,0.65)]"
                                        transition={{ type: "spring", stiffness: 500, damping: 30 }}
                                      />
                                    )}
                                    <span className="flex items-center gap-3">
                                      {item.icon}
                                      <span className="truncate">{item.name}</span>
                                    </span>
                                  </Link>
                                </TooltipTrigger>
                                {showTooltip && (
                                  <TooltipContent side="right" className="border-none bg-gray-900 text-white">
                                    {item.name}
                                  </TooltipContent>
                                )}
                              </Tooltip>
                            )
                          })}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )
              })}
            </nav>
          </div>

          {/* User info section at the bottom */}
          <div className="mt-auto px-4 py-3 border-t border-white/10">
            <div className={cn(
              "flex items-center rounded-lg p-2 hover:bg-white/10",
              !expanded && !isHovering && "justify-center"
            )}>
              {loadingUserContext ? (
                <div className="text-xs text-gray-300">Loading...</div>
              ) : user ? (
                <>
                  <Avatar className="h-9 w-9 ring-2 ring-white/20">
                    {user.avatar_url ? (
                      <AvatarImage src={user.avatar_url} alt={user.name} />
                    ) : (
                      <AvatarFallback className="bg-white/10 text-white">
                        {user.name?.[0]?.toUpperCase() || "U"}
                      </AvatarFallback>
                    )}
                  </Avatar>
                  {(expanded || isHovering) && (
                    <div className="ml-3 overflow-hidden">
                      <p className="text-sm font-medium leading-tight">{user.name}</p>
                      <p className="truncate text-xs text-gray-300">{user.email}</p>
                      <p className="truncate text-xs text-green-200">{user.plan?.toUpperCase()}</p>
                    </div>
                  )}
                </>
              ) : (
                <div className="text-xs text-red-300">No user found</div>
              )}
            </div>
          </div>
        </div>
    </div>
  )
}
