"use client"

import { useState, useEffect } from "react";
import { useUser } from "@/context/UserContext";
import { createClientComponentClient } from "@supabase/auth-helpers-nextjs";
import Header from "@/components/header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Calendar, Clock, Phone, User, MapPin, FileText, Package, Truck, CheckCircle, XCircle, Search, ClipboardList } from "lucide-react";
import { format } from "date-fns";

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

interface QuestionnaireResponse {
  id: string;
  questionnaire_type: string;
  customer_data: Record<string, any>;
}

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
    scheduled_tab: "Scheduled Tasks",
    request_tab: "Requests",
    ...(rawLabels ? {
      scheduled_tab: rawLabels.scheduled_tab || "Scheduled Tasks",
      request_tab: rawLabels.request_tab || "Requests"
    } : {})
  };
  const headerDescription = rawLabels?.dashboard_description?.trim() || "Monitor the follow-ups your agents captured across every channel.";

  useEffect(() => {
    if (user?.id) {
      fetchBookings();
    }
  }, [user?.id]);

  const fetchBookings = async (aiIdOverride?: string) => {
    try {
      setLoading(true);
      const supabase = createClientComponentClient();
      
      // Get all user's AIs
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

      // Update selected AI when first loading or when override supplied
      if (!selectedAiId || aiIdOverride) {
        setSelectedAiId(aiId);
      }

      // Fetch services for the selected AI
      const selectedAi = aiData.find(ai => ai.id === aiId);
      const config = selectedAi?.booking_config;
      setBookingConfig(config);
      setServices(config?.services || []);

      // Fetch bookings for selected AI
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

      // Refresh bookings
      fetchBookings();
      alert("Status updated successfully!");
    } catch (error) {
      console.error("Error updating status:", error);
      alert("Failed to update status");
    }
  };


  // Helper to get booking type (supports both new and legacy fields)
  const getBookingType = (booking: Booking) => {
    // Priority: booking_type > workflow_type > service config
    const bookingType = booking.booking_type || booking.workflow_type;
    if (bookingType) {
      // Map legacy values to new values
      if (bookingType === 'scheduled') return 'appointment';
      if (bookingType === 'request') return 'on_demand';
      return bookingType;
    }
    
    // Fall back to service config
    const service = services.find(s => s.key === booking.service_key);
    const serviceType = service?.booking_type || service?.workflow_type;
    if (serviceType === 'scheduled') return 'appointment';
    if (serviceType === 'request') return 'on_demand';
    return serviceType || 'appointment';
  };
  
  // Separate bookings by type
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
      const service = services.find(s => s.key === booking.service_key);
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

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return 'bg-yellow-100 text-yellow-800';
      case 'confirmed': return 'bg-blue-100 text-blue-800';
      case 'completed': return 'bg-green-100 text-green-800';
      case 'cancelled': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getServiceIcon = (serviceKey: string) => {
    const service = services.find(s => s.key === serviceKey);
    switch (service?.workflow_type) {
      case 'scheduled': return <Truck className="h-4 w-4" />;
      case 'request': return <Package className="h-4 w-4" />;
      case 'custom': return <FileText className="h-4 w-4" />;
      default: return <Calendar className="h-4 w-4" />;
    }
  };

  const getServiceName = (serviceKey: string) => {
    return services.find(s => s.key === serviceKey)?.name || 'Unknown Service';
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50">
        <Header 
          title={labels.dashboard_title || "Agent Tasks"} 
          description={headerDescription}
          showTitleInHeader={false}
        />
        <div className="flex items-center justify-center h-96">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50">
      <Header 
        title={labels.dashboard_title || "Agent Tasks"} 
        description="Review, triage, and complete tasks your agents created for you."
        showTitleInHeader={false}
      />
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 lg:py-8">
        <div className="space-y-6">

          {/* AI Selector */}
          {aiList.length > 1 && (
            <Card className="mb-4 sm:mb-6">
              <CardContent className="pt-4 sm:pt-6">
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
                  <label className="text-sm font-medium sm:min-w-[100px]">Select AI:</label>
                  <Select 
                    value={selectedAiId || undefined} 
                    onValueChange={(value) => {
                      fetchBookings(value);
                    }}
                  >
                    <SelectTrigger className="w-full sm:w-[300px]">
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
          )}

          {/* Stats Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-4 sm:mb-6">
            <Card>
              <CardContent className="pt-4 sm:pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs sm:text-sm text-gray-600">Total Tasks</p>
                    <p className="text-xl sm:text-2xl font-bold">{bookings.length}</p>
                    <p className="text-[10px] sm:text-xs text-gray-500 mt-1">
                      {scheduledBookings.length} scheduled, {requestBookings.length} requests
                    </p>
                  </div>
                  <Calendar className="h-6 w-6 sm:h-8 sm:w-8 text-blue-600" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-4 sm:pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs sm:text-sm text-gray-600">{labels.scheduled_tab}</p>
                    <p className="text-xl sm:text-2xl font-bold text-purple-600">
                      {scheduledBookings.length}
                    </p>
                    <p className="text-[10px] sm:text-xs text-gray-500 mt-1">
                      Time-specific bookings
                    </p>
                  </div>
                  <Package className="h-6 w-6 sm:h-8 sm:w-8 text-purple-600" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-4 sm:pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs sm:text-sm text-gray-600">{labels.request_tab}</p>
                    <p className="text-xl sm:text-2xl font-bold text-blue-600">
                      {requestBookings.length}
                    </p>
                    <p className="text-[10px] sm:text-xs text-gray-500 mt-1">
                      On-demand requests
                    </p>
                  </div>
                  <Calendar className="h-6 w-6 sm:h-8 sm:w-8 text-blue-600" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-4 sm:pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs sm:text-sm text-gray-600">Pending</p>
                    <p className="text-xl sm:text-2xl font-bold text-yellow-600">
                      {bookings.filter(b => b.status === 'pending').length}
                    </p>
                    <p className="text-[10px] sm:text-xs text-gray-500 mt-1">
                      Awaiting confirmation
                    </p>
                  </div>
                  <Clock className="h-6 w-6 sm:h-8 sm:w-8 text-yellow-600" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Filters */}
          <Card className="mb-4 sm:mb-6">
            <CardContent className="pt-4 sm:pt-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                <div className="relative">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                  <Input
                    placeholder="Search by name or phone..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                  />
                </div>

                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger>
                    <SelectValue placeholder="Filter by status" />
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
                  <SelectTrigger>
                    <SelectValue placeholder="Filter by service" />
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
              </div>
            </CardContent>
          </Card>

          {/* Task Tabs */}
          <Tabs defaultValue="scheduled" className="space-y-4 sm:space-y-6">
            <TabsList className="bg-white w-full justify-start overflow-x-auto">
              <TabsTrigger value="scheduled" className="flex items-center gap-1.5 sm:gap-2 text-sm whitespace-nowrap">
                <Package className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                <span className="hidden sm:inline">{labels.scheduled_tab}</span>
                <span className="sm:hidden">Scheduled</span>
                <span className="ml-1">({scheduledBookings.length})</span>
              </TabsTrigger>
              <TabsTrigger value="requests" className="flex items-center gap-1.5 sm:gap-2 text-sm whitespace-nowrap">
                <Calendar className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                <span className="hidden sm:inline">{labels.request_tab}</span>
                <span className="sm:hidden">Requests</span>
                <span className="ml-1">({requestBookings.length})</span>
              </TabsTrigger>
            </TabsList>

            {/* Scheduled Services Tab */}
            <TabsContent value="scheduled">
              <div className="space-y-4">
                {filteredScheduledBookings.length === 0 ? (
                  <Card>
                    <CardContent className="py-12 text-center">
                      <Package className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                      <p className="text-gray-600">No scheduled services found</p>
                    </CardContent>
                  </Card>
                ) : (
                  filteredScheduledBookings.map(booking => {
                    return (
                      <Card key={booking.id} className="hover:shadow-lg transition-shadow">
                        <CardContent className="pt-4 sm:pt-6">
                          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                            {/* Left: Customer Info */}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 sm:gap-3 mb-3">
                                <div className="h-8 w-8 sm:h-10 sm:w-10 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
                                  <User className="h-4 w-4 sm:h-5 sm:w-5 text-blue-600" />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <h3 className="font-semibold text-base sm:text-lg truncate">{booking.customer_name}</h3>
                                  <div className="flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm text-gray-600">
                                    <Phone className="h-3 w-3 flex-shrink-0" />
                                    <span className="truncate">{booking.customer_phone}</span>
                                  </div>
                                </div>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3 text-xs sm:text-sm">
                                <div className="flex items-center gap-2">
                                  {getServiceIcon(booking.service_key)}
                                  <span>{getServiceName(booking.service_key)}</span>
                                </div>

                                <div className="flex items-center gap-2">
                                  <Calendar className="h-4 w-4 text-gray-600" />
                                  {format(new Date(booking.date || ''), "MMM dd, yyyy")}
                                </div>

                                <div className="flex items-center gap-2">
                                  <Clock className="h-4 w-4 text-gray-600" />
                                  {booking.time || 'TBD'}
                                </div>

                                <Badge className={getStatusColor(booking.status)}>
                                  {booking.status}
                                </Badge>
                              </div>

                              {/* Form Responses */}
                              {booking.metadata && Object.keys(booking.metadata).length > 0 && (
                                <div className="mt-3 sm:mt-4 p-2.5 sm:p-3 bg-gray-50 rounded-lg text-xs sm:text-sm">
                                  <p className="font-semibold mb-1.5 sm:mb-2">Form Responses:</p>
                                  <div className="space-y-0.5 sm:space-y-1 text-gray-700">
                                    {Object.entries(booking.metadata).map(([key, value]) => (
                                      <p key={key}><strong>{key.replace(/_/g, " ")}:</strong> {String(value)}</p>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {booking.notes && (
                                <div className="mt-2 sm:mt-3 text-xs sm:text-sm text-gray-600">
                                  <strong>Notes:</strong> {booking.notes}
                                </div>
                              )}
                            </div>

                            {/* Right: Actions */}
                            <div className="flex flex-row sm:flex-col gap-2 sm:min-w-[140px]">
                              <Select
                                value={booking.status}
                                onValueChange={(value) => updateBookingStatus(booking.id, value)}
                              >
                                <SelectTrigger className="h-10 sm:h-9">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="pending">Pending</SelectItem>
                                  <SelectItem value="confirmed">Confirmed</SelectItem>
                                  <SelectItem value="completed">Completed</SelectItem>
                                  <SelectItem value="cancelled">Cancelled</SelectItem>
                                </SelectContent>
                              </Select>

                              <Button
                                variant="outline"
                                size="sm"
                                className="h-10 sm:h-9 flex-1 sm:flex-none"
                                onClick={() => setSelectedBooking(booking)}
                              >
                                <span className="sm:hidden">Details</span>
                                <span className="hidden sm:inline">View Details</span>
                              </Button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })
                )}
              </div>
            </TabsContent>

            {/* Request Services Tab */}
            <TabsContent value="requests">
              <div className="space-y-4">
                {filteredRequestBookings.length === 0 ? (
                  <Card>
                    <CardContent className="py-12 text-center">
                      <Calendar className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                      <p className="text-gray-600">No request services found</p>
                    </CardContent>
                  </Card>
                ) : (
                  filteredRequestBookings.map(booking => {
                    return (
                      <Card key={booking.id} className="hover:shadow-lg transition-shadow">
                        <CardContent className="pt-4 sm:pt-6">
                          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                            {/* Left: Customer Info */}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 sm:gap-3 mb-3">
                                <div className="h-8 w-8 sm:h-10 sm:w-10 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
                                  <User className="h-4 w-4 sm:h-5 sm:w-5 text-blue-600" />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <h3 className="font-semibold text-base sm:text-lg truncate">{booking.customer_name}</h3>
                                  <div className="flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm text-gray-600">
                                    <Phone className="h-3 w-3 flex-shrink-0" />
                                    <span className="truncate">{booking.customer_phone}</span>
                                  </div>
                                </div>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3 text-xs sm:text-sm">
                                <div className="flex items-center gap-2">
                                  {getServiceIcon(booking.service_key)}
                                  <span>{getServiceName(booking.service_key)}</span>
                                </div>

                                <div className="flex items-center gap-2">
                                  <Calendar className="h-4 w-4 text-gray-600" />
                                  {format(new Date(booking.date || ''), "MMM dd, yyyy")}
                                </div>

                                <div className="flex items-center gap-2">
                                  <Clock className="h-4 w-4 text-gray-600" />
                                  {booking.time || 'TBD'}
                                </div>

                                <Badge className={getStatusColor(booking.status)}>
                                  {booking.status}
                                </Badge>
                              </div>

                              {/* Appointment Details */}
                              {booking.metadata && Object.keys(booking.metadata).length > 0 && (
                                <div className="mt-4 p-3 bg-gray-50 rounded-lg text-sm">
                                  <p className="font-semibold mb-2">Form Responses:</p>
                                  <div className="space-y-1 text-gray-700">
                                    {Object.entries(booking.metadata).map(([key, value]) => (
                                      <p key={key}><strong>{key.replace(/_/g, " ")}:</strong> {String(value)}</p>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {booking.notes && (
                                <div className="mt-2 sm:mt-3 text-xs sm:text-sm text-gray-600">
                                  <strong>Notes:</strong> {booking.notes}
                                </div>
                              )}
                            </div>

                            {/* Right: Actions */}
                            <div className="flex flex-row sm:flex-col gap-2 sm:min-w-[140px]">
                              <Select
                                value={booking.status}
                                onValueChange={(value) => updateBookingStatus(booking.id, value)}
                              >
                                <SelectTrigger className="h-10 sm:h-9">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="pending">Pending</SelectItem>
                                  <SelectItem value="confirmed">Confirmed</SelectItem>
                                  <SelectItem value="completed">Completed</SelectItem>
                                  <SelectItem value="cancelled">Cancelled</SelectItem>
                                </SelectContent>
                              </Select>

                              <Button
                                variant="outline"
                                size="sm"
                                className="h-10 sm:h-9 flex-1 sm:flex-none"
                                onClick={() => setSelectedBooking(booking)}
                              >
                                <span className="sm:hidden">Details</span>
                                <span className="hidden sm:inline">View Details</span>
                              </Button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })
                )}
              </div>
            </TabsContent>
          </Tabs>

          {/* Details Drawer */}
          <Drawer open={!!selectedBooking} onOpenChange={(open) => !open && setSelectedBooking(null)}>
            <DrawerContent>
              <DrawerHeader>
                <DrawerTitle>Booking Details</DrawerTitle>
                <DrawerDescription>
                  Full appointment information and questionnaire responses.
                </DrawerDescription>
              </DrawerHeader>

              {selectedBooking && (
                <div className="px-4 sm:px-6 py-4 space-y-4 max-h-[70vh] overflow-y-auto">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                    <div>
                      <p className="text-sm text-gray-500">Customer</p>
                      <p className="text-lg font-semibold">{selectedBooking.customer_name}</p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-500">Phone</p>
                      <p className="text-lg font-medium">{selectedBooking.customer_phone}</p>
                    </div>
                    {selectedBooking.customer_email && (
                      <div>
                        <p className="text-sm text-gray-500">Email</p>
                        <p className="text-lg font-medium">{selectedBooking.customer_email}</p>
                      </div>
                    )}
                    <div>
                      <p className="text-sm text-gray-500">Status</p>
                      <Badge className={getStatusColor(selectedBooking.status)}>
                        {selectedBooking.status}
                      </Badge>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-gray-600" />
                      {format(new Date(selectedBooking.date || ''), "MMM dd, yyyy")}
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-gray-600" />
                      {selectedBooking.time || 'TBD'}
                    </div>
                    <div className="flex items-center gap-2">
                      {getServiceIcon(selectedBooking.service_key)}
                      <span>{getServiceName(selectedBooking.service_key)}</span>
                    </div>
                    {selectedBooking.notes && (
                      <div className="md:col-span-2">
                        <p className="text-sm text-gray-500">Notes</p>
                        <p className="text-sm text-gray-700 whitespace-pre-wrap">{selectedBooking.notes}</p>
                      </div>
                    )}
                  </div>

                  <div className="border-t pt-4">
                    <p className="text-sm font-semibold text-gray-700 mb-2">Form Responses</p>
                    {(() => {
                      const responses = selectedBooking.metadata || {};
                      const entries = Object.entries(responses).filter(([key, value]) =>
                        value !== null && value !== undefined && value !== ""
                      );

                      if (entries.length === 0) {
                        return <p className="text-sm text-gray-500">No form responses recorded for this booking.</p>;
                      }

                      return (
                        <div className="space-y-2">
                          {entries.map(([key, value]) => (
                            <div key={key} className="flex flex-col">
                              <span className="text-xs uppercase text-gray-400">{key.replace(/_/g, " ")}</span>
                              <span className="text-sm text-gray-700 whitespace-pre-wrap">{String(value)}</span>
                            </div>
                          ))}
                        </div>
                      );
                    })()}
                  </div>
                </div>
              )}

              <DrawerFooter>
                <DrawerClose asChild>
                  <Button variant="outline">Close</Button>
                </DrawerClose>
              </DrawerFooter>
            </DrawerContent>
          </Drawer>
        </div>
      </div>
    </div>
  );
}
