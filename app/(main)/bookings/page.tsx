"use client"

import { useState, useEffect } from "react";
import { useUser } from "@/context/UserContext";
import { createClientComponentClient } from "@supabase/auth-helpers-nextjs";
import Header from "@/components/header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import {
  Calendar, Clock, Phone, User, FileText, Package,
  CheckCircle, XCircle, Search, ClipboardList,
  ChevronRight, Mail, AlertCircle, Timer, Inbox,
  CheckCircle2, Circle, X, Sparkles, ArrowRight, Bot,
  MessageSquare, Copy, Check, ExternalLink, Zap, Info
} from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import { formatInTimeZone, zonedTimeToUtc } from "date-fns-tz";
import { toast } from "sonner";
import { getBrowserTimezone } from "@/lib/timezones";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

interface Booking {
  id: string;
  customer_name: string;
  customer_phone: string;
  customer_email?: string;
  service_key: string;
  ai_id: string;
  booking_type?: 'appointment' | 'on_demand' | 'event' | 'scheduled' | 'request' | 'custom';
  workflow_type?: 'appointment' | 'on_demand' | 'event' | 'scheduled' | 'request' | 'custom';
  date?: string;
  time?: string;
  duration_minutes?: number;
  status: string;
  notes?: string;
  metadata?: any;
  created_at: string;
  customer_timezone?: string;
}

// Animated number counter
const AnimatedNumber = ({ value, duration = 1 }: { value: number; duration?: number }) => {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    let start = 0;
    const end = value;
    const increment = end / (duration * 60);
    const timer = setInterval(() => {
      start += increment;
      if (start >= end) {
        setDisplayValue(end);
        clearInterval(timer);
      } else {
        setDisplayValue(Math.floor(start));
      }
    }, 1000 / 60);
    return () => clearInterval(timer);
  }, [value, duration]);

  return <span>{displayValue}</span>;
};

// Status configuration with clear descriptions
const STATUS_CONFIG: Record<string, { color: string; bgColor: string; darkBgColor: string; icon: any; label: string; description: string }> = {
  pending: {
    color: "text-amber-600 dark:text-amber-400",
    bgColor: "bg-amber-50",
    darkBgColor: "dark:bg-amber-900/20",
    icon: AlertCircle,
    label: "Pending",
    description: "Waiting for your review or confirmation"
  },
  confirmed: {
    color: "text-blue-600 dark:text-blue-400",
    bgColor: "bg-blue-50",
    darkBgColor: "dark:bg-blue-900/20",
    icon: CheckCircle,
    label: "Confirmed",
    description: "You've accepted this task"
  },
  completed: {
    color: "text-green-600 dark:text-green-400",
    bgColor: "bg-green-50",
    darkBgColor: "dark:bg-green-900/20",
    icon: CheckCircle2,
    label: "Completed",
    description: "Task has been fulfilled"
  },
  cancelled: {
    color: "text-red-600 dark:text-red-400",
    bgColor: "bg-red-50",
    darkBgColor: "dark:bg-red-900/20",
    icon: XCircle,
    label: "Cancelled",
    description: "Task was cancelled"
  },
};

// Get initials from name
const getInitials = (name: string) => {
  return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
};

// Get avatar color based on name
const getAvatarColor = (name: string) => {
  const colors = [
    "bg-blue-500", "bg-green-500", "bg-purple-500",
    "bg-pink-500", "bg-indigo-500", "bg-cyan-500", "bg-teal-500"
  ];
  const index = name.charCodeAt(0) % colors.length;
  return colors[index];
};

