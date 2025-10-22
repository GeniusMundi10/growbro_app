"use client"

// Add these export directives to prevent prerendering issues
export const dynamic = 'force-dynamic';
export const dynamicParams = true;

import React, { useState, useEffect } from "react"
import { useUser } from "@/context/UserContext"
import { toast } from "sonner"
import {
  ChevronDown,
  Download,
  Edit,
  MessageSquare,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Search,
  Upload,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import Link from "next/link"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { formatDistanceToNow } from "date-fns"
import Header from "@/components/header"
// Remove direct Supabase imports
// import { getCurrentUser, getLeads, createLead } from "@/lib/supabase"
type LeadRow = {
  chat_id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  ai_name: string | null;
  ai_id?: string | null;
  end_user_id?: string;
  hubspot_synched: boolean; // Now available for all sources
  hubspot_contact_id?: string;
  source?: string; // 'chat' or 'end_users'
};

import { supabase } from "@/lib/supabase";

export default function SalesLeadsPage() {
  const { user, loading: userLoading } = useUser();
  const [leads, setLeads] = useState<LeadRow[]>([]);
  const [aiOptions, setAIOptions] = useState<{ value: string; label: string }[]>([{ value: "all", label: "All AI" }]);
  const [aiFilter, setAIFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [hubspotConnectionByAi, setHubspotConnectionByAi] = useState<Record<string, boolean>>({});
  const [query, setQuery] = useState("");

  const fileInputRef = React.useRef<HTMLInputElement>(null);

  // Upload leads state
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ processed: number; total: number } | null>(null);
  const [selectedAiForUpload, setSelectedAiForUpload] = useState<string>("default");
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<any>(null);
  const [selectedAiForEdit, setSelectedAiForEdit] = useState<string>("");

  // Memoized fetch function for use in both useEffect and refresh button
  const fetchLeadsAndAIs = React.useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);

    try {
      // Query both sources: chat_history (existing conversations) and end_users (direct uploads + synced)
      const [chatHistoryResult, endUsersResult] = await Promise.all([
        supabase
          .from("chat_history")
          .select("name,email,phone,chat_id,ai_name,ai_id,end_user_id")
          .eq("user_id", user.id),
        supabase
          .from("end_users")
          .select("id, name, email, phone, ai_id, hubspot_synched, hubspot_contact_id, created_at")
          .eq("client_id", user.id)
      ]);

      // Combine results from both sources
      const allLeads = [];

      // Process chat history leads
      if (!chatHistoryResult.error && chatHistoryResult.data) {
        // Get sync status for chat leads that have end_user_id
        const chatLeadsWithEndUserIds = chatHistoryResult.data.filter(l => l.end_user_id);
        let syncStatusMap: Record<string, boolean> = {};
        
        if (chatLeadsWithEndUserIds.length > 0) {
          const endUserIds = chatLeadsWithEndUserIds.map(l => l.end_user_id);
          const { data: syncData } = await supabase
            .from("end_users")
            .select("id, hubspot_synched")
            .in("id", endUserIds);
          
          if (syncData) {
            syncStatusMap = Object.fromEntries(
              syncData.map((record: any) => [record.id, record.hubspot_synched])
            );
          }
        }

        allLeads.push(...chatHistoryResult.data.map(lead => ({
          ...lead,
          hubspot_synched: lead.end_user_id ? syncStatusMap[lead.end_user_id] : false,
          source: 'chat'
        })));
      }

      // Process end_users leads (uploaded leads that aren't from chat)
      if (!endUsersResult.error && endUsersResult.data) {
        // Get AI names for end_users leads
        const endUserAiIds = Array.from(new Set((endUsersResult.data || []).map(l => l.ai_id).filter(Boolean)));
        let endUserAiNamesMap: Record<string, string> = {};
        if (endUserAiIds.length > 0) {
          const { data: aiData } = await supabase
            .from("business_info")
            .select("id, ai_name")
            .in("id", endUserAiIds);
          if (aiData) {
            endUserAiNamesMap = Object.fromEntries(
              aiData.map((ai: any) => [ai.id, ai.ai_name])
            );
          }
        }

        // Add end_users leads that don't already exist in chat_history
        const chatEndUserIds = new Set(
          (chatHistoryResult.data || [])
            .map(l => l.end_user_id)
            .filter(Boolean)
        );

        const uniqueEndUsers = (endUsersResult.data || [])
          .filter(endUser => !chatEndUserIds.has(endUser.id))
          .map((endUser: any) => ({
            chat_id: `enduser_${endUser.id}`,
            name: endUser.name,
            email: endUser.email,
            phone: endUser.phone,
            ai_name: endUser.ai_id ? endUserAiNamesMap[endUser.ai_id] : null,
            ai_id: endUser.ai_id,
            end_user_id: endUser.id,
            hubspot_synched: endUser.hubspot_synched,
            hubspot_contact_id: endUser.hubspot_contact_id,
            source: 'end_users'
          }));

        allLeads.push(...uniqueEndUsers);
      }

      console.log("Combined leads data:", allLeads);

      if (chatHistoryResult.error || endUsersResult.error) {
        console.error("Database errors:", {
          chatHistory: chatHistoryResult.error,
          endUsers: endUsersResult.error
        });
        if (chatHistoryResult.error) {
          toast.error("Failed to load chat leads. Please try again later.");
        }
        if (endUsersResult.error) {
          toast.error("Failed to load uploaded leads. Please try again later.");
        }
        return;
      }

      // Filter leads that have at least one contact field
      const filtered = allLeads.filter((row: any) => row.name || row.email || row.phone);

      // Deduplicate leads by email (or phone if email is missing)
      const seen = new Set<string>();
      const deduped = filtered.filter((row: any) => {
        const key = row.email?.toLowerCase() || row.phone || row.chat_id;
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      });

      setLeads(deduped);

      // Fetch per-AI HubSpot connection status
      try {
        const aiIdsForStatus = Array.from(new Set((deduped || []).map((l: any) => l.ai_id).filter(Boolean)));
        if (aiIdsForStatus.length > 0) {
          const entries = await Promise.all(
            aiIdsForStatus.map(async (id: string) => {
              try {
                const res = await fetch(`/api/hubspot/status?ai_id=${encodeURIComponent(id)}`);
                const j = await res.json();
                return [id, !!j.connected] as const;
              } catch {
                return [id, false] as const;
              }
            })
          );
          setHubspotConnectionByAi(Object.fromEntries(entries));
        } else {
          setHubspotConnectionByAi({});
        }
      } catch {
        setHubspotConnectionByAi({});
      }

      const aiSet = new Set<string>();
      deduped.forEach((row: any) => {
        if (row.ai_name) aiSet.add(row.ai_name);
      });
      setAIOptions([{ value: "all", label: "All AI" }, ...Array.from(aiSet).map(ai => ({ value: ai, label: ai }))]);

    } catch (error) {
      console.error("Unexpected error:", error);
      toast.error("Failed to load leads. Please try again later.");
      setLeads([]);
    } finally {
      setLoading(false);
    }
  }, []);

  // Function to upload and process leads from CSV
  const uploadLeads = async (file: File) => {
    if (!file || !user?.id) return;

    setUploading(true);
    setUploadProgress({ processed: 0, total: 0 });

    try {
      // Get all user's AIs for assignment
      const { data: userAIs, error: aiError } = await supabase
        .from("business_info")
        .select("id, ai_name")
        .eq("user_id", user.id)
        .order("created_at", { ascending: true });

      if (aiError) {
        console.error("Error fetching user AIs:", aiError);
        throw new Error("Failed to get your AI configuration");
      }

      // Determine which AI to assign based on selection
      let aiIdToAssign = null;
      if (selectedAiForUpload !== "default" && selectedAiForUpload !== "none") {
        aiIdToAssign = selectedAiForUpload;
      } else if (selectedAiForUpload === "default" && userAIs && userAIs.length > 0) {
        aiIdToAssign = userAIs[0].id; // First AI as default
      }

      // Read file content
      const text = await file.text();
      const lines = text.split('\n').filter(line => line.trim());

      if (lines.length < 2) {
        throw new Error('CSV file must have at least a header row and one data row');
      }

      // Parse CSV (simple parser - assumes comma-separated)
      const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
      const dataRows = lines.slice(1);

      // Validate headers - look for name, email, phone columns
      const nameIndex = headers.findIndex(h => h.includes('name'));
      const emailIndex = headers.findIndex(h => h.includes('email'));
      const phoneIndex = headers.findIndex(h => h.includes('phone'));

      if (nameIndex === -1 && emailIndex === -1 && phoneIndex === -1) {
        throw new Error('CSV must contain at least one of: name, email, or phone columns');
      }

      setUploadProgress({ processed: 0, total: dataRows.length });

      const leadsToInsert = [];
      let processed = 0;
      let validLeads = 0;

      for (const row of dataRows) {
        processed++;
        setUploadProgress({ processed, total: dataRows.length });

        const columns = row.split(',').map(col => col.trim().replace(/^"|"$/g, '')); // Remove quotes

        const name = nameIndex >= 0 ? columns[nameIndex] : null;
        const email = emailIndex >= 0 ? columns[emailIndex] : null;
        const phone = phoneIndex >= 0 ? columns[phoneIndex] : null;

        // Skip empty rows
        if (!name && !email && !phone) continue;

        // Validate email format if provided
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          console.warn(`Invalid email format: ${email}, skipping row`);
          continue;
        }

        // Create lead object for end_users table
        const lead = {
          client_id: user.id, // user.id maps to client_id in end_users
          name: name || null,
          email: email || null,
          phone: phone || null,
          ai_id: aiIdToAssign, // Use selected AI
          hubspot_synched: false, // Not synced initially
          hubspot_contact_id: null,
        };

        leadsToInsert.push(lead);
        validLeads++;
      }

      if (leadsToInsert.length === 0) {
        throw new Error('No valid leads found in the CSV file');
      }

      // Insert leads in batches to avoid payload size limits
      const batchSize = 100;
      let inserted = 0;

      for (let i = 0; i < leadsToInsert.length; i += batchSize) {
        const batch = leadsToInsert.slice(i, i + batchSize);
        const { data, error } = await supabase
          .from('end_users')
          .insert(batch)
          .select();

        if (error) {
          console.error('Batch insert error:', error);
          throw new Error(`Failed to insert batch ${Math.floor(i/batchSize) + 1}: ${error.message}`);
        }

        inserted += data?.length || 0;
      }

      toast.success(`Successfully uploaded ${inserted} leads!`);
      setUploadDialogOpen(false);
      setSelectedAiForUpload("default"); // Reset for next upload

      // Reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }

      // Refresh the leads list
      await fetchLeadsAndAIs();

    } catch (error) {
      console.error('Upload error:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to upload leads');
    } finally {
      setUploading(false);
      setUploadProgress(null);
    }
  };

  // Function to edit lead (change AI assignment)
  const editLead = async () => {
    if (!editingLead || !user?.id) return;

    try {
      setLoading(true);

      // Determine AI ID to assign
      let aiIdToAssign = null;
      if (selectedAiForEdit !== "none") {
        aiIdToAssign = selectedAiForEdit;
      }

      // Update the lead in end_users table
      const { error } = await supabase
        .from('end_users')
        .update({ ai_id: aiIdToAssign })
        .eq('id', editingLead.end_user_id)
        .eq('client_id', user.id);

      if (error) {
        console.error('Error updating lead:', error);
        toast.error('Failed to update lead');
        return;
      }

      toast.success('Lead updated successfully!');
      setEditDialogOpen(false);
      setEditingLead(null);
      setSelectedAiForEdit("");

      // Refresh the leads list
      await fetchLeadsAndAIs();

    } catch (error) {
      console.error('Edit error:', error);
      toast.error('Failed to update lead');
    } finally {
      setLoading(false);
    }
  };

  // Function to open edit dialog for a lead
  const openEditDialog = (lead: any) => {
    setEditingLead(lead);
    setSelectedAiForEdit(lead.ai_id || "none");
    setEditDialogOpen(true);
  };

  useEffect(() => {
    if (!userLoading && user?.id) {
      fetchLeadsAndAIs();
    }
  }, [fetchLeadsAndAIs, userLoading, user]);

  const [hubspotConnected, setHubspotConnected] = useState<boolean | null>(null);

  useEffect(() => {
    // Check HubSpot connection status on mount
    (async () => {
      try {
        const res = await fetch("/api/hubspot/status");
        const data = await res.json();
        setHubspotConnected(!!data.connected);
      } catch (err) {
        setHubspotConnected(false);
      }
    })();
  }, []);

  const filteredLeads = leads.filter(row => aiFilter === "all" || row.ai_name === aiFilter);
  const searchedLeads = filteredLeads.filter((l) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      (l.name || "").toLowerCase().includes(q) ||
      (l.email || "").toLowerCase().includes(q) ||
      (l.phone || "").toLowerCase().includes(q) ||
      (l.ai_name || "").toLowerCase().includes(q)
    );
  });
  const totalLeads = filteredLeads.length;
  const syncedCount = filteredLeads.filter((l) => !!l.hubspot_synched).length;
  const unsyncedCount = totalLeads - syncedCount;

  if (loading || hubspotConnected === null) {
    return <div className="p-6 text-center">Loading leads...</div>;
  }

  return (
    <div className="min-h-screen bg-white">
      <Header 
        title="Sales Leads" 
        description="Qualified contacts captured by your AI assistants. Filter, export, and sync to HubSpot in one place."
        showTitleInHeader={false}
      />
      <TooltipProvider>
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 lg:py-8">
          <div className="space-y-4 sm:space-y-6">
            {hubspotConnected === false && (
              <Card className="border-yellow-200 bg-yellow-50/70">
                <CardContent className="py-4 flex flex-col md:flex-row items-center justify-between gap-3">
                  <div className="text-yellow-800 text-sm md:text-base font-medium">You are not connected to HubSpot. Connect your account to sync leads.</div>
                  <Button
                    className="bg-orange-600 hover:bg-orange-700 text-white"
                    onClick={() => (window.location.href = "/integrations")}
                  >
                    Connect HubSpot
                  </Button>
                </CardContent>
              </Card>
            )}

            {/* Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Total Leads</CardDescription>
                  <CardTitle className="text-2xl">{totalLeads}</CardTitle>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Synced to HubSpot</CardDescription>
                  <CardTitle className="text-2xl text-emerald-600">{syncedCount}</CardTitle>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Not Yet Synced</CardDescription>
                  <CardTitle className="text-2xl text-slate-700">{unsyncedCount}</CardTitle>
                </CardHeader>
              </Card>
            </div>

            {/* Filters & Actions */}
            <Card className="shadow-sm">
              <CardContent className="py-4">
                <div className="flex flex-col md:flex-row gap-3 md:items-center md:justify-between">
                  <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                      <span className="text-sm text-muted-foreground whitespace-nowrap">Filter by AI:</span>
                      <Select value={aiFilter} onValueChange={(v) => setAIFilter(v)}>
                        <SelectTrigger className="w-full sm:w-[200px]">
                          <SelectValue placeholder="All AI" />
                        </SelectTrigger>
                        <SelectContent>
                          {aiOptions.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="relative w-full sm:w-auto">
                      <Input
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Search name, email, phone, AI"
                        className="w-full sm:w-[260px]"
                      />
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setUploadDialogOpen(true)}
                        >
                          <Upload className="h-4 w-4 mr-1" /> Upload Leads
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Upload leads from CSV file</TooltipContent>
                    </Tooltip>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            const csvRows = [
                              ["Visitor Name", "Email ID", "Phone Number"],
                              ...searchedLeads.map((l) => [l.name ?? "", l.email ?? "", l.phone ?? ""]),
                            ];
                            const escapeCSV = (v: string) => '"' + (v || '').replace(/"/g, '""') + '"';
                            const csvContent = '\uFEFF' + csvRows.map((row) => row.map(escapeCSV).join(",")).join("\r\n");
                            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = 'sales_leads.csv';
                            document.body.appendChild(a);
                            a.click();
                            document.body.removeChild(a);
                            URL.revokeObjectURL(url);
                          }}
                        >
                          <Download className="h-4 w-4 mr-1" /> Export CSV ({searchedLeads.length})
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Export filtered results</TooltipContent>
                    </Tooltip>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={loading}
                      onClick={() => {
                        setLoading(true);
                        (async () => { await fetchLeadsAndAIs(); })();
                      }}
                    >
                      <RefreshCw className="h-4 w-4 mr-1" /> Refresh
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Leads Table */}
            <Card className="shadow-sm overflow-hidden">
              <CardHeader className="py-4">
                <CardTitle className="text-base">Leads</CardTitle>
                <CardDescription>Contacts captured from conversations</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="bg-white sticky top-0 z-10">Visitor Name</TableHead>
                        <TableHead className="bg-white sticky top-0 z-10">Email</TableHead>
                        <TableHead className="bg-white sticky top-0 z-10">Phone</TableHead>
                        <TableHead className="bg-white sticky top-0 z-10">AI</TableHead>
                        <TableHead className="bg-white sticky top-0 z-10">Status</TableHead>
                        <TableHead className="bg-white sticky top-0 z-10 text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {searchedLeads.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={6} className="text-center py-10 text-muted-foreground">
                            No leads found.
                          </TableCell>
                        </TableRow>
                      ) : (
                        searchedLeads.map((lead) => (
                          <TableRow key={lead.chat_id} className="hover:bg-slate-50/80 transition-colors">
                            <TableCell className="font-medium">{lead.name || "-"}</TableCell>
                            <TableCell>{lead.email || "-"}</TableCell>
                            <TableCell>{lead.phone || "-"}</TableCell>
                            <TableCell>
                              {lead.ai_name ? <Badge variant="outline">{lead.ai_name}</Badge> : "-"}
                            </TableCell>
                            <TableCell>
                              {lead.hubspot_synched ? (
                                <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100">Synced</Badge>
                              ) : (
                                <Badge variant="secondary">Not synced</Badge>
                              )}
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex justify-end gap-2">
                                <Link href={`/chat-history?chatId=${encodeURIComponent(lead.chat_id)}`}>
                                  <Button variant="ghost" size="sm">
                                    <MessageSquare className="h-4 w-4 mr-1" /> View
                                  </Button>
                                </Link>
                                {lead.source === 'end_users' && (
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => openEditDialog(lead)}
                                      >
                                        <Edit className="h-4 w-4 mr-1" /> Edit
                                      </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>Change AI assignment</TooltipContent>
                                  </Tooltip>
                                )}
                                {!lead.hubspot_synched && (
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <span>
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          disabled={!lead.ai_id || !hubspotConnectionByAi[lead.ai_id]}
                                          onClick={async () => {
                                            if (!lead.ai_id || !hubspotConnectionByAi[lead.ai_id]) {
                                              toast.error("Connect HubSpot for this AI in Integrations to enable syncing.");
                                              return;
                                            }
                                            if (!lead.end_user_id) {
                                              toast.error("This lead cannot be synced (missing user ID)");
                                              return;
                                            }
                                            try {
                                              const res = await fetch("/api/hubspot/sync-lead", {
                                                method: "POST",
                                                headers: { "Content-Type": "application/json" },
                                                body: JSON.stringify({ leadId: lead.end_user_id, ai_id: lead.ai_id ?? null })
                                              });
                                              const data = await res.json();
                                              if (res.ok && data.success) {
                                                toast.success("Lead synced to HubSpot!");
                                                // Refresh the leads data to update sync status
                                                await fetchLeadsAndAIs();
                                              } else {
                                                if (data.code === "ALREADY_SYNCED") {
                                                  toast.info("This lead has already been synced to HubSpot");
                                                  // Refresh anyway to ensure UI is in sync
                                                  await fetchLeadsAndAIs();
                                                } else {
                                                  toast.error(data.error || "Failed to sync lead to HubSpot");
                                                }
                                              }
                                            } catch (err) {
                                              toast.error("Failed to sync lead to HubSpot");
                                            }
                                          }}
                                        >
                                          Sync to HubSpot
                                        </Button>
                                      </span>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                      {!lead.ai_id || !hubspotConnectionByAi[lead.ai_id]
                                        ? "Connect HubSpot for this AI in Integrations to enable syncing"
                                        : "Sync this lead to the connected HubSpot for this AI"}
                                    </TooltipContent>
                                  </Tooltip>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </TooltipProvider>

      {/* Upload Leads Dialog */}
      <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Upload Leads</DialogTitle>
            <DialogDescription>
              Upload a CSV file containing your leads. The file should have columns for name, email, and/or phone.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Assign to AI:</label>
              <Select value={selectedAiForUpload} onValueChange={setSelectedAiForUpload}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose AI for these leads" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="default">Default AI (first created)</SelectItem>
                  <SelectItem value="none">No AI assignment</SelectItem>
                  {aiOptions.filter(ai => ai.value !== "all").map((ai) => (
                    <SelectItem key={ai.value} value={ai.value}>
                      {ai.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Choose which AI to assign these uploaded leads to for HubSpot syncing.
              </p>
            </div>

            <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
              <Upload className="mx-auto h-12 w-12 text-gray-400 mb-4" />
              <div className="text-sm text-gray-600 mb-2">
                <Button
                  type="button"
                  variant="link"
                  className="p-0 h-auto text-green-600 hover:text-green-500 font-medium"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                >
                  Click to upload
                </Button>
                <span className="text-gray-500"> or drag and drop</span>
                <input
                  ref={fileInputRef}
                  id="file-upload"
                  name="file-upload"
                  type="file"
                  className="sr-only"
                  accept=".csv"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      uploadLeads(file);
                    }
                  }}
                  disabled={uploading}
                />
              </div>
              <p className="text-xs text-gray-500">CSV files only (max 10MB)</p>
            </div>

            {uploadProgress && (
              <div className="space-y-2">
                <div className="flex justify-between text-sm text-gray-600">
                  <span>Processing leads...</span>
                  <span>{uploadProgress.processed} / {uploadProgress.total}</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className="bg-green-600 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${(uploadProgress.processed / uploadProgress.total) * 100}%` }}
                  ></div>
                </div>
              </div>
            )}

            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <h4 className="font-medium text-blue-900 mb-2">CSV Format Requirements:</h4>
              <ul className="text-sm text-blue-800 space-y-1">
                <li>• First row should be headers (Name, Email, Phone)</li>
                <li>• At least one of: name, email, or phone columns required</li>
                <li>• Email format will be validated if provided</li>
                <li>• Empty rows will be skipped</li>
              </ul>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setUploadDialogOpen(false)} disabled={uploading}>
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Lead Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>Edit Lead</DialogTitle>
            <DialogDescription>
              Change the AI assignment for this lead.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">AI Assignment:</label>
              <Select value={selectedAiForEdit} onValueChange={setSelectedAiForEdit}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose AI" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No AI assignment</SelectItem>
                  {aiOptions.filter(ai => ai.value !== "all").map((ai) => (
                    <SelectItem key={ai.value} value={ai.value}>
                      {ai.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {editingLead && (
              <div className="bg-gray-50 rounded-lg p-3 text-sm">
                <div className="font-medium">{editingLead.name || "Unnamed Lead"}</div>
                <div className="text-muted-foreground">{editingLead.email || editingLead.phone || "No contact info"}</div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={editLead} disabled={loading}>
              Update Lead
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
