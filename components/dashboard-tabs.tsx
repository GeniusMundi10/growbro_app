"use client"

import Link from "next/link"
import { motion } from "framer-motion"
import { cn } from "@/lib/utils"
import { useSearchParams } from "next/navigation"
import {
  Info,
  Briefcase,
  MessageSquareHeart,
  Files,
  Globe,
  Mic,
  Image as ImageIcon,
  Link as LinkIcon,
  MousePointerClick
} from "lucide-react"

interface DashboardTabsProps {
  activeTab: string
}

const tabs = [
  { id: "info", label: "Overview", icon: Info },
  { id: "services", label: "Services", icon: Briefcase },
  { id: "greetings", label: "Greetings", icon: MessageSquareHeart },
  { id: "files", label: "Knowledge Base", icon: Files },
  { id: "websites", label: "Websites", icon: Globe },
  { id: "lead-capture", label: "Leads", icon: MousePointerClick },
  { id: "resource-links", label: "Links", icon: LinkIcon },
  { id: "photo", label: "Vision", icon: ImageIcon },
  { id: "voice", label: "Voice", icon: Mic },
]

export default function DashboardTabs({ activeTab }: DashboardTabsProps) {
  const searchParams = useSearchParams();
  const aiId = searchParams.get('aiId');

  return (
    <div className="relative mb-8">
      {/* Glassmorphic container */}
      <div className="relative rounded-2xl bg-white/40 backdrop-blur-xl border border-white/50 p-2 shadow-xl shadow-emerald-900/5">
        <div className="flex overflow-x-auto scrollbar-hide gap-2 p-1">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id
            const href = aiId ? `/dashboard/${tab.id}?aiId=${aiId}` : `/dashboard/${tab.id}`;
            const Icon = tab.icon

            return (
              <Link
                key={tab.id}
                href={href}
                className={cn(
                  "relative flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all duration-300 outline-none select-none min-w-max",
                  isActive
                    ? "text-white shadow-lg shadow-emerald-500/25"
                    : "text-slate-600 hover:text-emerald-700 hover:bg-white/50"
                )}
              >
                {isActive && (
                  <motion.div
                    layoutId="active-tab-bg"
                    className="absolute inset-0 bg-gradient-to-r from-emerald-600 to-green-500 rounded-xl"
                    initial={false}
                    transition={{ type: "spring", stiffness: 400, damping: 30 }}
                  />
                )}

                <span className="relative z-10 flex items-center gap-2">
                  <Icon className={cn("w-4 h-4", isActive ? "text-emerald-50" : "text-slate-400 group-hover:text-emerald-600")} />
                  {tab.label}
                </span>
              </Link>
            )
          })}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between px-2">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
          <div className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
          <span>Auto-saving changes</span>
        </div>
        <div className="text-xs text-slate-400 font-medium">
          Manage AI Assistant
        </div>
      </div>
    </div>
  )
}
