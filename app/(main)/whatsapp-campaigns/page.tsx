"use client";
export const dynamic = "force-dynamic";

import { useState, useEffect } from "react";
import { useUser } from "@/context/UserContext";
import Header from "@/components/header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import { 
  Plus, Send, Search, CheckCircle2, Clock, 
  Users, TrendingUp, MessageSquare, Eye, Trash2,
  Upload, Download, Filter
} from "lucide-react";
import { motion } from "framer-motion";
import { format, parseISO } from "date-fns";
import { supabase } from "@/lib/supabase";

interface Campaign {
  id: string;
  campaign_name: string;
  template_name: string;
  status: string;
  total_recipients: number;
  sent_count: number;
  delivered_count: number;
  read_count: number;
  replied_count: number;
  created_at: string;
}

interface Lead {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  ai_name?: string | null;
}

interface Template {
  id: string; // Meta template ID for display
  db_id: string; // Supabase UUID - THIS is what we send to backend
  name: string;
  status: string;
  category?: string;
}

interface AI {
  id: string;
  ai_name: string;
}

export default function WhatsAppCampaignsPage() {
  const { user } = useUser();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [selectedLeads, setSelectedLeads] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [selectedCampaign, setSelectedCampaign] = useState<Campaign | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  // Form state
  const [campaignName, setCampaignName] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState("");
  const [selectedAi, setSelectedAi] = useState("");
  const [sending, setSending] = useState(false);
  const [sendProgress, setSendProgress] = useState(0);

  // Real data
  const [templates, setTemplates] = useState<Template[]>([]);
  const [ais, setAis] = useState<AI[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(false);

  const fetchAIs = async () => {
    if (!user?.id) return;
    try {
      const { data, error } = await supabase
        .from("business_info")
        .select("id, ai_name")
        .eq("user_id", user.id);

      if (!error && data) {
        setAis(data);
        // Auto-select first AI if available
        if (data.length > 0 && !selectedAi) {
          setSelectedAi(data[0].id);
        }
      }
    } catch (error) {
      console.error("Error fetching AIs:", error);
    }
  };

  const fetchTemplates = async (aiId: string) => {
    if (!aiId) return;
    setLoadingTemplates(true);
    try {
      const response = await fetch(`/api/whatsapp/templates/list?ai_id=${aiId}&status=APPROVED`);
      const data = await response.json();
      
      if (data.success && data.templates) {
        // Map templates to ensure we have db_id (Supabase UUID)
        const mapped = data.templates
          .filter((t: any) => t.db_id) // Only include templates saved in our DB
          .map((t: any) => ({
            id: t.id, // Meta template ID
            db_id: t.db_id, // Supabase UUID (required for campaign creation)
            name: t.name,
            status: t.status,
            category: t.category
          }));
        setTemplates(mapped);
      } else {
        setTemplates([]);
      }
    } catch (error) {
      console.error("Error fetching templates:", error);
      toast.error("Failed to load templates");
    } finally {
      setLoadingTemplates(false);
    }
  };

  const fetchCampaigns = async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const aiParam = selectedAi ? `?ai_id=${selectedAi}` : "";
      const response = await fetch(`/api/whatsapp/campaigns/list${aiParam}`);
      const data = await response.json();
      
      if (data.success && data.campaigns) {
        setCampaigns(data.campaigns);
      } else {
        setCampaigns([]);
      }
    } catch (error) {
      console.error("Error fetching campaigns:", error);
      toast.error("Failed to load campaigns");
    } finally {
      setLoading(false);
    }
  };

  const fetchLeads = async () => {
    if (!user?.id) return;
    try {
      const { data, error } = await supabase
        .from("end_users")
        .select("id, name, email, phone")
        .eq("client_id", user.id)
        .not("phone", "is", null);

      if (!error && data) {
        setLeads(data);
      }
    } catch (error) {
      console.error("Error fetching leads:", error);
    }
  };

  useEffect(() => {
    if (user?.id) {
      fetchAIs();
      fetchLeads();
    }
  }, [user]);

  useEffect(() => {
    if (selectedAi) {
      fetchTemplates(selectedAi);
      fetchCampaigns();
    }
  }, [selectedAi]);

  const filteredLeads = leads.filter(lead => 
    searchQuery === "" || 
    lead.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    lead.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    lead.phone?.includes(searchQuery)
  );

  const handleSelectAll = () => {
    if (selectedLeads.size === filteredLeads.length) {
      setSelectedLeads(new Set());
    } else {
      setSelectedLeads(new Set(filteredLeads.map(l => l.id)));
    }
  };

  const handleSendCampaign = async () => {
    if (!campaignName.trim()) {
      toast.error("Campaign name is required");
      return;
    }
    if (!selectedAi) {
      toast.error("Please select an AI");
      return;
    }
    if (!selectedTemplate) {
      toast.error("Please select a template");
      return;
    }
    if (selectedLeads.size === 0) {
      toast.error("Please select at least one recipient");
      return;
    }

    setSending(true);
    setSendProgress(10);

    try {
      // Step 1: Create campaign
      // Find the selected template to get its db_id
      const template = templates.find(t => t.db_id === selectedTemplate);
      if (!template) {
        throw new Error("Selected template not found");
      }

      const createResponse = await fetch("/api/whatsapp/campaigns/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ai_id: selectedAi,
          campaign_name: campaignName,
          template_id: template.db_id, // Use Supabase UUID, not Meta ID
          lead_ids: Array.from(selectedLeads)
        })
      });

      const createData = await createResponse.json();
      setSendProgress(30);

      if (!createData.success) {
        throw new Error(createData.error || "Failed to create campaign");
      }

      // Step 2: Send campaign
      const sendResponse = await fetch("/api/whatsapp/campaigns/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          campaign_id: createData.campaign_id
        })
      });

      const sendData = await sendResponse.json();
      setSendProgress(100);

      if (!sendData.success) {
        throw new Error(sendData.error || "Failed to send campaign");
      }

      toast.success(`Campaign sent! ${sendData.sent_count} messages sent, ${sendData.failed_count} failed.`);
      setCreateDialogOpen(false);
      fetchCampaigns();
      
      // Reset form
      setCampaignName("");
      setSelectedTemplate("");
      setSelectedLeads(new Set());
    } catch (error: any) {
      console.error("Campaign error:", error);
      toast.error(error.message || "Failed to send campaign");
    } finally {
      setSending(false);
      setSendProgress(0);
    }
  };

  const stats = campaigns.reduce((acc, c) => ({
    total_sent: acc.total_sent + c.sent_count,
    total_delivered: acc.total_delivered + c.delivered_count,
    total_read: acc.total_read + c.read_count,
    total_replied: acc.total_replied + c.replied_count,
  }), { total_sent: 0, total_delivered: 0, total_read: 0, total_replied: 0 });

  return (
    <div className="min-h-screen bg-white">
      <Header 
        title="WhatsApp Campaigns" 
        description="Send bulk messages and track campaign performance"
        showTitleInHeader={false}
      />
      
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Total Sent</p>
                    <p className="text-2xl font-bold text-gray-900">{stats.total_sent}</p>
                  </div>
                  <Send className="h-8 w-8 text-blue-400" />
                </div>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Delivered</p>
                    <p className="text-2xl font-bold text-emerald-600">{stats.total_delivered}</p>
                  </div>
                  <CheckCircle2 className="h-8 w-8 text-emerald-400" />
                </div>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Read</p>
                    <p className="text-2xl font-bold text-purple-600">{stats.total_read}</p>
                  </div>
                  <Eye className="h-8 w-8 text-purple-400" />
                </div>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Replied</p>
                    <p className="text-2xl font-bold text-orange-600">{stats.total_replied}</p>
                  </div>
                  <MessageSquare className="h-8 w-8 text-orange-400" />
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* Create Campaign Button */}
        <div className="mb-6">
          <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
            <Button onClick={() => setCreateDialogOpen(true)} className="bg-emerald-600 hover:bg-emerald-700">
              <Plus className="h-4 w-4 mr-2" />
              Create Campaign
            </Button>

            <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Create Bulk Campaign</DialogTitle>
                <DialogDescription>Select recipients and template to send bulk WhatsApp messages</DialogDescription>
              </DialogHeader>

              <div className="space-y-6 py-4">
                {/* Campaign Name */}
                <div className="space-y-2">
                  <Label htmlFor="campaignName">Campaign Name *</Label>
                  <Input
                    id="campaignName"
                    placeholder="e.g., Summer Sale 2024"
                    value={campaignName}
                    onChange={(e) => setCampaignName(e.target.value)}
                  />
                </div>

                {/* AI Selection */}
                <div className="space-y-2">
                  <Label htmlFor="ai">Select WhatsApp Number *</Label>
                  <Select value={selectedAi} onValueChange={(val) => {
                    setSelectedAi(val);
                    setSelectedTemplate(""); // Reset template when AI changes
                  }}>
                    <SelectTrigger id="ai">
                      <SelectValue placeholder="Choose a WhatsApp number" />
                    </SelectTrigger>
                    <SelectContent>
                      {ais.map(ai => (
                        <SelectItem key={ai.id} value={ai.id}>{ai.ai_name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Template Selection */}
                <div className="space-y-2">
                  <Label htmlFor="template">Select Template *</Label>
                  <Select 
                    value={selectedTemplate} 
                    onValueChange={setSelectedTemplate}
                    disabled={!selectedAi || loadingTemplates}
                  >
                    <SelectTrigger id="template">
                      <SelectValue placeholder={
                        !selectedAi ? "Select a WhatsApp number first" :
                        loadingTemplates ? "Loading templates..." :
                        templates.length === 0 ? "No approved templates" :
                        "Choose an approved template"
                      } />
                    </SelectTrigger>
                    <SelectContent>
                      {templates.map(t => (
                        <SelectItem key={t.db_id} value={t.db_id}>
                          {t.name} {t.category && `(${t.category})`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Recipients */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label>Select Recipients *</Label>
                    <Badge variant="secondary">{selectedLeads.size} selected</Badge>
                  </div>

                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      placeholder="Search by name, email, or phone..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-10"
                    />
                  </div>

                  <div className="flex items-center space-x-2 py-2">
                    <Checkbox
                      id="selectAll"
                      checked={selectedLeads.size === filteredLeads.length && filteredLeads.length > 0}
                      onCheckedChange={handleSelectAll}
                    />
                    <Label htmlFor="selectAll" className="text-sm font-medium cursor-pointer">
                      Select All ({filteredLeads.length})
                    </Label>
                  </div>

                  <ScrollArea className="h-[300px] border rounded-lg p-3">
                    <div className="space-y-2">
                      {filteredLeads.map((lead) => (
                        <div key={lead.id} className="flex items-center space-x-2 p-2 hover:bg-gray-50 rounded">
                          <Checkbox
                            id={lead.id}
                            checked={selectedLeads.has(lead.id)}
                            onCheckedChange={(checked) => {
                              const newSelected = new Set(selectedLeads);
                              if (checked) {
                                newSelected.add(lead.id);
                              } else {
                                newSelected.delete(lead.id);
                              }
                              setSelectedLeads(newSelected);
                            }}
                          />
                          <Label htmlFor={lead.id} className="flex-1 cursor-pointer">
                            <div className="flex items-center justify-between">
                              <div>
                                <p className="font-medium text-sm">{lead.name || "Unknown"}</p>
                                <p className="text-xs text-gray-500">
                                  {lead.email || lead.phone}
                                </p>
                              </div>
                              <span className="text-xs text-gray-400">{lead.phone}</span>
                            </div>
                          </Label>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                </div>

                {sending && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span>Sending messages...</span>
                      <span>{sendProgress}%</span>
                    </div>
                    <Progress value={sendProgress} className="h-2" />
                  </div>
                )}
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setCreateDialogOpen(false)} disabled={sending}>
                  Cancel
                </Button>
                <Button onClick={handleSendCampaign} disabled={sending} className="bg-emerald-600 hover:bg-emerald-700">
                  {sending ? "Sending..." : `Send to ${selectedLeads.size} Recipients`}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        {/* Campaigns List */}
        <Card>
          <CardHeader>
            <CardTitle>Campaign History</CardTitle>
            <CardDescription>Track performance of your WhatsApp campaigns</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-center py-12">
                <Clock className="h-8 w-8 animate-spin mx-auto text-gray-400 mb-3" />
                <p className="text-gray-500">Loading campaigns...</p>
              </div>
            ) : campaigns.length === 0 ? (
              <div className="text-center py-12">
                <Send className="h-12 w-12 mx-auto text-gray-300 mb-3" />
                <p className="text-gray-500 mb-2">No campaigns yet</p>
                <Button variant="outline" onClick={() => setCreateDialogOpen(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Create Your First Campaign
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                {campaigns.map((campaign) => (
                  <motion.div
                    key={campaign.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="border rounded-lg p-4 hover:shadow-md transition-shadow"
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <h3 className="font-semibold text-gray-900">{campaign.campaign_name}</h3>
                        <p className="text-sm text-gray-500">Template: {campaign.template_name}</p>
                      </div>
                      <Badge variant={campaign.status === "COMPLETED" ? "default" : "secondary"}>
                        {campaign.status}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 mb-3">
                      <div>
                        <p className="text-xs text-gray-500">Recipients</p>
                        <p className="text-lg font-semibold">{campaign.total_recipients}</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500">Sent</p>
                        <p className="text-lg font-semibold text-blue-600">{campaign.sent_count}</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500">Delivered</p>
                        <p className="text-lg font-semibold text-emerald-600">{campaign.delivered_count}</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500">Read</p>
                        <p className="text-lg font-semibold text-purple-600">{campaign.read_count}</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500">Replied</p>
                        <p className="text-lg font-semibold text-orange-600">{campaign.replied_count}</p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs text-gray-500">
                      <span>Created {format(parseISO(campaign.created_at), "MMM d, yyyy 'at' h:mm a")}</span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedCampaign(campaign);
                          setViewDialogOpen(true);
                        }}
                      >
                        <Eye className="h-3 w-3 mr-1" />
                        View Details
                      </Button>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Campaign Details Dialog */}
        <Dialog
          open={viewDialogOpen}
          onOpenChange={(open) => {
            setViewDialogOpen(open);
            if (!open) {
              setSelectedCampaign(null);
            }
          }}
        >
          <DialogContent className="max-w-xl">
            <DialogHeader>
              <DialogTitle>{selectedCampaign?.campaign_name || "Campaign Details"}</DialogTitle>
              <DialogDescription>
                {selectedCampaign?.created_at
                  ? `Created ${format(parseISO(selectedCampaign.created_at), "MMM d, yyyy 'at' h:mm a")}`
                  : "Detailed performance for this campaign."}
              </DialogDescription>
            </DialogHeader>

            {selectedCampaign ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="rounded-lg border p-3">
                    <p className="text-xs text-gray-500">Recipients</p>
                    <p className="text-lg font-semibold">{selectedCampaign.total_recipients}</p>
                  </div>
                  <div className="rounded-lg border p-3">
                    <p className="text-xs text-gray-500">Sent</p>
                    <p className="text-lg font-semibold text-blue-600">{selectedCampaign.sent_count}</p>
                  </div>
                  <div className="rounded-lg border p-3">
                    <p className="text-xs text-gray-500">Delivered</p>
                    <p className="text-lg font-semibold text-emerald-600">{selectedCampaign.delivered_count}</p>
                  </div>
                  <div className="rounded-lg border p-3">
                    <p className="text-xs text-gray-500">Read</p>
                    <p className="text-lg font-semibold text-purple-600">{selectedCampaign.read_count}</p>
                  </div>
                  <div className="rounded-lg border p-3">
                    <p className="text-xs text-gray-500">Replied</p>
                    <p className="text-lg font-semibold text-orange-600">{selectedCampaign.replied_count}</p>
                  </div>
                  <div className="rounded-lg border p-3">
                    <p className="text-xs text-gray-500">Status</p>
                    <Badge variant={selectedCampaign.status === "COMPLETED" ? "default" : "secondary"}>
                      {selectedCampaign.status}
                    </Badge>
                  </div>
                </div>

                <div className="space-y-2 text-sm text-gray-600">
                  <p><span className="font-medium text-gray-700">Template:</span> {selectedCampaign.template_name}</p>
                  {selectedCampaign.started_at && (
                    <p>
                      <span className="font-medium text-gray-700">Started:</span>{" "}
                      {format(parseISO(selectedCampaign.started_at), "MMM d, yyyy 'at' h:mm a")}
                    </p>
                  )}
                  {selectedCampaign.completed_at && (
                    <p>
                      <span className="font-medium text-gray-700">Completed:</span>{" "}
                      {format(parseISO(selectedCampaign.completed_at), "MMM d, yyyy 'at' h:mm a")}
                    </p>
                  )}
                  {selectedCampaign.scheduled_at && (
                    <p>
                      <span className="font-medium text-gray-700">Scheduled:</span>{" "}
                      {format(parseISO(selectedCampaign.scheduled_at), "MMM d, yyyy 'at' h:mm a")}
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-sm text-gray-500">Select a campaign to view its details.</p>
            )}

            <DialogFooter>
              <Button variant="outline" onClick={() => setViewDialogOpen(false)}>Close</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
