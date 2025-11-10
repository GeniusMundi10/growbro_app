"use client"

// Add these export directives to prevent prerendering issues
export const dynamic = 'force-dynamic';
export const dynamicParams = true;

import React, { useState, useEffect, useMemo } from "react"
import { useUser } from "@/context/UserContext"
import { toast } from "sonner"
import {
  Archive,
  ArchiveRestore,
  CheckSquare,
  ChevronDown,
  Download,
  Edit,
  MessageSquare,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Search,
  Upload,
  Tag,
  Loader2,
  FileSpreadsheet,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { Label } from "@/components/ui/label"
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
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Checkbox } from "@/components/ui/checkbox"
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
  custom_attributes?: Record<string, any> | null;
  tags?: LeadTag[];
  archived_at?: string | null;
  sheet_sync_status?: string | null;
  sheet_row_number?: number | null;
};

type LeadTag = {
  id: string;
  name: string;
  color?: string | null;
};

const TAG_COLOR_CLASSES: Record<string, string> = {
  default: "bg-slate-100 text-slate-700",
  emerald: "bg-emerald-100 text-emerald-700",
  blue: "bg-sky-100 text-sky-700",
  purple: "bg-violet-100 text-violet-700",
  orange: "bg-orange-100 text-orange-700",
  rose: "bg-rose-100 text-rose-700"
};

import { createClientComponentClient } from "@supabase/auth-helpers-nextjs"

const supabase = createClientComponentClient()

const sanitizeAttributeKey = (header: string) => {
  const normalized = header.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
  return normalized || "custom_field";
};

const formatAttributeLabel = (key: string) => {
  const label = key
    .split("_")
    .filter(Boolean)
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join(" ");
  return label || key;
};

const formatAttributeValue = (value: any) => {
  if (value === null || typeof value === "undefined") return "-";
  if (Array.isArray(value)) {
    return value.length > 0 ? value.join(", ") : "-";
  }
  if (typeof value === "object") {
    const stringified = JSON.stringify(value);
    return stringified === "{}" ? "-" : stringified;
  }
  const stringValue = String(value).trim();
  return stringValue.length > 0 ? stringValue : "-";
};

