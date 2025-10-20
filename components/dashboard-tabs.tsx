"use client"

import Link from "next/link"
import { motion } from "framer-motion"
import { cn } from "@/lib/utils"
import { useSearchParams } from "next/navigation"

interface DashboardTabsProps {
  activeTab: string
}

const tabs = [
  { id: "info", label: "INFO" },
  { id: "lead-capture", label: "LEAD CAPTURE" },
  { id: "photo", label: "PHOTO" },
  { id: "voice", label: "VOICE" },
  { id: "websites", label: "WEBSITES" },
  { id: "files", label: "FILES" },
  { id: "resource-links", label: "RESOURCE LINKS" },
  { id: "greetings", label: "GREETINGS" },
  { id: "services", label: "SERVICES" },
]

export default function DashboardTabs({ activeTab }: DashboardTabsProps) {
  const searchParams = useSearchParams();
  const aiId = searchParams.get('aiId');
  return (
    <div className="relative mb-4 sm:mb-6">
      <div className="flex overflow-x-auto scrollbar-hide gap-1 sm:gap-1.5 rounded-lg border bg-white p-1 sm:p-1.5 shadow-sm">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id
          const href = aiId ? `/dashboard/${tab.id}?aiId=${aiId}` : `/dashboard/${tab.id}`;
          return (
            <Link
              key={tab.id}
              href={href}
              className={cn(
                "relative inline-flex min-w-max items-center whitespace-nowrap px-3 py-2 sm:px-4 sm:py-2.5 text-[10px] sm:text-xs font-medium transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
                "rounded-md touch-manipulation"
              )}
            >
              {isActive && (
                <motion.div
                  className="absolute inset-0 bg-gradient-to-r from-emerald-500 to-green-500 rounded-md"
                  layoutId="active-tab"
                  transition={{ type: "spring", stiffness: 300, damping: 30 }}
                />
              )}
              <span className={cn(
                "relative z-10 transition-colors leading-tight",
                isActive ? "text-white font-bold" : "text-slate-600 hover:text-slate-900"
              )}>
                {tab.label}
              </span>
            </Link>
          )
        })}
      </div>
      
      <div className="mt-2 sm:mt-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-1.5 sm:gap-0">
        <div className="text-[10px] sm:text-xs text-slate-500 italic ml-2">
          Configure your AI assistant settings
        </div>
        <div className="text-[10px] sm:text-xs text-slate-500 ml-2 sm:ml-0 sm:mr-2 flex items-center">
          <span className="inline-flex h-1.5 w-1.5 sm:h-2 sm:w-2 rounded-full bg-green-500 animate-pulse mr-1"></span>
          All changes save automatically
        </div>
      </div>
    </div>
  )
}