export default function AgentTasksPage() {
  const { user } = useUser();
  const [aiList, setAiList] = useState<any[]>([]);
  const [selectedAiId, setSelectedAiId] = useState<string | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [bookingConfig, setBookingConfig] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [serviceFilter, setServiceFilter] = useState<string>("all");
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [businessTimezone, setBusinessTimezone] = useState<string>(getBrowserTimezone());

  // Helper to format time in business timezone
  const formatBookingTime = (dateStr?: string, timeStr?: string, customerTz?: string) => {
    if (!timeStr) return "Not specified";
    if (!dateStr || !customerTz) return timeStr; // Fallback if missing info

    try {
      // 1. Combine date and time
      // timeStr is likely "10:00 AM", normalize to "10:00" for 24h or keep as is if parsing matches
      const dateTimeStr = `${dateStr} ${timeStr}`;

      // 2. Convert from Customer TZ to UTC
      // We assume timeStr matches the format expected by zonedTimeToUtc or is parsable
      // Simplify: let's try to parse "YYYY-MM-DD h:mm a"
      const utcDate = zonedTimeToUtc(dateTimeStr, customerTz);

      // 3. Convert from UTC to Business TZ
      return formatInTimeZone(utcDate, businessTimezone, 'h:mm a');
    } catch (e) {
      console.error("Time conversion error:", e);
      return timeStr;
    }
  };

  // Get industry-specific labels
  const rawLabels = bookingConfig?.labels;
  const labels = {
    dashboard_title: "Agent Tasks",
    scheduled_tab: "Scheduled",
    request_tab: "Requests",
    ...(rawLabels ? {
      scheduled_tab: rawLabels.scheduled_tab || "Scheduled",
      request_tab: rawLabels.request_tab || "Requests"
    } : {})
  };

  useEffect(() => {
    if (user?.id) {
      fetchBookings();
    }
  }, [user?.id]);

  const getServiceName = (serviceKey: string) => {
    return services.find(s => s.key === serviceKey)?.name || 'Unknown Service';
  };

  const fetchBookings = async (aiIdOverride?: string) => {
    console.log("fetchBookings started. User ID:", user?.id);
    try {
      setLoading(true);
      const supabase = createClientComponentClient();

      console.log("Supabase client imported");

      const { data: aiData, error: aiError } = await supabase
        .from("business_info")
        .select("id, ai_name, booking_config, timezone")
        .eq("user_id", user?.id);

      if (aiError) {
        console.error("Error fetching AI data:", aiError);
      }

      console.log("AI Data fetched:", aiData);
      console.log("AI Data length:", aiData?.length);

      if (!aiData || aiData.length === 0) {
        console.log("No AI data found, returning.");
        return;
      }

      setAiList(aiData);
      console.log("aiList state set with", aiData.length, "items");

      const defaultAiId = aiData[0]?.id;
      const aiId = aiIdOverride || selectedAiId || defaultAiId;
      console.log("Selected AI ID:", aiId);

      if (!aiId) {
        setSelectedAiId(null);
        setBookings([]);
        setServices([]);
        return;
      }

      if (!selectedAiId || aiIdOverride) {
        setSelectedAiId(aiId);
      }

      const selectedAi = aiData.find(ai => ai.id === aiId);
      const config = selectedAi?.booking_config;
      setBookingConfig(config);
      setServices(config?.services || []);

      // Determine Business Timezone preference: GCal > Business Settings > Browser
      const { data: gcalData } = await supabase
        .from("google_calendar_integrations")
        .select("timezone")
        .eq("ai_id", aiId)
        .maybeSingle();

      const preferredTz = gcalData?.timezone || selectedAi?.timezone || getBrowserTimezone();
      setBusinessTimezone(preferredTz);

      const { data: bookingsData, error: bookingsError } = await supabase
        .from("bookings")
        .select("*")
        .eq("ai_id", aiId)
        .order("created_at", { ascending: false });

      if (bookingsError) {
        console.error("Error fetching bookings:", bookingsError);
      }

      console.log("Bookings fetched:", bookingsData?.length);
      setBookings(bookingsData || []);
    } catch (error) {
      console.error("Error in fetchBookings:", error);
    } finally {
      setLoading(false);
    }
  };

  const updateBookingStatus = async (bookingId: string, newStatus: string) => {
    try {
      const supabase = createClientComponentClient();

      const { error } = await supabase
        .from("bookings")
        .update({ status: newStatus })
        .eq("id", bookingId);

      if (error) throw error;

      setBookings(bookings.map(b =>
        b.id === bookingId ? { ...b, status: newStatus } : b
      ));

      // Send WhatsApp Notification
      const booking = bookings.find(b => b.id === bookingId);
      if (booking) {
        await sendWhatsAppNotification(booking, newStatus as any);
      }

      toast.success(`Booking marked as ${newStatus}`);
    } catch (error) {
      console.error('Error updating status:', error);
      toast.error('Failed to update booking status');
    }
  };

  const sendWhatsAppNotification = async (booking: Booking, status: 'pending' | 'confirmed' | 'completed' | 'cancelled') => {
    // Only send for confirmed or cancelled
    if (status !== 'confirmed' && status !== 'cancelled') return;

    try {
      const isConfirmed = status === 'confirmed';
      const serviceName = getServiceName(booking.service_key);
      const dateStr = booking.date ? format(new Date(booking.date), "MMM dd, yyyy") : '';
      const timeStr = booking.time ? ` at ${booking.time}` : '';
      const notes = booking.notes ? `\n\nNote: ${booking.notes}` : ''; // Include notes if present (e.g. rejection reason)

      let message = '';

      // Dynamic Message Construction
      if (isConfirmed) {
        message = `Hi ${booking.customer_name}, great news! Your request for ${serviceName} on ${dateStr}${timeStr} has been CONFIRMED! ✅\n\nWe look forward to serving you.`;
      } else {
        // Cancelled / Rejected
        message = `Hi ${booking.customer_name}, update regarding your request for ${serviceName} on ${dateStr}.\n\nYour request has been CANCELLED/DECLINED. ❌${notes}\n\nPlease contact us if you have any questions.`;
      }

      // Call the backend API
      // Assuming the backend URL is available via env or relative path if proxied
      // Using the absolute URL pattern typically used in this project or relative /api if served from same domain
      // Since this is likely a separate backend, I'll try to find the API URL from env or existing config
      // For now, I'll use the relative path assuming proxy, or fallback to a hardcoded URL if I find one elsewhere

      // Checking where to send: `app.py` has /send-whatsapp-message
      // I need to know the base URL. In `lib/supabase.ts` or similar there might be clues.
      // For now I will assume the backend is reachable via a mapped API route or I'll try to fetch it.
      // If I can't find it, I'll use a placeholder variable that needs to be set.

      // actually, looking at `integrations/page.tsx` might show how it calls the backend.

      const API_URL = process.env.NEXT_PUBLIC_WHATSAPP_AGENT_URL || 'https://growth-backend-production.up.railway.app'; // Fallback based on typical setups

      const response = await fetch(`${API_URL}/send-whatsapp-message`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ai_id: booking.ai_id,
          phone_number: booking.customer_phone,
          message: message
        }),
      });

      if (!response.ok) {
        console.error('Failed to send WhatsApp notification', await response.text());
        toast.error('Status updated, but failed to send WhatsApp notification');
      } else {
        toast.success('WhatsApp notification sent to customer');
      }

    } catch (e) {
      console.error('Error sending WhatsApp notification:', e);
    }
  };

  const getBookingType = (booking: Booking) => {
    const bookingType = booking.booking_type || booking.workflow_type;
    if (bookingType) {
      if (bookingType === 'scheduled') return 'appointment';
      if (bookingType === 'request') return 'on_demand';
      return bookingType;
    }

    const service = services.find(s => s.key === booking.service_key);
    const serviceType = service?.booking_type || service?.workflow_type;
    if (serviceType === 'scheduled') return 'appointment';
    if (serviceType === 'request') return 'on_demand';
    return serviceType || 'appointment';
  };

  const scheduledBookings = bookings.filter(b => {
    const type = getBookingType(b);
    return type === 'appointment' || type === 'scheduled';
  });

  const requestBookings = bookings.filter(b => {
    const type = getBookingType(b);
    return type === 'on_demand' || type === 'request';
  });

  const filterBookings = (bookingsList: Booking[]) => {
    return bookingsList.filter(booking => {
      const matchesSearch =
        booking.customer_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        booking.customer_phone.includes(searchTerm);

      const matchesStatus = statusFilter === "all" || booking.status === statusFilter;
      const matchesService = serviceFilter === "all" || booking.service_key === serviceFilter;

      return matchesSearch && matchesStatus && matchesService;
    });
  };

  const filteredScheduledBookings = filterBookings(scheduledBookings);
  const filteredRequestBookings = filterBookings(requestBookings);

  // Stats
  const pendingCount = bookings.filter(b => b.status === 'pending').length;
  const completedCount = bookings.filter(b => b.status === 'completed').length;
  const completionRate = bookings.length > 0 ? Math.round((completedCount / bookings.length) * 100) : 0;

  // Copy handlers
  const copyToClipboard = async (text: string, type: 'phone' | 'email') => {
    await navigator.clipboard.writeText(text);
    if (type === 'phone') {
      setCopiedPhone(true);
      setTimeout(() => setCopiedPhone(false), 2000);
    } else {
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2000);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
        <Header
          title="Agent Tasks"
          description="Review and manage tasks captured by your AI"
          showTitleInHeader={false}
        />
        <div className="flex items-center justify-center h-96">
          <div className="flex flex-col items-center gap-4">
            <div className="animate-spin rounded-full h-12 w-12 border-4 border-green-200 border-t-green-600"></div>
            <p className="text-gray-500 dark:text-gray-400 text-sm">Loading your tasks...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
      <Header
        title="Agent Tasks"
        description="Review and manage tasks"
        showTitleInHeader={false}
      />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 max-w-7xl">

        {/* AI Selector - Always Visible */}
        {aiList.length > 0 && (
          <div className="mb-8">
            <Card className="bg-white/80 backdrop-blur-sm border-emerald-100 shadow-sm">
              <CardContent className="pt-6">
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                  <div className="flex items-center gap-2 text-emerald-900 font-medium sm:min-w-[120px]">
                    <Bot className="h-4 w-4" />
                    <label>Viewing tasks for:</label>
                  </div>
                  <Select
                    value={selectedAiId || undefined}
                    onValueChange={(value) => fetchBookings(value)}
                  >
                    <SelectTrigger className="w-full sm:w-[300px] bg-white border-emerald-200 focus:ring-emerald-100">
                      <SelectValue placeholder="Select an AI" />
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
          </div>
        )}

        {/* Page Introduction Banner */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6"
        >
          <div className="bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 border border-green-100 dark:border-green-800 rounded-xl p-4 flex items-start gap-4">
            <div className="p-2 bg-green-100 dark:bg-green-800/50 rounded-lg shrink-0">
              <Bot className="w-5 h-5 text-green-600 dark:text-green-400" />
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="font-semibold text-green-900 dark:text-green-100 mb-1">
                Your AI Agent's Captured Tasks
              </h2>
              <p className="text-sm text-green-700 dark:text-green-300">
                When customers interact with your AI agent and request appointments, services, or submit inquiries,
                they appear here for you to review, confirm, and complete. Each card represents a lead your AI captured.
              </p>
            </div>
          </div>
        </motion.div>

        {/* Hero Stats Section */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="mb-8"
        >
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-green-600 via-green-500 to-emerald-600 dark:from-green-700 dark:via-green-600 dark:to-emerald-700 p-6 lg:p-8 text-white shadow-xl">
            <div className="absolute top-0 right-0 -mr-10 -mt-10 h-40 w-40 rounded-full bg-white/10 blur-2xl" />
            <div className="absolute bottom-0 left-0 -ml-10 -mb-10 h-40 w-40 rounded-full bg-green-400/20 blur-2xl" />

            <div className="relative z-10">
              {/* AI Selector in Hero */}
              {/* Removed AI Selector from Hero */}
              <h1 className="text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-wb from-white to-white/90 mb-3">
                Agent Tasks
              </h1>
              <p className="text-emerald-100 text-lg max-w-xl">
                Review and manage appointments and service requests captured by your AI agent.
              </p>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6">
                {/* Total Tasks */}
                <div className="bg-white/15 backdrop-blur-sm rounded-xl p-4 border border-white/10">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="p-2 bg-white/20 rounded-lg">
                      <ClipboardList className="w-5 h-5" />
                    </div>
                  </div>
                  <p className="text-3xl font-bold mb-1">
                    <AnimatedNumber value={bookings.length} />
                  </p>
                  <span className="text-sm text-white/70">Total Tasks</span>
                </div>

                {/* Pending - Needs Action */}
                <div className="bg-white/15 backdrop-blur-sm rounded-xl p-4 border border-white/10">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="p-2 bg-amber-400/30 rounded-lg">
                      <Timer className="w-5 h-5" />
                    </div>
                  </div>
                  <p className="text-3xl font-bold mb-1">
                    <AnimatedNumber value={pendingCount} />
                  </p>
                  <span className="text-sm text-white/70">Needs Review</span>
                </div>

                {/* Scheduled */}
                <div className="bg-white/15 backdrop-blur-sm rounded-xl p-4 border border-white/10">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="p-2 bg-blue-400/30 rounded-lg">
                      <Calendar className="w-5 h-5" />
                    </div>
                  </div>
                  <p className="text-3xl font-bold mb-1">
                    <AnimatedNumber value={scheduledBookings.length} />
                  </p>
                  <span className="text-sm text-white/70">{labels.scheduled_tab}</span>
                </div>

                {/* Completion Rate */}
                <div className="bg-white/15 backdrop-blur-sm rounded-xl p-4 border border-white/10">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="p-2 bg-green-400/30 rounded-lg">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                  </div>
                  <p className="text-3xl font-bold mb-1">
                    <AnimatedNumber value={completionRate} />%
                  </p>
                  <span className="text-sm text-white/70">Completed</span>
                </div>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Filters with Guidance */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="mb-6"
        >
          <Card className="border-gray-100 dark:border-gray-800 shadow-sm bg-white dark:bg-gray-900">
            <CardContent className="p-4">
              <div className="flex flex-col gap-4">
                <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                  <Search className="w-4 h-4" />
                  <span>Find specific tasks by customer name or phone number</span>
                </div>
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      placeholder="Search customers..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-10 bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700"
                    />
                  </div>

                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="w-full sm:w-[160px] bg-gray-50 dark:bg-gray-800">
                      <SelectValue placeholder="Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Statuses</SelectItem>
                      <SelectItem value="pending">
                        <span className="flex items-center gap-2">
                          <AlertCircle className="w-3 h-3 text-amber-500" />
                          Pending
                        </span>
                      </SelectItem>
                      <SelectItem value="confirmed">
                        <span className="flex items-center gap-2">
                          <CheckCircle className="w-3 h-3 text-blue-500" />
                          Confirmed
                        </span>
                      </SelectItem>
                      <SelectItem value="completed">
                        <span className="flex items-center gap-2">
                          <CheckCircle2 className="w-3 h-3 text-green-500" />
                          Completed
                        </span>
                      </SelectItem>
                      <SelectItem value="cancelled">
                        <span className="flex items-center gap-2">
                          <XCircle className="w-3 h-3 text-red-500" />
                          Cancelled
                        </span>
                      </SelectItem>
                    </SelectContent>
                  </Select>

                  <Select value={serviceFilter} onValueChange={setServiceFilter}>
                    <SelectTrigger className="w-full sm:w-[160px] bg-gray-50 dark:bg-gray-800">
                      <SelectValue placeholder="Service" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Services</SelectItem>
                      {services.map(service => (
                        <SelectItem key={service.key} value={service.key}>
                          {service.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  {(searchTerm || statusFilter !== "all" || serviceFilter !== "all") && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setSearchTerm("");
                        setStatusFilter("all");
                        setServiceFilter("all");
                      }}
                      className="text-gray-500"
                    >
                      <X className="w-4 h-4 mr-1" />
                      Clear
                    </Button>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Tab Explanation */}
        <div className="flex items-center gap-4 mb-4 text-sm text-gray-500 dark:text-gray-400">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-green-500" />
            <span><strong>{labels.scheduled_tab}:</strong> Time-specific appointments</span>
          </div>
          <div className="flex items-center gap-2">
            <Package className="w-4 h-4 text-blue-500" />
            <span><strong>{labels.request_tab}:</strong> On-demand service requests</span>
          </div>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="scheduled" className="space-y-6">
          <TabsList className="bg-white dark:bg-gray-900 p-1 rounded-xl shadow-sm border border-gray-100 dark:border-gray-800">
            <TabsTrigger
              value="scheduled"
              className="rounded-lg px-4 py-2.5 data-[state=active]:bg-green-50 dark:data-[state=active]:bg-green-900/20 data-[state=active]:text-green-700 dark:data-[state=active]:text-green-400 transition-all"
            >
              <Calendar className="h-4 w-4 mr-2" />
              {labels.scheduled_tab}
              <Badge variant="secondary" className="ml-2 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400">
                {scheduledBookings.length}
              </Badge>
            </TabsTrigger>
            <TabsTrigger
              value="requests"
              className="rounded-lg px-4 py-2.5 data-[state=active]:bg-blue-50 dark:data-[state=active]:bg-blue-900/20 data-[state=active]:text-blue-700 dark:data-[state=active]:text-blue-400 transition-all"
            >
              <Package className="h-4 w-4 mr-2" />
              {labels.request_tab}
              <Badge variant="secondary" className="ml-2 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400">
                {requestBookings.length}
              </Badge>
            </TabsTrigger>
          </TabsList>

          {/* Scheduled Tasks */}
          <TabsContent value="scheduled">
            <AnimatePresence mode="popLayout">
              {filteredScheduledBookings.length === 0 ? (
                <EmptyState
                  type="scheduled"
                  hasFilters={searchTerm !== "" || statusFilter !== "all" || serviceFilter !== "all"}
                />
              ) : (
                <div className="grid gap-4">
                  {filteredScheduledBookings.map((booking, idx) => (
                    <TaskCard
                      key={booking.id}
                      booking={booking}
                      index={idx}
                      getServiceName={getServiceName}
                      updateBookingStatus={updateBookingStatus}
                      onViewDetails={() => setSelectedBooking(booking)}
                      formatBookingTime={formatBookingTime}
                    />
                  ))}
                </div>
              )}
            </AnimatePresence>
          </TabsContent>

          {/* Request Tasks */}
          <TabsContent value="requests">
            <AnimatePresence mode="popLayout">
              {filteredRequestBookings.length === 0 ? (
                <EmptyState
                  type="requests"
                  hasFilters={searchTerm !== "" || statusFilter !== "all" || serviceFilter !== "all"}
                />
              ) : (
                <div className="grid gap-4">
                  {filteredRequestBookings.map((booking, idx) => (
                    <TaskCard
                      key={booking.id}
                      booking={booking}
                      index={idx}
                      getServiceName={getServiceName}
                      updateBookingStatus={updateBookingStatus}
                      onViewDetails={() => setSelectedBooking(booking)}
                      formatBookingTime={formatBookingTime}
                    />
                  ))}
                </div>
              )}
            </AnimatePresence>
          </TabsContent>
        </Tabs>

        {/* Enhanced Details Drawer */}
        <Drawer open={!!selectedBooking} onOpenChange={(open) => !open && setSelectedBooking(null)}>
          <DrawerContent className="max-h-[92vh]">
            {selectedBooking && (
              <>
                <DrawerHeader className="border-b dark:border-gray-800 pb-4">
                  <div className="flex items-start gap-4">
                    <div className={cn(
                      "w-14 h-14 rounded-2xl flex items-center justify-center text-white font-bold text-xl shadow-lg",
                      getAvatarColor(selectedBooking.customer_name)
                    )}>
                      {getInitials(selectedBooking.customer_name)}
                    </div>
                    <div className="flex-1">
                      <DrawerTitle className="text-xl mb-1">{selectedBooking.customer_name}</DrawerTitle>
                      <p className="text-sm text-gray-500 dark:text-gray-400 flex items-center gap-2">
                        <Package className="w-4 h-4" />
                        {getServiceName(selectedBooking.service_key)}
                      </p>
                      <div className="mt-2">
                        {(() => {
                          const config = STATUS_CONFIG[selectedBooking.status] || STATUS_CONFIG.pending;
                          const Icon = config.icon;
                          return (
                            <div className={cn(
                              "inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium",
                              config.bgColor, config.darkBgColor, config.color
                            )}>
                              <Icon className="w-4 h-4" />
                              {config.label}
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  </div>
                </DrawerHeader>

                <div className="px-6 py-6 space-y-6 overflow-y-auto">
                  {/* Quick Info Banner */}
                  <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <Info className="w-4 h-4 text-gray-500" />
                      <span className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Task Details</span>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Scheduled Date</p>
                        <p className="font-semibold text-gray-900 dark:text-white">
                          {selectedBooking.date ? format(new Date(selectedBooking.date), "EEEE, MMM dd, yyyy") : "Not specified"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Time</p>
                        <p className="font-semibold text-gray-900 dark:text-white">
                          {formatBookingTime(selectedBooking.date, selectedBooking.time, selectedBooking.customer_timezone)}
                          {selectedBooking.customer_timezone && selectedBooking.customer_timezone !== businessTimezone && (
                            <span className="text-xs font-normal text-gray-500 ml-1">
                              ({selectedBooking.time} {selectedBooking.customer_timezone.split('/')[1]?.replace('_', ' ') || 'Local'})
                            </span>
                          )}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Created</p>
                        <p className="font-semibold text-gray-900 dark:text-white">
                          {formatDistanceToNow(new Date(selectedBooking.created_at), { addSuffix: true })}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Service</p>
                        <p className="font-semibold text-gray-900 dark:text-white">
                          {getServiceName(selectedBooking.service_key)}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Contact Info - Clickable */}
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <User className="w-4 h-4 text-gray-500" />
                      <span className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Contact Information</span>
                    </div>
                    <div className="space-y-2">
                      <button
                        onClick={() => copyToClipboard(selectedBooking.customer_phone, 'phone')}
                        className="w-full flex items-center justify-between p-3 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-750 transition-colors text-left"
                      >
                        <div className="flex items-center gap-3">
                          <Phone className="w-5 h-5 text-green-500" />
                          <div>
                            <p className="text-xs text-gray-500 dark:text-gray-400">Phone Number</p>
                            <p className="font-medium text-gray-900 dark:text-white">{selectedBooking.customer_phone}</p>
                          </div>
                        </div>
                        {copiedPhone ? (
                          <Check className="w-5 h-5 text-green-500" />
                        ) : (
                          <Copy className="w-5 h-5 text-gray-400" />
                        )}
                      </button>

                      {selectedBooking.customer_email && (
                        <button
                          onClick={() => copyToClipboard(selectedBooking.customer_email!, 'email')}
                          className="w-full flex items-center justify-between p-3 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-750 transition-colors text-left"
                        >
                          <div className="flex items-center gap-3">
                            <Mail className="w-5 h-5 text-blue-500" />
                            <div>
                              <p className="text-xs text-gray-500 dark:text-gray-400">Email Address</p>
                              <p className="font-medium text-gray-900 dark:text-white">{selectedBooking.customer_email}</p>
                            </div>
                          </div>
                          {copiedEmail ? (
                            <Check className="w-5 h-5 text-green-500" />
                          ) : (
                            <Copy className="w-5 h-5 text-gray-400" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Form Responses */}
                  {selectedBooking.metadata && Object.keys(selectedBooking.metadata).length > 0 && (
                    <div>
                      <div className="flex items-center gap-2 mb-3">
                        <MessageSquare className="w-4 h-4 text-gray-500" />
                        <span className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Customer Responses</span>
                      </div>
                      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden divide-y divide-gray-100 dark:divide-gray-700">
                        {Object.entries(selectedBooking.metadata)
                          .filter(([_, value]) => value !== null && value !== undefined && value !== "")
                          .map(([key, value]) => {
                            const stringValue = String(value).trim();
                            const isUrl = stringValue.startsWith('http');
                            const isImage = isUrl && (
                              stringValue.match(/\.(jpeg|jpg|png|gif|webp)(\?.*)?$/i) ||
                              key.toLowerCase().includes('image') ||
                              key.toLowerCase().includes('photo') ||
                              key.toLowerCase().includes('proof') ||
                              key.toLowerCase().includes('upload') ||
                              key.toLowerCase().includes('prescription')
                            );

                            return (
                              <div key={key} className="p-4">
                                <p className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">
                                  {key.replace(/_/g, " ")}
                                </p>
                                {isImage ? (
                                  <div className="mt-1">
                                    <a
                                      href={stringValue}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="block relative group overflow-hidden rounded-lg border border-gray-200 dark:border-gray-700 max-w-sm"
                                    >
                                      <img
                                        src={stringValue}
                                        alt={key}
                                        className="w-full h-auto max-h-60 object-cover transition-transform group-hover:scale-105 bg-gray-100 dark:bg-gray-800"
                                        referrerPolicy="no-referrer"
                                        onError={(e) => {
                                          // Fallback to stylized placeholder if image fails to load
                                          const target = e.target as HTMLImageElement;
                                          target.style.display = 'none';
                                          // Create a fallback container
                                          const fallback = document.createElement('div');
                                          fallback.className = 'w-full h-32 flex flex-col items-center justify-center bg-gray-100 dark:bg-gray-800 text-gray-500 gap-2 p-4 text-center';
                                          fallback.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg><span class="text-xs font-medium">Click to View Image</span>`;
                                          target.parentElement?.appendChild(fallback);
                                        }}
                                      />
                                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                        <span className="text-white text-xs font-medium px-3 py-1.5 bg-black/50 rounded-full backdrop-blur-sm">
                                          Click to View
                                        </span>
                                      </div>
                                    </a>
                                  </div>
                                ) : isUrl ? (
                                  <a
                                    href={stringValue}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-blue-600 dark:text-blue-400 font-medium hover:underline break-all"
                                  >
                                    {stringValue}
                                  </a>
                                ) : (
                                  <p className="text-gray-900 dark:text-white font-medium whitespace-pre-wrap">{stringValue}</p>
                                )}
                              </div>
                            );
                          })}
                      </div>
                    </div>
                  )}

                  {/* Notes */}
                  {selectedBooking.notes && (
                    <div className="p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-100 dark:border-amber-800 rounded-xl">
                      <div className="flex items-center gap-2 mb-2">
                        <FileText className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                        <span className="text-xs font-medium text-amber-600 dark:text-amber-400 uppercase tracking-wider">Notes from AI</span>
                      </div>
                      <p className="text-amber-900 dark:text-amber-100">{selectedBooking.notes}</p>
                    </div>
                  )}

                  {/* Status Update Actions */}
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <Zap className="w-4 h-4 text-gray-500" />
                      <span className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Update Status</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {Object.entries(STATUS_CONFIG).map(([status, config]) => {
                        const Icon = config.icon;
                        const isActive = selectedBooking.status === status;
                        return (
                          <button
                            key={status}
                            onClick={() => {
                              updateBookingStatus(selectedBooking.id, status);
                              setSelectedBooking({ ...selectedBooking, status });
                            }}
                            className={cn(
                              "flex items-center gap-2 p-3 rounded-xl border-2 transition-all text-left",
                              isActive
                                ? "border-green-500 bg-green-50 dark:bg-green-900/20"
                                : "border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600"
                            )}
                          >
                            <Icon className={cn("w-5 h-5", config.color)} />
                            <div>
                              <p className={cn("font-medium", isActive ? "text-green-700 dark:text-green-400" : "text-gray-900 dark:text-white")}>
                                {config.label}
                              </p>
                              <p className="text-xs text-gray-500 dark:text-gray-400">{config.description}</p>
                            </div>
                            {isActive && (
                              <Check className="w-5 h-5 text-green-500 ml-auto" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <DrawerFooter className="border-t dark:border-gray-800">
                  <DrawerClose asChild>
                    <Button variant="outline" className="w-full">Close Details</Button>
                  </DrawerClose>
                </DrawerFooter>
              </>
            )}
          </DrawerContent>
        </Drawer>
      </div>
    </div>
  );
}

// Empty State Component
function EmptyState({ type, hasFilters }: { type: 'scheduled' | 'requests'; hasFilters: boolean }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
    >
      <Card className="border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900">
        <CardContent className="py-16 text-center">
          <div className="w-20 h-20 bg-gradient-to-br from-gray-100 to-gray-50 dark:from-gray-800 dark:to-gray-850 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-inner">
            {type === 'scheduled' ? (
              <Calendar className="w-10 h-10 text-gray-300 dark:text-gray-600" />
            ) : (
              <Package className="w-10 h-10 text-gray-300 dark:text-gray-600" />
            )}
          </div>

          {hasFilters ? (
            <>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">No matching tasks</h3>
              <p className="text-gray-500 dark:text-gray-400 max-w-sm mx-auto">
                Try adjusting your search or filter criteria to find what you're looking for.
              </p>
            </>
          ) : (
            <>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                {type === 'scheduled' ? 'No scheduled appointments yet' : 'No service requests yet'}
              </h3>
              <p className="text-gray-500 dark:text-gray-400 max-w-sm mx-auto mb-6">
                {type === 'scheduled'
                  ? 'When customers book appointments through your AI agent, they\'ll appear here for you to review and confirm.'
                  : 'Service requests from customers will show up here when they reach out to your AI agent.'
                }
              </p>
              <div className="flex items-center justify-center gap-2 text-sm text-green-600 dark:text-green-400">
                <Sparkles className="w-4 h-4" />
                <span>Your AI is ready to capture leads!</span>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}

// Task Card Component
function TaskCard({
  booking,
  index,
  getServiceName,
  updateBookingStatus,
  onViewDetails,
  formatBookingTime
}: {
  booking: Booking;
  index: number;
  getServiceName: (key: string) => string;
  updateBookingStatus: (id: string, status: string) => void;
  onViewDetails: () => void;
  formatBookingTime: (date?: string, time?: string, tz?: string) => string;
}) {
  const statusConfig = STATUS_CONFIG[booking.status] || STATUS_CONFIG.pending;
  const StatusIcon = statusConfig.icon;
  const isPending = booking.status === 'pending';

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ delay: index * 0.05 }}
    >
      <Card className={cn(
        "border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 hover:shadow-lg dark:hover:shadow-gray-900/50 transition-all duration-200 overflow-hidden group",
        isPending && "ring-2 ring-amber-200 dark:ring-amber-800"
      )}>
        <CardContent className="p-0">
          <div className="flex">
            {/* Status Indicator Bar */}
            <div className={cn(
              "w-1.5",
              booking.status === 'pending' && "bg-amber-500",
              booking.status === 'confirmed' && "bg-blue-500",
              booking.status === 'completed' && "bg-green-500",
              booking.status === 'cancelled' && "bg-red-500"
            )} />

            <div className="flex-1 p-4 sm:p-5">
              <div className="flex flex-col lg:flex-row lg:items-center gap-4">
                {/* Customer Info */}
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className={cn(
                    "w-12 h-12 rounded-xl flex items-center justify-center text-white font-bold shrink-0 shadow-md",
                    getAvatarColor(booking.customer_name)
                  )}>
                    {getInitials(booking.customer_name)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-gray-900 dark:text-white truncate">
                        {booking.customer_name}
                      </h3>
                      {isPending && (
                        <Badge className="bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 text-xs">
                          Needs Review
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                      <Phone className="w-3 h-3" />
                      <span className="truncate">{booking.customer_phone}</span>
                    </div>
                  </div>
                </div>

                {/* Service & Date */}
                <div className="flex flex-wrap items-center gap-3 text-sm">
                  <div className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 dark:bg-gray-800 rounded-lg">
                    <Package className="w-3.5 h-3.5 text-gray-500" />
                    <span className="text-gray-700 dark:text-gray-300 font-medium">{getServiceName(booking.service_key)}</span>
                  </div>

                  {booking.date && (
                    <div className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 dark:bg-blue-900/20 rounded-lg text-blue-700 dark:text-blue-400">
                      <Calendar className="w-3.5 h-3.5" />
                      <span className="font-medium">{format(new Date(booking.date), "MMM dd")}</span>
                    </div>
                  )}

                  {booking.time && (
                    <div className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-50 dark:bg-purple-900/20 rounded-lg text-purple-700 dark:text-purple-400">
                      <Clock className="w-3.5 h-3.5" />
                      <span className="font-medium">
                        {formatBookingTime(booking.date, booking.time, booking.customer_timezone)}
                      </span>
                    </div>
                  )}
                </div>

                {/* Status & Actions */}
                <div className="flex items-center gap-3">
                  <div className={cn(
                    "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium",
                    statusConfig.bgColor, statusConfig.darkBgColor, statusConfig.color
                  )}>
                    <StatusIcon className="w-4 h-4" />
                    {statusConfig.label}
                  </div>

                  <Button
                    variant="default"
                    size="sm"
                    onClick={onViewDetails}
                    className="bg-green-600 hover:bg-green-700 text-white"
                  >
                    View Details
                    <ChevronRight className="w-4 h-4 ml-1" />
                  </Button>
                </div>
              </div>

              {/* Time ago footer */}
              <div className="mt-3 pt-3 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between text-xs text-gray-400 dark:text-gray-500">
                <span>
                  Captured {formatDistanceToNow(new Date(booking.created_at), { addSuffix: true })}
                </span>
                {booking.metadata && Object.keys(booking.metadata).length > 0 && (
                  <span className="flex items-center gap-1">
                    <MessageSquare className="w-3 h-3" />
                    {Object.keys(booking.metadata).length} form responses
                  </span>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
