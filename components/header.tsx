"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { motion, AnimatePresence } from "framer-motion"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { useRouter } from "next/navigation"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Search,
  Settings,
  User,
  Calendar,
  CheckCircle,
  Clock,
  Menu,
  LogOut,
  Bell,
} from "lucide-react"
import { signOut } from "@/lib/auth"
import { useUser } from "@/context/UserContext"
import { useNotifications } from "@/context/NotificationContext"
import { ModeToggle } from "@/components/mode-toggle"

interface HeaderProps {
  title: string
  description?: string
  showTitleInHeader?: boolean
}

export default function Header({ title, description, showTitleInHeader = true }: HeaderProps) {
  const router = useRouter();
  const [searchOpen, setSearchOpen] = useState(false)
  const { notifications, markAllRead, markAsRead } = useNotifications();
  const [activeTab, setActiveTab] = useState<'all' | 'unread'>('unread');

  const filteredNotifications = activeTab === 'all'
    ? notifications
    : notifications.filter(n => n.unread);

  const { user, loading: loadingUser } = useUser();

  const userFullName = "GrowBro User"
  const userInitials = "GB"

  const unreadCount = notifications.filter(n => n.unread).length
  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    const checkIsMobile = () => {
      setIsMobile(window.innerWidth < 768)
    }
    checkIsMobile()
    window.addEventListener('resize', checkIsMobile)
    return () => window.removeEventListener('resize', checkIsMobile)
  }, [])


  return (
    <>
      <motion.header
        className="sticky top-0 z-30 w-full border-b bg-background/95 backdrop-blur-sm shadow-sm"
        initial={{ y: -10, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.3 }}
      >
        <div className="container mx-auto flex h-16 items-center justify-between px-4">
          <div className="flex items-center gap-4">
            {isMobile && (
              <Button
                variant="ghost"
                size="icon"
                className="md:hidden mr-2 text-slate-600"
                onClick={() => {
                  // This is just a placeholder for mobile menu toggle
                  // The actual toggle is handled in the sidebar component
                }}
              >
                <Menu className="h-5 w-5" />
              </Button>
            )}
            {showTitleInHeader && (
              <h1 className="text-xl font-bold text-slate-800 flex items-center">
                {title}
                {title === "Dashboard" && user && (
                  <Badge
                    variant="outline"
                    className="ml-3 bg-emerald-50 text-emerald-700 border-emerald-200 text-xs font-normal"
                  >
                    {user.plan ? `${user.plan.charAt(0).toUpperCase() + user.plan.slice(1)} Plan` : "Plan"}
                  </Badge>
                )}
              </h1>
            )}
          </div>

          <div className="flex items-center gap-3">
            {/* Search Bar */}
            <div className="relative">
              <AnimatePresence>
                {searchOpen ? (
                  <motion.div
                    initial={{ width: 40, opacity: 0 }}
                    animate={{ width: 250, opacity: 1 }}
                    exit={{ width: 40, opacity: 0 }}
                    transition={{ type: "spring", stiffness: 500, damping: 30 }}
                    className="relative"
                  >
                    <input
                      type="text"
                      placeholder="Search..."
                      className="h-10 w-full rounded-full border border-gray-300 bg-gray-50 pl-10 pr-4 text-sm focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      autoFocus
                      onBlur={() => setSearchOpen(false)}
                    />
                    <Search
                      className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
                    />
                  </motion.div>
                ) : (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="rounded-full text-slate-500 hover:bg-slate-100"
                    onClick={() => setSearchOpen((open) => !open)}
                  >
                    <Search className="h-5 w-5" />
                  </Button>
                )}
              </AnimatePresence>
            </div>

            {/* Mode Toggle */}
            <ModeToggle />

            {/* Notifications */}
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="ghost" className="relative rounded-full p-2 h-10 w-10 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors" aria-label="Open notifications">
                  <Bell className="h-5 w-5 text-slate-600 dark:text-slate-300" />
                  {unreadCount > 0 && (
                    <span className="absolute top-2 right-2 flex h-2.5 w-2.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500 border-2 border-white dark:border-background"></span>
                    </span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-[380px] p-0 overflow-hidden border border-slate-200 dark:border-slate-800 shadow-xl rounded-xl bg-white dark:bg-slate-950">
                <div className="flex flex-col h-[500px]">
                  {/* Header */}
                  <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-white dark:bg-slate-950 sticky top-0 z-10">
                    <h4 className="font-semibold text-base text-slate-900 dark:text-slate-100">Notifications</h4>
                    {unreadCount > 0 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 text-xs font-medium text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 px-2"
                        onClick={markAllRead}
                      >
                        Mark all as read
                      </Button>
                    )}
                  </div>

                  {/* Tabs */}
                  <div className="px-2 pt-2 bg-slate-50/50 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex gap-1">
                      <button
                        onClick={() => setActiveTab('all')}
                        className={`flex-1 pb-2 text-sm font-medium border-b-2 transition-colors ${activeTab === 'all'
                          ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400'
                          : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
                          }`}
                      >
                        All
                      </button>
                      <button
                        onClick={() => setActiveTab('unread')}
                        className={`flex-1 pb-2 text-sm font-medium border-b-2 transition-colors ${activeTab === 'unread'
                          ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400'
                          : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
                          }`}
                      >
                        Unread {unreadCount > 0 && `(${unreadCount})`}
                      </button>
                    </div>
                  </div>

                  {/* List */}
                  <div className="flex-1 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-200 dark:scrollbar-thumb-slate-700">
                    {filteredNotifications.length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center p-8 text-center text-slate-500 dark:text-slate-400">
                        <div className="bg-slate-50 dark:bg-slate-900 p-4 rounded-full mb-4">
                          <Bell className="h-8 w-8 text-slate-300 dark:text-slate-600" />
                        </div>
                        <p className="font-medium text-slate-900 dark:text-slate-200">All caught up!</p>
                        <p className="text-sm mt-1">No notifications to show here.</p>
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-50 dark:divide-slate-800/50">
                        {filteredNotifications.map((notification) => (
                          <div
                            key={notification.id}
                            className={`group relative flex items-start gap-3 p-4 transition-all hover:bg-slate-50 dark:hover:bg-slate-800/50 ${notification.unread ? 'bg-emerald-50/30 dark:bg-emerald-900/10' : 'bg-white dark:bg-slate-950'
                              }`}
                          >
                            {/* Unread Indicator */}
                            <div className="mt-2">
                              {notification.unread ? (
                                <div className="h-2.5 w-2.5 rounded-full bg-emerald-500 ring-4 ring-emerald-50 dark:ring-emerald-900/20"></div>
                              ) : (
                                <div className="h-2.5 w-2.5 rounded-full bg-slate-200 dark:bg-slate-700"></div>
                              )}
                            </div>

                            {/* Content - Clickable for navigation */}
                            <div
                              className="flex-1 min-w-0 cursor-pointer"
                              onClick={() => {
                                // 1. Mark as read immediately (User request)
                                markAsRead(notification.id);

                                // 2. Navigate based on link or fallback
                                if (notification.link) {
                                  router.push(notification.link);
                                } else if (notification.conversation_id) {
                                  router.push(`/chat-history?chatId=${notification.conversation_id}`);
                                }
                              }}
                            >
                              <div className="flex items-baseline justify-between gap-2">
                                <p className={`truncate text-sm ${notification.unread ? 'font-semibold text-slate-900 dark:text-slate-100' : 'font-medium text-slate-700 dark:text-slate-300'}`}>
                                  {notification.customer_name || 'GrowBro User'}
                                </p>
                                <span className="text-[10px] text-slate-400 whitespace-nowrap flex-shrink-0">
                                  {notification.time}
                                </span>
                              </div>
                              <p className={`text-sm mt-0.5 line-clamp-2 ${notification.unread ? 'text-slate-800 dark:text-slate-200' : 'text-slate-500 dark:text-slate-400'}`}>
                                {notification.content.split(':').slice(1).join(':').trim() || notification.content}
                              </p>
                            </div>

                            {/* Action - Explicit Mark Read */}
                            {notification.unread && (
                              <div className="opacity-0 group-hover:opacity-100 transition-opacity absolute right-2 top-1/2 -translate-y-1/2 bg-white dark:bg-slate-950 shadow-sm rounded-full">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 rounded-full text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20"
                                  title="Mark as read"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    markAsRead(notification.id, notification.conversation_id);
                                  }}
                                >
                                  <CheckCircle className="h-4 w-4" />
                                </Button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </PopoverContent>
            </Popover>

            {/* User Menu */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="relative h-8 w-8 rounded-full overflow-hidden border border-slate-200">
                  <Avatar className="h-8 w-8">
                    {user && user.avatar_url ? (
                      <AvatarImage src={user.avatar_url} alt={user.name} />
                    ) : (
                      <AvatarFallback className="bg-emerald-50 text-emerald-700">
                        {user && user.name ? user.name.split(" ").map((n: string) => n[0]).join("") : "U"}
                      </AvatarFallback>
                    )}
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64 mt-1 p-0 overflow-hidden border-none shadow-lg rounded-xl">
                <div className="bg-gradient-to-r from-emerald-700 to-green-600 dark:from-emerald-600 dark:to-green-500 p-4 text-white">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-10 w-10 border-2 border-white/20">
                      {user && user.avatar_url ? (
                        <AvatarImage src={user.avatar_url} alt={user.name} />
                      ) : (
                        <AvatarFallback className="bg-white/10 text-white">
                          {user && user.name ? user.name.split(" ").map((n: string) => n[0]).join("") : "U"}
                        </AvatarFallback>
                      )}
                    </Avatar>
                    <div>
                      <p className="font-medium">{user ? user.name : "Loading..."}</p>
                      <p className="text-xs text-emerald-100 break-all">{user ? user.email : ""}</p>
                    </div>
                  </div>
                </div>

                <div className="p-2">
                  <Link href="/account" passHref legacyBehavior>
                    <DropdownMenuItem asChild className="rounded-lg cursor-pointer">
                      <a className="flex items-center w-full">
                        <User className="mr-2 h-4 w-4 text-slate-500" />
                        <span>My Profile</span>
                      </a>
                    </DropdownMenuItem>
                  </Link>
                  <Link href="/account/settings" passHref legacyBehavior>
                    <DropdownMenuItem asChild className="rounded-lg cursor-pointer">
                      <a className="flex items-center w-full">
                        <Settings className="mr-2 h-4 w-4 text-slate-500" />
                        <span>Account Settings</span>
                      </a>
                    </DropdownMenuItem>
                  </Link>
                </div>

                <div className="p-2 pt-0">
                  <Link href="/billing/pricing-plans" passHref legacyBehavior>
                    <Button
                      asChild
                      variant="ghost"
                      className="w-full justify-start rounded-lg py-2 text-sm font-medium text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700"
                    >
                      <a>Upgrade to Pro</a>
                    </Button>
                  </Link>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="rounded-lg cursor-pointer text-red-600 hover:text-red-700 hover:bg-red-50"
                    onClick={async () => {
                      try {
                        await signOut();
                        router.push("/login");
                      } catch (error) {
                        console.error("Error signing out:", error);
                      }
                    }}
                  >
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>Sign Out</span>
                  </DropdownMenuItem>
                </div>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </motion.header>

      {/* Smooth Enhanced Page Title Section */}
      {!showTitleInHeader && (
        <motion.div
          className="bg-gradient-to-b from-white via-slate-50/30 to-white dark:from-background dark:via-background/50 dark:to-background relative"
          initial={{ y: -10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.4, delay: 0.1 }}
        >
          {/* Subtle gradient overlay for smooth transition */}
          <div className="absolute inset-0 bg-gradient-to-r from-blue-50/20 via-transparent to-purple-50/20"></div>

          <div className="container mx-auto px-4 py-10 relative">
            <div className="max-w-4xl mx-auto text-center">
              <motion.h1
                className="text-4xl font-light text-slate-800 mb-3 tracking-tight"
                initial={{ y: 10, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.5, delay: 0.2 }}
              >
                {title}
              </motion.h1>
              {description && (
                <motion.p
                  className="text-slate-600 text-lg leading-relaxed font-light max-w-2xl mx-auto"
                  initial={{ y: 10, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: 0.5, delay: 0.3 }}
                >
                  {description}
                </motion.p>
              )}
            </div>
          </div>

          {/* Smooth bottom fade */}
          <div className="absolute bottom-0 left-0 right-0 h-6 bg-gradient-to-b from-transparent to-white"></div>
        </motion.div>
      )}
    </>)
}
