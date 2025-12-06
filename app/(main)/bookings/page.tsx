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
  CheckCircle2, Circle, X
} from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

interface Booking {
  id: string;
  customer_name: string;
  customer_phone: string;
  customer_email?: string;
  service_key: string;
  booking_type?: 'appointment' | 'on_demand' | 'event' | 'scheduled' | 'request' | 'custom';
  workflow_type?: 'appointment' | 'on_demand' | 'event' | 'scheduled' | 'request' | 'custom';
  date?: string;
  time?: string;
  duration_minutes?: number;
  status: string;
  notes?: string;
  metadata?: any;
  created_at: string;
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

// Status configuration
const STATUS_CONFIG: Record<string, { color: string; bgColor: string; darkBgColor: string; icon: any; label: string }> = {
  pending: {
    color: "text-amber-600 dark:text-amber-400",
    bgColor: "bg-amber-50",
    darkBgColor: "dark:bg-amber-900/20",
    icon: AlertCircle,
    label: "Pending"
  },
  confirmed: {
    color: "text-blue-600 dark:text-blue-400",
    bgColor: "bg-blue-50",
    darkBgColor: "dark:bg-blue-900/20",
    icon: CheckCircle,
    label: "Confirmed"
  },
  completed: {
    color: "text-green-600 dark:text-green-400",
    bgColor: "bg-green-50",
    darkBgColor: "dark:bg-green-900/20",
    icon: CheckCircle2,
    label: "Completed"
  },
  cancelled: {
    color: "text-red-600 dark:text-red-400",
    bgColor: "bg-red-50",
    darkBgColor: "dark:bg-red-900/20",
    icon: XCircle,
    label: "Cancelled"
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

  const fetchBookings = async (aiIdOverride?: string) => {
    try {
      setLoading(true);
      const supabase = createClientComponentClient();

      const { data: aiData } = await supabase
        .from("business_info")
        .select("id, ai_name, booking_config")
        .eq("user_id", user?.id);

      if (!aiData || aiData.length === 0) return;

      setAiList(aiData);

      const defaultAiId = aiData[0]?.id;
      const aiId = aiIdOverride || selectedAiId || defaultAiId;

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

      const { data: bookingsData } = await supabase
        .from("bookings")
        .select("*")
        .eq("ai_id", aiId)
        .order("created_at", { ascending: false });

      setBookings(bookingsData || []);
    } catch (error) {
      console.error("Error fetching bookings:", error);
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

      fetchBookings();
    } catch (error) {
      console.error("Error updating status:", error);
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

  const getServiceName = (serviceKey: string) => {
    return services.find(s => s.key === serviceKey)?.name || 'Unknown Service';
  };

  // Stats
  const pendingCount = bookings.filter(b => b.status === 'pending').length;
  const completedCount = bookings.filter(b => b.status === 'completed').length;
  const completionRate = bookings.length > 0 ? Math.round((completedCount / bookings.length) * 100) : 0;

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
        <Header
          title="Agent Tasks"
          description="Review and manage tasks"
          showTitleInHeader={false}
        />
        <div className="flex items-center justify-center h-96">
          <div className="flex flex-col items-center gap-4">
            <div className="animate-spin rounded-full h-12 w-12 border-4 border-green-200 border-t-green-600"></div>
            <p className="text-gray-500 dark:text-gray-400 text-sm">Loading tasks...</p>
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

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Hero Stats Section */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-green-600 via-green-500 to-emerald-600 dark:from-green-700 dark:via-green-600 dark:to-emerald-700 p-6 lg:p-8 text-white shadow-xl">
            <div className="absolute top-0 right-0 -mr-10 -mt-10 h-40 w-40 rounded-full bg-white/10 blur-2xl" />
            <div className="absolute bottom-0 left-0 -ml-10 -mb-10 h-40 w-40 rounded-full bg-green-400/20 blur-2xl" />

            <div className="relative z-10">
              {/* AI Selector in Hero */}
              {aiList.length > 1 && (
                <div className="mb-6">
                  <Select
                    value={selectedAiId || undefined}
                    onValueChange={(value) => fetchBookings(value)}
                  >
                    <SelectTrigger className="w-full sm:w-[250px] bg-white/15 border-white/20 text-white">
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
              )}

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6">
                {/* Total Tasks */}
                <div className="bg-white/15 backdrop-blur-sm rounded-xl p-4 border border-white/10">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="p-2 bg-white/20 rounded-lg">
                      <ClipboardList className="w-5 h-5" />
                    </div>
                    <span className="text-sm text-white/80">Total Tasks</span>
                  </div>
                  <p className="text-3xl font-bold">
                    <AnimatedNumber value={bookings.length} />
                  </p>
                </div>

                {/* Pending */}
                <div className="bg-white/15 backdrop-blur-sm rounded-xl p-4 border border-white/10">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="p-2 bg-amber-400/30 rounded-lg">
                      <Timer className="w-5 h-5" />
                    </div>
                    <span className="text-sm text-white/80">Pending</span>
                  </div>
                  <p className="text-3xl font-bold">
                    <AnimatedNumber value={pendingCount} />
                  </p>
                </div>

                {/* Scheduled */}
                <div className="bg-white/15 backdrop-blur-sm rounded-xl p-4 border border-white/10">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="p-2 bg-blue-400/30 rounded-lg">
                      <Calendar className="w-5 h-5" />
                    </div>
                    <span className="text-sm text-white/80">{labels.scheduled_tab}</span>
                  </div>
                  <p className="text-3xl font-bold">
                    <AnimatedNumber value={scheduledBookings.length} />
                  </p>
                </div>

                {/* Completion Rate */}
                <div className="bg-white/15 backdrop-blur-sm rounded-xl p-4 border border-white/10">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="p-2 bg-green-400/30 rounded-lg">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <span className="text-sm text-white/80">Completion</span>
                  </div>
                  <p className="text-3xl font-bold">
                    <AnimatedNumber value={completionRate} />%
                  </p>
                </div>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Filters */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="mb-6"
        >
          <Card className="border-gray-100 dark:border-gray-800 shadow-sm bg-white dark:bg-gray-900">
            <CardContent className="p-4">
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    placeholder="Search by name or phone..."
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
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="confirmed">Confirmed</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                    <SelectItem value="cancelled">Cancelled</SelectItem>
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
            </CardContent>
          </Card>
        </motion.div>

        {/* Tabs */}
        <Tabs defaultValue="scheduled" className="space-y-6">
          <TabsList className="bg-white dark:bg-gray-900 p-1 rounded-xl shadow-sm border border-gray-100 dark:border-gray-800">
            <TabsTrigger
              value="scheduled"
              className="rounded-lg px-4 py-2 data-[state=active]:bg-green-50 dark:data-[state=active]:bg-green-900/20 data-[state=active]:text-green-700 dark:data-[state=active]:text-green-400"
            >
              <Calendar className="h-4 w-4 mr-2" />
              {labels.scheduled_tab}
              <Badge variant="secondary" className="ml-2 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400">
                {scheduledBookings.length}
              </Badge>
            </TabsTrigger>
            <TabsTrigger
              value="requests"
              className="rounded-lg px-4 py-2 data-[state=active]:bg-blue-50 dark:data-[state=active]:bg-blue-900/20 data-[state=active]:text-blue-700 dark:data-[state=active]:text-blue-400"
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
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                >
                  <Card className="border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900">
                    <CardContent className="py-16 text-center">
                      <div className="w-16 h-16 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Inbox className="w-8 h-8 text-gray-400" />
                      </div>
                      <p className="text-gray-600 dark:text-gray-400 font-medium">No scheduled tasks found</p>
                      <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">Tasks will appear here when customers book appointments</p>
                    </CardContent>
                  </Card>
                </motion.div>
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
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                >
                  <Card className="border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900">
                    <CardContent className="py-16 text-center">
                      <div className="w-16 h-16 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Package className="w-8 h-8 text-gray-400" />
                      </div>
                      <p className="text-gray-600 dark:text-gray-400 font-medium">No requests found</p>
                      <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">On-demand requests will appear here</p>
                    </CardContent>
                  </Card>
                </motion.div>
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
                    />
                  ))}
                </div>
              )}
            </AnimatePresence>
          </TabsContent>
        </Tabs>

        {/* Details Drawer */}
        <Drawer open={!!selectedBooking} onOpenChange={(open) => !open && setSelectedBooking(null)}>
          <DrawerContent className="max-h-[90vh]">
            <DrawerHeader className="border-b dark:border-gray-800">
              <div className="flex items-center gap-4">
                {selectedBooking && (
                  <>
                    <div className={cn(
                      "w-12 h-12 rounded-full flex items-center justify-center text-white font-bold text-lg",
                      getAvatarColor(selectedBooking.customer_name)
                    )}>
                      {getInitials(selectedBooking.customer_name)}
                    </div>
                    <div>
                      <DrawerTitle className="text-xl">{selectedBooking.customer_name}</DrawerTitle>
                      <p className="text-sm text-gray-500 dark:text-gray-400">
                        {getServiceName(selectedBooking.service_key)}
                      </p>
                    </div>
                  </>
                )}
              </div>
            </DrawerHeader>

            {selectedBooking && (
              <div className="px-6 py-6 space-y-6 overflow-y-auto">
                {/* Status Badge */}
                <div>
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

                {/* Contact Info */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex items-center gap-3 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                    <Phone className="w-5 h-5 text-gray-400" />
                    <div>
                      <p className="text-xs text-gray-500 dark:text-gray-400">Phone</p>
                      <p className="font-medium text-gray-900 dark:text-white">{selectedBooking.customer_phone}</p>
                    </div>
                  </div>
                  {selectedBooking.customer_email && (
                    <div className="flex items-center gap-3 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                      <Mail className="w-5 h-5 text-gray-400" />
                      <div>
                        <p className="text-xs text-gray-500 dark:text-gray-400">Email</p>
                        <p className="font-medium text-gray-900 dark:text-white">{selectedBooking.customer_email}</p>
                      </div>
                    </div>
                  )}
                  <div className="flex items-center gap-3 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                    <Calendar className="w-5 h-5 text-gray-400" />
                    <div>
                      <p className="text-xs text-gray-500 dark:text-gray-400">Date</p>
                      <p className="font-medium text-gray-900 dark:text-white">
                        {selectedBooking.date ? format(new Date(selectedBooking.date), "MMM dd, yyyy") : "TBD"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                    <Clock className="w-5 h-5 text-gray-400" />
                    <div>
                      <p className="text-xs text-gray-500 dark:text-gray-400">Time</p>
                      <p className="font-medium text-gray-900 dark:text-white">{selectedBooking.time || "TBD"}</p>
                    </div>
                  </div>
                </div>

                {/* Form Responses */}
                {selectedBooking.metadata && Object.keys(selectedBooking.metadata).length > 0 && (
                  <div>
                    <h4 className="font-semibold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
                      <FileText className="w-4 h-4" />
                      Form Responses
                    </h4>
                    <div className="space-y-2">
                      {Object.entries(selectedBooking.metadata)
                        .filter(([_, value]) => value !== null && value !== undefined && value !== "")
                        .map(([key, value]) => (
                          <div key={key} className="p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                            <p className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1">
                              {key.replace(/_/g, " ")}
                            </p>
                            <p className="text-gray-900 dark:text-white">{String(value)}</p>
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                {/* Notes */}
                {selectedBooking.notes && (
                  <div className="p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-100 dark:border-amber-800 rounded-lg">
                    <p className="text-xs text-amber-600 dark:text-amber-400 font-medium uppercase tracking-wider mb-1">Notes</p>
                    <p className="text-amber-900 dark:text-amber-100">{selectedBooking.notes}</p>
                  </div>
                )}

                {/* Quick Actions */}
                <div>
                  <h4 className="font-semibold text-gray-900 dark:text-white mb-3">Update Status</h4>
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(STATUS_CONFIG).map(([status, config]) => {
                      const Icon = config.icon;
                      const isActive = selectedBooking.status === status;
                      return (
                        <Button
                          key={status}
                          variant={isActive ? "default" : "outline"}
                          size="sm"
                          onClick={() => {
                            updateBookingStatus(selectedBooking.id, status);
                            setSelectedBooking({ ...selectedBooking, status });
                          }}
                          className={cn(
                            isActive && "bg-green-600 hover:bg-green-700"
                          )}
                        >
                          <Icon className="w-4 h-4 mr-1" />
                          {config.label}
                        </Button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            <DrawerFooter className="border-t dark:border-gray-800">
              <DrawerClose asChild>
                <Button variant="outline">Close</Button>
              </DrawerClose>
            </DrawerFooter>
          </DrawerContent>
        </Drawer>
      </div>
    </div>
  );
}

// Task Card Component
function TaskCard({
  booking,
  index,
  getServiceName,
  updateBookingStatus,
  onViewDetails
}: {
  booking: Booking;
  index: number;
  getServiceName: (key: string) => string;
  updateBookingStatus: (id: string, status: string) => void;
  onViewDetails: () => void;
}) {
  const statusConfig = STATUS_CONFIG[booking.status] || STATUS_CONFIG.pending;
  const StatusIcon = statusConfig.icon;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ delay: index * 0.05 }}
    >
      <Card className="border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 hover:shadow-lg dark:hover:shadow-gray-900/50 transition-all duration-200 overflow-hidden group">
        <CardContent className="p-0">
          <div className="flex">
            {/* Status Indicator Bar */}
            <div className={cn("w-1", statusConfig.bgColor.replace("bg-", "bg-").replace("-50", "-500"))} />

            <div className="flex-1 p-4 sm:p-5">
              <div className="flex flex-col lg:flex-row lg:items-center gap-4">
                {/* Customer Info */}
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className={cn(
                    "w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center text-white font-bold shrink-0",
                    getAvatarColor(booking.customer_name)
                  )}>
                    {getInitials(booking.customer_name)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-gray-900 dark:text-white truncate">
                      {booking.customer_name}
                    </h3>
                    <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
                      <Phone className="w-3 h-3" />
                      <span className="truncate">{booking.customer_phone}</span>
                    </div>
                  </div>
                </div>

                {/* Service & Date */}
                <div className="flex flex-wrap items-center gap-3 text-sm">
                  <div className="flex items-center gap-1.5 px-2.5 py-1 bg-gray-100 dark:bg-gray-800 rounded-md">
                    <Package className="w-3.5 h-3.5 text-gray-500" />
                    <span className="text-gray-700 dark:text-gray-300">{getServiceName(booking.service_key)}</span>
                  </div>

                  {booking.date && (
                    <div className="flex items-center gap-1.5 text-gray-500 dark:text-gray-400">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>{format(new Date(booking.date), "MMM dd")}</span>
                    </div>
                  )}

                  {booking.time && (
                    <div className="flex items-center gap-1.5 text-gray-500 dark:text-gray-400">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{booking.time}</span>
                    </div>
                  )}
                </div>

                {/* Status & Actions */}
                <div className="flex items-center gap-3">
                  <div className={cn(
                    "flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium",
                    statusConfig.bgColor, statusConfig.darkBgColor, statusConfig.color
                  )}>
                    <StatusIcon className="w-3.5 h-3.5" />
                    {statusConfig.label}
                  </div>

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={onViewDetails}
                    className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                  >
                    View
                    <ChevronRight className="w-4 h-4 ml-1" />
                  </Button>
                </div>
              </div>

              {/* Time ago */}
              <div className="mt-3 pt-3 border-t border-gray-100 dark:border-gray-800 text-xs text-gray-400 dark:text-gray-500">
                Created {formatDistanceToNow(new Date(booking.created_at), { addSuffix: true })}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