export default function SalesLeadsPage() {
  const { user, loading: userLoading } = useUser();
  const [leads, setLeads] = useState<LeadRow[]>([]);
  const [aiOptions, setAIOptions] = useState<{ value: string; label: string }[]>([{ value: "all", label: "All AI" }]);
  const [aiFilter, setAIFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [hubspotConnectionByAi, setHubspotConnectionByAi] = useState<Record<string, boolean>>({});
  const [sheetsConnectionByAi, setSheetsConnectionByAi] = useState<Record<string, { spreadsheet_name?: string; worksheet_name?: string } | null>>({});
  const [sheetsSyncingLeads, setSheetsSyncingLeads] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState("");
  const [customColumns, setCustomColumns] = useState<string[]>([]);

  const syncLeadToSheets = React.useCallback(
    async (lead: LeadRow, options: { silent?: boolean } = {}) => {
      const { silent = false } = options;

      if (!lead?.end_user_id) {
        if (!silent) {
          toast.error("This lead cannot be synced because it is missing an end user record.");
        }
        return;
      }

      if (!lead?.ai_id) {
        if (!silent) {
          toast.error("Assign this lead to an AI before syncing to Google Sheets.");
        }
        return;
      }

      if (!sheetsConnectionByAi[lead.ai_id]) {
        if (!silent) {
          toast.error("Google Sheets is not connected for this AI.");
        }
        return;
      }

      setSheetsSyncingLeads((prev) => {
        const next = new Set(prev);
        next.add(lead.chat_id);
        return next;
      });

      if (!silent) {
        toast.info("Syncing lead to Google Sheets...");
      }

      try {
        const response = await fetch("/api/google-sheets/sync-lead", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ leadId: lead.end_user_id, ai_id: lead.ai_id }),
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok || !data?.success) {
          const message = data?.error || "Failed to sync lead to Google Sheets";
          throw new Error(message);
        }

        const rowNumber: number | null = data?.result?.rowNumber ?? null;

        setLeads((prev) =>
          prev.map((item) =>
            item.chat_id === lead.chat_id
              ? {
                  ...item,
                  sheet_sync_status: "synced",
                  sheet_row_number: rowNumber ?? item.sheet_row_number ?? null,
                }
              : item
          )
        );

        if (!silent) {
          toast.success("Lead synced to Google Sheets.");
        }

        return data.result;
      } catch (error) {
        const message = error instanceof Error ? error.message : "Failed to sync lead to Google Sheets";
        if (!silent) {
          toast.error(message);
        }
        throw error;
      } finally {
        setSheetsSyncingLeads((prev) => {
          const next = new Set(prev);
          next.delete(lead.chat_id);
          return next;
        });
      }
    },
    [sheetsConnectionByAi]
  );

  const fileInputRef = React.useRef<HTMLInputElement>(null);

  // Upload leads state
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ processed: number; total: number } | null>(null);
  const [selectedAiForUpload, setSelectedAiForUpload] = useState<string>("default");
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<any>(null);
  const [selectedAiForEdit, setSelectedAiForEdit] = useState<string>("");
  const [editingName, setEditingName] = useState<string>("");
  const [editingEmail, setEditingEmail] = useState<string>("");
  const [editingPhone, setEditingPhone] = useState<string>("");
  const [editingCustomAttributes, setEditingCustomAttributes] = useState<Record<string, string>>({});
  const [newAttributeKey, setNewAttributeKey] = useState<string>("");
  const [newAttributeValue, setNewAttributeValue] = useState<string>("");

  // Tag management state
  const [allTags, setAllTags] = useState<LeadTag[]>([]);
  const [tagDialogOpen, setTagDialogOpen] = useState(false);
  const [newTagName, setNewTagName] = useState("");
  const [newTagColor, setNewTagColor] = useState("default");
  const [editingLeadForTags, setEditingLeadForTags] = useState<LeadRow | null>(null);
  const [tagAssignmentOpen, setTagAssignmentOpen] = useState(false);

  // Archive management state
  const [showArchived, setShowArchived] = useState(false);
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);
  const [leadToArchive, setLeadToArchive] = useState<LeadRow | null>(null);
  
  // Multi-select archive state
  const [selectedLeads, setSelectedLeads] = useState<Set<string>>(new Set());
  const [bulkArchiveConfirmOpen, setBulkArchiveConfirmOpen] = useState(false);

  // Memoized fetch function for use in both useEffect and refresh button
  const fetchLeadsAndAIs = React.useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);

    try {
      // Query both sources: chat_history (existing conversations) and end_users (direct uploads + synced)
      const [chatHistoryResult, endUsersResult, tagsResult, tagMappingsResult] = await Promise.all([
        supabase
          .from("chat_history")
          .select("name,email,phone,chat_id,ai_name,ai_id,end_user_id")
          .eq("user_id", user.id),
        (showArchived 
          ? supabase
              .from("end_users")
              .select("id, name, email, phone, ai_id, hubspot_synched, hubspot_contact_id, created_at, custom_attributes, archived_at")
              .eq("client_id", user.id)
              .not('archived_at', 'is', null)
          : supabase
              .from("end_users")
              .select("id, name, email, phone, ai_id, hubspot_synched, hubspot_contact_id, created_at, custom_attributes, archived_at")
              .eq("client_id", user.id)
              .is('archived_at', null)
        ),
        supabase
          .from("lead_tags")
          .select("id, name, color")
          .eq("user_id", user.id)
          .order("name"),
        supabase
          .from("lead_tag_map")
          .select("lead_id, tag_id")
          .eq("user_id", user.id)
      ]);

      // Combine results from both sources
      const allLeads = [];

      // Process chat history leads
      if (!chatHistoryResult.error && chatHistoryResult.data) {
        // Get sync status for chat leads that have end_user_id
        const chatLeadsWithEndUserIds = chatHistoryResult.data.filter(l => l.end_user_id);
        let syncStatusMap: Record<string, boolean> = {};
        let customAttrMap: Record<string, Record<string, any> | null> = {};
        let archivedStatusMap: Record<string, string | null> = {};

        if (chatLeadsWithEndUserIds.length > 0) {
          const endUserIds = chatLeadsWithEndUserIds.map(l => l.end_user_id);
          const { data: syncData } = await supabase
            .from("end_users")
            .select("id, hubspot_synched, custom_attributes, archived_at")
            .in("id", endUserIds);
          
          if (syncData) {
            syncStatusMap = Object.fromEntries(
              syncData.map((record: any) => [record.id, record.hubspot_synched])
            );
            customAttrMap = Object.fromEntries(
              syncData.map((record: any) => [record.id, record.custom_attributes || null])
            );
            archivedStatusMap = Object.fromEntries(
              syncData.map((record: any) => [record.id, record.archived_at || null])
            );
          }
        }

        const formattedChatLeads = (chatHistoryResult.data || []).flatMap((lead: any) => {
          const hasEndUser = !!lead.end_user_id;
          if (!hasEndUser) {
            // Leads without end_user_id cannot be archived; show only in active view.
            if (showArchived) return [];
            return [{
              ...lead,
              hubspot_synched: false,
              custom_attributes: null,
              archived_at: null,
              source: 'chat'
            }];
          }

          const archivedAt = archivedStatusMap[lead.end_user_id] || null;
          const isLeadArchived = !!archivedAt;
          if (showArchived ? !isLeadArchived : isLeadArchived) {
            return [];
          }

          return [{
            ...lead,
            hubspot_synched: syncStatusMap[lead.end_user_id] ?? false,
            custom_attributes: customAttrMap[lead.end_user_id] || null,
            archived_at: archivedAt,
            source: 'chat'
          }];
        });

        allLeads.push(...formattedChatLeads);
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
            source: 'end_users',
            custom_attributes: endUser.custom_attributes || null,
            archived_at: endUser.archived_at || null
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

      // Process tags
      const tags: LeadTag[] = tagsResult.data || [];
      setAllTags(tags);

      // Build tag map: lead_id -> tag[]
      const tagMap: Record<string, LeadTag[]> = {};
      if (!tagMappingsResult.error && tagMappingsResult.data) {
        tagMappingsResult.data.forEach((mapping: any) => {
          const tag = tags.find(t => t.id === mapping.tag_id);
          if (tag) {
            if (!tagMap[mapping.lead_id]) tagMap[mapping.lead_id] = [];
            tagMap[mapping.lead_id].push(tag);
          }
        });
      }

      // Attach tags to leads
      allLeads.forEach((lead: any) => {
        if (lead.end_user_id && tagMap[lead.end_user_id]) {
          lead.tags = tagMap[lead.end_user_id];
        } else {
          lead.tags = [];
        }
      });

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

      // Load Google Sheets sync state for deduped leads
      const endUserIdsForSheets = Array.from(
        new Set(
          deduped
            .map((row: any) => row.end_user_id)
            .filter((id: unknown): id is string => typeof id === "string" && id.length > 0)
        )
      );

      let sheetStatusMap: Record<string, { status: string | null; rowNumber: number | null }> = {};
      if (endUserIdsForSheets.length > 0) {
        const { data: sheetMappings, error: sheetMappingsError } = await supabase
          .from("sheet_lead_mappings")
          .select("lead_id, sync_status, row_number")
          .in("lead_id", endUserIdsForSheets);

        if (sheetMappingsError) {
          console.error("Failed to load sheet sync status:", sheetMappingsError);
        } else if (sheetMappings) {
          sheetStatusMap = Object.fromEntries(
            sheetMappings.map((mapping: any) => [
              mapping.lead_id,
              {
                status: typeof mapping.sync_status === "string" ? mapping.sync_status : null,
                rowNumber: typeof mapping.row_number === "number" ? mapping.row_number : null,
              },
            ])
          );
        }
      }

      const customKeys = new Set<string>();
      deduped.forEach((row: any) => {
        const attrs = row.custom_attributes;
        if (attrs && typeof attrs === "object") {
          Object.keys(attrs).forEach((key) => {
            if (key) {
              customKeys.add(key);
            }
          });
        }

        if (row.end_user_id && sheetStatusMap[row.end_user_id]) {
          const sheetInfo = sheetStatusMap[row.end_user_id];
          row.sheet_sync_status = sheetInfo.status ?? null;
          row.sheet_row_number = sheetInfo.rowNumber ?? null;
        } else {
          row.sheet_sync_status = row.sheet_sync_status ?? null;
          row.sheet_row_number = row.sheet_row_number ?? null;
        }
      });

      setCustomColumns(Array.from(customKeys).sort((a, b) => a.localeCompare(b)));
      setLeads(deduped as LeadRow[]);

      // Fetch per-AI HubSpot connection status
      try {
        const aiIdsForStatus = Array.from(new Set((deduped || []).map((l: any) => l.ai_id).filter(Boolean)));
        if (aiIdsForStatus.length > 0) {
          const [hubspotEntries, sheetsEntries] = await Promise.all([
            Promise.all(
              aiIdsForStatus.map(async (id: string) => {
                try {
                  const res = await fetch(`/api/hubspot/status?ai_id=${encodeURIComponent(id)}`);
                  const j = await res.json();
                  return [id, !!j.connected] as const;
                } catch {
                  return [id, false] as const;
                }
              })
            ),
            Promise.all(
              aiIdsForStatus.map(async (id: string) => {
                try {
                  const res = await fetch(`/api/google-sheets/status?ai_id=${encodeURIComponent(id)}`);
                  const j = await res.json();
                  return [id, j.connected ? j.info : null] as const;
                } catch {
                  return [id, null] as const;
                }
              })
            )
          ]);
          setHubspotConnectionByAi(Object.fromEntries(hubspotEntries));
          setSheetsConnectionByAi(Object.fromEntries(sheetsEntries));
        } else {
          setHubspotConnectionByAi({});
          setSheetsConnectionByAi({});
        }
      } catch {
        setHubspotConnectionByAi({});
        setSheetsConnectionByAi({});
      }

      // Build AI options using actual AI IDs so selections map to valid UUIDs
      let aiOptionEntries: { value: string; label: string }[] = [];

      const { data: businessAIs, error: businessAIsError } = await supabase
        .from("business_info")
        .select("id, ai_name")
        .eq("user_id", user.id);

      if (!businessAIsError && businessAIs) {
        aiOptionEntries = businessAIs
          .filter((ai: any) => typeof ai?.id === "string" && ai.id.length > 0)
          .map((ai: any) => ({
            value: ai.id,
            label: ai.ai_name || "Unnamed AI"
          }));
      } else {
        console.error("Failed to load AI options:", businessAIsError);
        // Fallback to options inferred from leads if business_info lookup fails
        const inferred = new Map<string, string>();
        deduped.forEach((row: any) => {
          const aiId = row.ai_id || row.aiId || row.aiID;
          if (typeof aiId === "string" && aiId.length > 0) {
            inferred.set(aiId, row.ai_name || "Unnamed AI");
          }
        });
        aiOptionEntries = Array.from(inferred.entries()).map(([id, name]) => ({
          value: id,
          label: name
        }));
      }

      // Sort alphabetically by label for consistent UX
      aiOptionEntries.sort((a, b) => a.label.localeCompare(b.label));

      setAIOptions([{ value: "all", label: "All AI" }, ...aiOptionEntries]);

    } catch (error) {
      console.error("Unexpected error:", error);
      toast.error("Failed to load leads. Please try again later.");
      setLeads([]);
    } finally {
      setLoading(false);
    }
  }, [user?.id, showArchived]);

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
      const insertedRecords: any[] = [];
      let processed = 0;
      let validLeads = 0;

      for (const row of dataRows) {
        processed++;
        setUploadProgress({ processed, total: dataRows.length });

        const columns = row.split(',').map(col => col.trim().replace(/^"|"$/g, '')); // Remove quotes

        const name = nameIndex >= 0 ? columns[nameIndex] : null;
        const email = emailIndex >= 0 ? columns[emailIndex] : null;
        const phone = phoneIndex >= 0 ? columns[phoneIndex] : null;

        const customAttrs: Record<string, string> = {};
        headers.forEach((header, idx) => {
          if (idx === nameIndex || idx === emailIndex || idx === phoneIndex) return;
          const value = columns[idx];
          if (!value) return;
          const baseKey = sanitizeAttributeKey(header);
          let key = baseKey;
          let counter = 1;
          while (Object.prototype.hasOwnProperty.call(customAttrs, key)) {
            counter += 1;
            key = `${baseKey}_${counter}`;
          }
          customAttrs[key] = value;
        });

        // Skip empty rows
        if (!name && !email && !phone) continue;

        // Validate email format if provided
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          console.warn(`Invalid email format: ${email}, skipping row`);
          continue;
        }

        // Create lead object for end_users table
        const lead: Record<string, any> = {
          client_id: user.id, // user.id maps to client_id in end_users
          name: name || null,
          email: email || null,
          phone: phone || null,
          ai_id: aiIdToAssign, // Use selected AI
          hubspot_synched: false, // Not synced initially
          hubspot_contact_id: null,
        };

        if (Object.keys(customAttrs).length > 0) {
          lead.custom_attributes = customAttrs;
        }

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
        if (data && data.length > 0) {
          insertedRecords.push(...data);
        }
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
      if (aiIdToAssign && sheetsConnectionByAi[aiIdToAssign] && insertedRecords.length > 0) {
        await Promise.all(
          insertedRecords
            .filter((record) => record?.id)
            .map((record) =>
              syncLeadToSheets(
                {
                  chat_id: `enduser_${record.id}`,
                  name: record.name,
                  email: record.email,
                  phone: record.phone,
                  ai_id: record.ai_id || aiIdToAssign,
                  ai_name: null,
                  end_user_id: record.id,
                  hubspot_synched: !!record.hubspot_synched,
                  hubspot_contact_id: record.hubspot_contact_id,
                  source: 'end_users',
                  custom_attributes: record.custom_attributes || null,
                  tags: [],
                  archived_at: record.archived_at || null,
                  sheet_sync_status: record.sheet_sync_status || null,
                  sheet_row_number: record.sheet_row_number || null,
                } as LeadRow,
                { silent: true }
              )
            )
        );
        await fetchLeadsAndAIs();
      }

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

      const nameValue = editingName.trim() || null;
      const emailValue = editingEmail.trim() || null;
      const phoneValue = editingPhone.trim() || null;

      const aiIdToAssign = selectedAiForEdit === "none" ? null : selectedAiForEdit;

      const normalizedCustomAttrs: Record<string, string> = {};
      Object.entries(editingCustomAttributes).forEach(([key, value]) => {
        const trimmed = value ? value.trim() : "";
        if (trimmed) {
          normalizedCustomAttrs[key] = trimmed;
        }
      });

      const updatePayload: Record<string, any> = {
        ai_id: aiIdToAssign,
        name: nameValue,
        email: emailValue,
        phone: phoneValue,
        custom_attributes: Object.keys(normalizedCustomAttrs).length > 0 ? normalizedCustomAttrs : {}
      };

      const { data: updatedRows, error } = await supabase
        .from('end_users')
        .update(updatePayload)
        .eq('id', editingLead.end_user_id)
        .eq('client_id', user.id)
        .select('id, ai_id, custom_attributes');

      if (error) {
        console.error('Error updating lead:', error);
        toast.error('Failed to update lead');
        return;
      }

      const updatedRow = updatedRows?.[0];
      const updatedCustomAttributes: Record<string, any> = (updatedRow?.custom_attributes as Record<string, any>) || {};
      const updatedAiId = updatedRow?.ai_id ?? aiIdToAssign ?? null;
      const updatedAiName = updatedAiId
        ? (aiOptions.find((opt) => opt.value === updatedAiId)?.label || editingLead.ai_name || null)
        : null;

      setLeads((prevLeads) =>
        prevLeads.map((lead) =>
          lead.end_user_id === editingLead.end_user_id
            ? {
                ...lead,
                ai_id: updatedAiId,
                ai_name: updatedAiName,
                custom_attributes: updatedCustomAttributes,
                sheet_sync_status: lead.sheet_sync_status,
                sheet_row_number: lead.sheet_row_number,
              }
            : lead
        )
      );

      if (updatedAiId !== null) {
        setHubspotConnectionByAi((prev) => {
          if (prev.hasOwnProperty(updatedAiId)) {
            return prev;
          }
          return prev;
        });
      }

      setCustomColumns((prevColumns) => {
        const next = new Set(prevColumns);
        Object.keys(updatedCustomAttributes || {}).forEach((key) => {
          if (key) next.add(key);
        });
        return Array.from(next).sort((a, b) => a.localeCompare(b));
      });

      toast.success('Lead updated successfully!');
      setEditDialogOpen(false);
      setEditingLead(null);
      setSelectedAiForEdit("");
      setEditingName("");
      setEditingEmail("");
      setEditingPhone("");
      setEditingCustomAttributes({});
      setNewAttributeKey("");
      setNewAttributeValue("");

      if (updatedAiId && sheetsConnectionByAi[updatedAiId]) {
        const refreshedLead = leads.find((lead) => lead.end_user_id === editingLead.end_user_id);
        if (refreshedLead) {
          await syncLeadToSheets({ ...refreshedLead, ai_id: updatedAiId } as LeadRow, { silent: true });
        }
      }

      // Refresh the leads list to reflect updates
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
    if (!lead?.end_user_id) {
      toast.error("This lead cannot be edited because it is missing an end user record.");
      return;
    }
    setEditingLead(lead);
    setSelectedAiForEdit(lead.ai_id || "none");
    setEditingName(lead.name || "");
    setEditingEmail(lead.email || "");
    setEditingPhone(lead.phone || "");

    const existingAttrs: Record<string, string> = {};
    customColumns.forEach((key) => {
      const value = lead.custom_attributes?.[key];
      if (typeof value === "string") {
        existingAttrs[key] = value;
      } else if (Array.isArray(value)) {
        existingAttrs[key] = value.join(", ");
      } else if (typeof value === "number" || typeof value === "boolean") {
        existingAttrs[key] = String(value);
      } else {
        existingAttrs[key] = value ? JSON.stringify(value) : "";
      }
    });
    setEditingCustomAttributes(existingAttrs);
    setNewAttributeKey("");
    setNewAttributeValue("");

    setEditDialogOpen(true);
  };

  const handleCustomAttributeChange = (key: string, value: string) => {
    setEditingCustomAttributes((prev) => ({
      ...prev,
      [key]: value
    }));
  };

  const handleRemoveCustomAttribute = (key: string) => {
    setEditingCustomAttributes((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const addNewCustomAttribute = () => {
    const sanitizedKey = sanitizeAttributeKey(newAttributeKey);
    if (!newAttributeKey.trim()) {
      toast.error("Attribute name cannot be empty");
      return;
    }
    if (!sanitizedKey) {
      toast.error("Provide a valid attribute name (letters and numbers only)");
      return;
    }
    const value = newAttributeValue.trim();
    if (!value) {
      toast.error("Provide a value for the attribute");
      return;
    }
    setEditingCustomAttributes((prev) => ({
      ...prev,
      [sanitizedKey]: value
    }));
    setCustomColumns((prev) => {
      if (prev.includes(sanitizedKey)) return prev;
      return [...prev, sanitizedKey].sort((a, b) => a.localeCompare(b));
    });
    setNewAttributeKey("");
    setNewAttributeValue("");
  };

  // Tag management functions
  const createTag = async () => {
    if (!user?.id || !newTagName.trim()) {
      toast.error("Tag name is required");
      return;
    }

    try {
      const { data, error } = await supabase
        .from("lead_tags")
        .insert({
          user_id: user.id,
          name: newTagName.trim(),
          color: newTagColor
        })
        .select()
        .single();

      if (error) {
        if (error.code === '23505') {
          toast.error("A tag with this name already exists");
        } else {
          toast.error("Failed to create tag");
        }
        return;
      }

      setAllTags(prev => [...prev, data].sort((a, b) => a.name.localeCompare(b.name)));
      toast.success("Tag created successfully");
      setNewTagName("");
      setNewTagColor("default");
      setTagDialogOpen(false);
    } catch (error) {
      console.error("Error creating tag:", error);
      toast.error("Failed to create tag");
    }
  };

  const deleteTag = async (tagId: string) => {
    if (!user?.id) return;

    try {
      const { error } = await supabase
        .from("lead_tags")
        .delete()
        .eq("id", tagId)
        .eq("user_id", user.id);

      if (error) {
        toast.error("Failed to delete tag");
        return;
      }

      setAllTags(prev => prev.filter(t => t.id !== tagId));
      // Remove from all leads
      setLeads(prev => prev.map(lead => ({
        ...lead,
        tags: (lead.tags || []).filter(t => t.id !== tagId)
      })));
      toast.success("Tag deleted");
    } catch (error) {
      console.error("Error deleting tag:", error);
      toast.error("Failed to delete tag");
    }
  };

  const archiveLead = async (lead: LeadRow) => {
    if (!user?.id || !lead.end_user_id) {
      toast.error("Cannot archive this lead");
      return;
    }

    try {
      const isArchived = showArchived;
      
      const { error } = await supabase
        .from("end_users")
        .update({ 
          archived_at: isArchived ? null : new Date().toISOString() 
        })
        .eq("id", lead.end_user_id)
        .eq("client_id", user.id);

      if (error) {
        console.error("Archive error:", error);
        toast.error(isArchived ? "Failed to restore lead" : "Failed to archive lead");
        return;
      }

      toast.success(isArchived ? "Lead restored successfully" : "Lead archived successfully");
      setArchiveConfirmOpen(false);
      setLeadToArchive(null);
      
      // Refresh leads list
      await fetchLeadsAndAIs();
    } catch (error) {
      console.error("Error archiving lead:", error);
      toast.error(showArchived ? "Failed to restore lead" : "Failed to archive lead");
    }
  };

  const bulkArchiveLeads = async () => {
    if (!user?.id || selectedLeads.size === 0) {
      toast.error("No leads selected");
      return;
    }

    try {
      const isArchived = showArchived;
      const leadsToArchive = leads.filter(lead => 
        lead.end_user_id && selectedLeads.has(lead.chat_id)
      );

      if (leadsToArchive.length === 0) {
        toast.error("No valid leads selected for archiving");
        return;
      }

      const endUserIds = leadsToArchive.map(lead => lead.end_user_id);
      
      const { error } = await supabase
        .from("end_users")
        .update({ 
          archived_at: isArchived ? null : new Date().toISOString() 
        })
        .in("id", endUserIds)
        .eq("client_id", user.id);

      if (error) {
        console.error("Bulk archive error:", error);
        toast.error(isArchived ? "Failed to restore leads" : "Failed to archive leads");
        return;
      }

      toast.success(
        isArchived 
          ? `${leadsToArchive.length} leads restored successfully` 
          : `${leadsToArchive.length} leads archived successfully`
      );
      
      setBulkArchiveConfirmOpen(false);
      setSelectedLeads(new Set());
      
      // Refresh leads list
      await fetchLeadsAndAIs();
    } catch (error) {
      console.error("Error bulk archiving leads:", error);
      toast.error(showArchived ? "Failed to restore leads" : "Failed to archive leads");
    }
  };

  const toggleLeadTag = async (lead: LeadRow, tag: LeadTag) => {
    if (!user?.id || !lead.end_user_id) return;

    const hasTag = (lead.tags || []).some(t => t.id === tag.id);

    try {
      if (hasTag) {
        // Remove tag
        const { error } = await supabase
          .from("lead_tag_map")
          .delete()
          .eq("lead_id", lead.end_user_id)
          .eq("tag_id", tag.id)
          .eq("user_id", user.id);

        if (error) {
          toast.error("Failed to remove tag");
          return;
        }

        setLeads(prev => prev.map(l => 
          l.chat_id === lead.chat_id
            ? { ...l, tags: (l.tags || []).filter(t => t.id !== tag.id) }
            : l
        ));
      } else {
        // Add tag
        const { error} = await supabase
          .from("lead_tag_map")
          .insert({
            user_id: user.id,
            lead_id: lead.end_user_id,
            tag_id: tag.id
          });

        if (error) {
          toast.error("Failed to add tag");
          return;
        }

        setLeads(prev => prev.map(l => 
          l.chat_id === lead.chat_id
            ? { ...l, tags: [...(l.tags || []), tag] }
            : l
        ));
      }
    } catch (error) {
      console.error("Error toggling tag:", error);
      toast.error("Failed to update tag");
    }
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
      (l.phone || "").includes(query) ||
      (l.ai_name || "").toLowerCase().includes(q) ||
      customColumns.some((key) => {
        const value = l.custom_attributes?.[key];
        if (value === null || typeof value === "undefined") return false;
        if (typeof value === "string") return value.toLowerCase().includes(q);
        if (Array.isArray(value)) return value.join(" ").toLowerCase().includes(q);
        return JSON.stringify(value).toLowerCase().includes(q);
      })
    );
  });
  const totalLeads = filteredLeads.length;
  const syncedCount = filteredLeads.filter((l) => !!l.hubspot_synched).length;
  const unsyncedCount = totalLeads - syncedCount;
  const totalColumns = customColumns.length + 9; // extra column for Sheets status/actions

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
                <div className="flex flex-wrap items-center gap-3">
                  {/* Filters */}
                  <div className="flex items-center gap-2">
                    <Select value={aiFilter} onValueChange={(v) => setAIFilter(v)}>
                      <SelectTrigger className="w-[160px]">
                        <SelectValue placeholder="All AI" />
                      </SelectTrigger>
                      <SelectContent>
                        {aiOptions.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Search..."
                        className="w-[200px] pl-10"
                      />
                    </div>
                  </div>

                  {/* Selection */}
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        if (selectedLeads.size === searchedLeads.length) {
                          setSelectedLeads(new Set());
                        } else {
                          setSelectedLeads(new Set(searchedLeads.map(lead => lead.chat_id)));
                        }
                      }}
                    >
                      <CheckSquare className="h-4 w-4 mr-1" />
                      {selectedLeads.size === searchedLeads.length ? "Deselect All" : "Select All"}
                    </Button>
                  </div>

                  {/* Actions */}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setTagDialogOpen(true)}
                  >
                    <Tag className="h-4 w-4 mr-1" /> Tags
                  </Button>

                  <Button
                    variant={showArchived ? "default" : "outline"}
                    size="sm"
                    onClick={() => setShowArchived(!showArchived)}
                  >
                    {showArchived ? <ArchiveRestore className="h-4 w-4 mr-1" /> : <Archive className="h-4 w-4 mr-1" />}
                    {showArchived ? "Show Active" : "Show Archived"}
                  </Button>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setUploadDialogOpen(true)}
                  >
                    <Upload className="h-4 w-4 mr-1" /> Upload
                  </Button>

                  {selectedLeads.size > 0 && (
                    <Button
                      variant={showArchived ? "default" : "destructive"}
                      size="sm"
                      onClick={() => setBulkArchiveConfirmOpen(true)}
                    >
                      {showArchived ? <ArchiveRestore className="h-4 w-4 mr-1" /> : <Archive className="h-4 w-4 mr-1" />}
                      {showArchived ? `Restore (${selectedLeads.size})` : `Archive (${selectedLeads.size})`}
                    </Button>
                  )}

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
                    <Download className="h-4 w-4 mr-1" /> Export
                  </Button>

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
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={selectedLeads.size === 0}
                    onClick={async () => {
                      if (selectedLeads.size === 0) return;
                      const selected = searchedLeads.filter((lead) => selectedLeads.has(lead.chat_id));
                      const leadsWithAi = selected.filter((lead) => lead.ai_id && sheetsConnectionByAi[lead.ai_id]);
                      if (leadsWithAi.length === 0) {
                        toast.error("No selected leads have a Google Sheets integration connected.");
                        return;
                      }
                      toast.info(`Syncing ${leadsWithAi.length} lead(s) to Google Sheets...`);
                      for (const lead of leadsWithAi) {
                        await syncLeadToSheets(lead as LeadRow, { silent: true });
                      }
                      await fetchLeadsAndAIs();
                      toast.success("Selected leads synced to Google Sheets.");
                    }}
                  >
                    <FileSpreadsheet className="h-4 w-4 mr-1" /> Sync to Sheets
                  </Button>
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
                        <TableHead className="bg-white sticky top-0 z-10 w-12">
                          <Checkbox
                            checked={selectedLeads.size === searchedLeads.length && searchedLeads.length > 0}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                setSelectedLeads(new Set(searchedLeads.map(lead => lead.chat_id)));
                              } else {
                                setSelectedLeads(new Set());
                              }
                            }}
                          />
                        </TableHead>
                        <TableHead className="bg-white sticky top-0 z-10">Visitor Name</TableHead>
                        <TableHead className="bg-white sticky top-0 z-10">Email</TableHead>
                        <TableHead className="bg-white sticky top-0 z-10">Phone</TableHead>
                        <TableHead className="bg-white sticky top-0 z-10">AI</TableHead>
                        <TableHead className="bg-white sticky top-0 z-10">Tags</TableHead>
                        {customColumns.map((column) => (
                          <TableHead key={column} className="bg-white sticky top-0 z-10">
                            {formatAttributeLabel(column)}
                          </TableHead>
                        ))}
                        <TableHead className="bg-white sticky top-0 z-10">HubSpot</TableHead>
                        <TableHead className="bg-white sticky top-0 z-10">Sheets</TableHead>
                        <TableHead className="bg-white sticky top-0 z-10 text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {searchedLeads.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={totalColumns} className="text-center py-10 text-muted-foreground">
                            No leads found.
                          </TableCell>
                        </TableRow>
                      ) : (
                        searchedLeads.map((lead) => (
                          <TableRow key={lead.chat_id} className="hover:bg-slate-50/80 transition-colors">
                            <TableCell>
                              <Checkbox
                                checked={selectedLeads.has(lead.chat_id)}
                                onCheckedChange={(checked) => {
                                  const newSelected = new Set(selectedLeads);
                                  if (checked) {
                                    newSelected.add(lead.chat_id);
                                  } else {
                                    newSelected.delete(lead.chat_id);
                                  }
                                  setSelectedLeads(newSelected);
                                }}
                              />
                            </TableCell>
                            <TableCell className="font-medium">{lead.name || "-"}</TableCell>
                            <TableCell>{lead.email || "-"}</TableCell>
                            <TableCell>{lead.phone || "-"}</TableCell>
                            <TableCell>
                              {lead.ai_name ? <Badge variant="outline">{lead.ai_name}</Badge> : "-"}
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-1 flex-wrap">
                                {(lead.tags || []).slice(0, 2).map(tag => (
                                  <Badge
                                    key={tag.id}
                                    className={TAG_COLOR_CLASSES[tag.color || "default"] || TAG_COLOR_CLASSES.default}
                                    variant="secondary"
                                  >
                                    {tag.name}
                                  </Badge>
                                ))}
                                {(lead.tags || []).length > 2 && (
                                  <Badge variant="outline" className="text-xs">+{(lead.tags || []).length - 2}</Badge>
                                )}
                                {lead.end_user_id && (
                                  <Popover>
                                    <PopoverTrigger asChild>
                                      <Button variant="ghost" size="sm" className="h-6 w-6 p-0">
                                        <Plus className="h-3 w-3" />
                                      </Button>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-64" align="start">
                                      <div className="space-y-2">
                                        <h4 className="font-medium text-sm">Assign Tags</h4>
                                        <div className="space-y-1 max-h-48 overflow-y-auto">
                                          {allTags.length === 0 ? (
                                            <p className="text-xs text-muted-foreground">No tags created yet</p>
                                          ) : (
                                            allTags.map(tag => {
                                              const isAssigned = (lead.tags || []).some(t => t.id === tag.id);
                                              return (
                                                <div key={tag.id} className="flex items-center gap-2">
                                                  <Checkbox
                                                    checked={isAssigned}
                                                    onCheckedChange={() => toggleLeadTag(lead, tag)}
                                                  />
                                                  <Badge
                                                    className={TAG_COLOR_CLASSES[tag.color || "default"] || TAG_COLOR_CLASSES.default}
                                                    variant="secondary"
                                                  >
                                                    {tag.name}
                                                  </Badge>
                                                </div>
                                              );
                                            })
                                          )}
                                        </div>
                                      </div>
                                    </PopoverContent>
                                  </Popover>
                                )}
                              </div>
                            </TableCell>
                            {customColumns.map((column) => (
                              <TableCell key={column}>{formatAttributeValue(lead.custom_attributes?.[column])}</TableCell>
                            ))}
                            <TableCell>
                              {lead.hubspot_synched ? (
                                <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100">Synced</Badge>
                              ) : (
                                <Badge variant="secondary">Not synced</Badge>
                              )}
                            </TableCell>
                            <TableCell>
                              {lead.sheet_sync_status === 'synced' ? (
                                <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-100">Synced</Badge>
                              ) : sheetsSyncingLeads.has(lead.chat_id) ? (
                                <Badge variant="secondary" className="flex items-center gap-1">
                                  <Loader2 className="h-3 w-3 animate-spin" /> Syncing
                                </Badge>
                              ) : sheetsConnectionByAi[lead.ai_id || ""] ? (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="h-8 flex items-center gap-1"
                                  onClick={() => syncLeadToSheets(lead)}
                                >
                                  <FileSpreadsheet className="h-3 w-3" /> Sync
                                </Button>
                              ) : (
                                <Badge variant="secondary">Not connected</Badge>
                              )}
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex justify-end gap-2">
                                <Link href={`/chat-history?chatId=${encodeURIComponent(lead.chat_id)}`}>
                                  <Button variant="ghost" size="sm">
                                    <MessageSquare className="h-4 w-4 mr-1" /> View
                                  </Button>
                                </Link>
                                {lead.end_user_id && (
                                  <>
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
                                                                      </>
                                )}
                                {!lead.hubspot_synched && !showArchived && (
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
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Edit Lead</DialogTitle>
            <DialogDescription>
              Update contact details, AI assignment, and custom attributes.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3">
              <div className="space-y-1">
                <Label className="text-xs uppercase tracking-wide text-slate-500">Name</Label>
                <Input value={editingName} onChange={(e) => setEditingName(e.target.value)} placeholder="Lead name" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs uppercase tracking-wide text-slate-500">Email</Label>
                <Input value={editingEmail} onChange={(e) => setEditingEmail(e.target.value)} placeholder="Email" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs uppercase tracking-wide text-slate-500">Phone</Label>
                <Input value={editingPhone} onChange={(e) => setEditingPhone(e.target.value)} placeholder="Phone number" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs uppercase tracking-wide text-slate-500">AI Assignment</Label>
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
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-medium">Custom Attributes</Label>
                <span className="text-xs text-muted-foreground">Used for template variables</span>
              </div>
              <div className="space-y-3 max-h-48 overflow-y-auto pr-1">
                {Object.keys(editingCustomAttributes).length === 0 && (
                  <p className="text-xs text-muted-foreground">No custom attributes yet.</p>
                )}
                {Object.entries(editingCustomAttributes).map(([key, value]) => (
                  <div key={key} className="grid grid-cols-1 sm:grid-cols-[120px_1fr_auto] gap-2 items-center">
                    <div className="flex flex-col">
                      <span className="text-xs font-semibold text-slate-600 uppercase">{formatAttributeLabel(key)}</span>
                      <span className="text-[10px] text-muted-foreground">{key}</span>
                    </div>
                    <Input
                      value={value}
                      onChange={(e) => handleCustomAttributeChange(key, e.target.value)}
                      placeholder="Value"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleRemoveCustomAttribute(key)}
                    >
                      Remove
                    </Button>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr_auto] gap-2 items-center">
                <Input
                  value={newAttributeKey}
                  onChange={(e) => setNewAttributeKey(e.target.value)}
                  placeholder="Attribute name"
                />
                <Input
                  value={newAttributeValue}
                  onChange={(e) => setNewAttributeValue(e.target.value)}
                  placeholder="Attribute value"
                />
                <Button type="button" variant="outline" size="sm" onClick={addNewCustomAttribute}>
                  Add
                </Button>
              </div>
            </div>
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

      {/* Tag Management Dialog */}
      <Dialog open={tagDialogOpen} onOpenChange={setTagDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Manage Tags</DialogTitle>
            <DialogDescription>
              Create and manage tags to organize your leads for targeted campaigns.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {/* Create New Tag */}
            <div className="space-y-3 p-4 border rounded-lg bg-slate-50">
              <h4 className="font-medium text-sm">Create New Tag</h4>
              <div className="flex gap-2">
                <Input
                  placeholder="Tag name"
                  value={newTagName}
                  onChange={(e) => setNewTagName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && createTag()}
                />
                <Select value={newTagColor} onValueChange={setNewTagColor}>
                  <SelectTrigger className="w-[140px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="default">Default</SelectItem>
                    <SelectItem value="emerald">Emerald</SelectItem>
                    <SelectItem value="blue">Blue</SelectItem>
                    <SelectItem value="purple">Purple</SelectItem>
                    <SelectItem value="orange">Orange</SelectItem>
                    <SelectItem value="rose">Rose</SelectItem>
                  </SelectContent>
                </Select>
                <Button onClick={createTag} size="sm">
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {/* Existing Tags */}
            <div className="space-y-2">
              <h4 className="font-medium text-sm">Existing Tags ({allTags.length})</h4>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {allTags.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-4 text-center">No tags created yet</p>
                ) : (
                  allTags.map(tag => (
                    <div key={tag.id} className="flex items-center justify-between p-2 border rounded hover:bg-slate-50">
                      <Badge
                        className={TAG_COLOR_CLASSES[tag.color || "default"] || TAG_COLOR_CLASSES.default}
                        variant="secondary"
                      >
                        {tag.name}
                      </Badge>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          if (confirm(`Delete tag "${tag.name}"? This will remove it from all leads.`)) {
                            deleteTag(tag.id);
                          }
                        }}
                      >
                        Delete
                      </Button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTagDialogOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Archive Confirmation Dialog */}
      <Dialog open={archiveConfirmOpen} onOpenChange={setArchiveConfirmOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>
              {showArchived ? "Restore Lead" : "Archive Lead"}
            </DialogTitle>
            <DialogDescription>
              {showArchived 
                ? `Are you sure you want to restore "${leadToArchive?.name || leadToArchive?.email || 'this lead'}"? The lead will be moved back to active leads.`
                : `Are you sure you want to archive "${leadToArchive?.name || leadToArchive?.email || 'this lead'}"? The lead will be hidden from the main view but can be restored later. Chat history will be preserved.`
              }
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setArchiveConfirmOpen(false);
                setLeadToArchive(null);
              }}
            >
              Cancel
            </Button>
            <Button
              variant={showArchived ? "default" : "destructive"}
              onClick={() => leadToArchive && archiveLead(leadToArchive)}
            >
              {showArchived ? (
                <><ArchiveRestore className="h-4 w-4 mr-1" /> Restore</>
              ) : (
                <><Archive className="h-4 w-4 mr-1" /> Archive</>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Archive Confirmation Dialog */}
      <Dialog open={bulkArchiveConfirmOpen} onOpenChange={setBulkArchiveConfirmOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>
              {showArchived ? "Restore Selected Leads" : "Archive Selected Leads"}
            </DialogTitle>
            <DialogDescription>
              {showArchived 
                ? `Are you sure you want to restore ${selectedLeads.size} selected lead(s)? The leads will be moved back to active leads.`
                : `Are you sure you want to archive ${selectedLeads.size} selected lead(s)? The leads will be hidden from the main view but can be restored later. Chat history will be preserved.`
              }
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setBulkArchiveConfirmOpen(false);
              }}
            >
              Cancel
            </Button>
            <Button
              variant={showArchived ? "default" : "destructive"}
              onClick={bulkArchiveLeads}
            >
              {showArchived ? (
                <><ArchiveRestore className="h-4 w-4 mr-1" /> Restore {selectedLeads.size} Lead(s)</>
              ) : (
                <><Archive className="h-4 w-4 mr-1" /> Archive {selectedLeads.size} Lead(s)</>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
