"use client";
export const dynamic = "force-dynamic";

import { useState, useEffect, Suspense } from "react";
import type { ReactElement, ReactNode } from "react";
import { useUser } from "@/context/UserContext";
import { useRouter, useSearchParams } from "next/navigation";
import Header from "@/components/header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { createClientComponentClient } from "@supabase/auth-helpers-nextjs";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import {
  ArrowLeft, Plus, Eye, Send, Search,
  MoreVertical, Type, Image as ImageIcon, Video,
  FileText, MapPin, Archive
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@/components/ui/alert-dialog";
import { format, parseISO } from "date-fns";

type TemplateStatus = "APPROVED" | "PENDING" | "REJECTED" | "DRAFT" | "ARCHIVED";
type StatusFilter = TemplateStatus | "ALL";
type TemplateCategory = "UTILITY" | "MARKETING" | "AUTHENTICATION";

interface Template {
  id: string;
  template_id?: string;
  db_id?: string;
  name: string;
  category: TemplateCategory;
  status: TemplateStatus;
  language: string;
  template_type: string;
  body_text: string;
  header_text?: string;
  footer_text?: string;
  created_at: string;
}

function TemplatesListContent() {
  const { user } = useUser();
  const router = useRouter();
  const searchParams = useSearchParams();
  const ai_id = searchParams.get("ai_id");
  const [loading, setLoading] = useState(true);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [filteredTemplates, setFilteredTemplates] = useState<Template[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);
  const [templateArchiving, setTemplateArchiving] = useState(false);
  const [hasIntegration, setHasIntegration] = useState(true);
  const supabase = createClientComponentClient();
  const handleStatusChange = (value: string) => setStatusFilter(value as StatusFilter);
  useEffect(() => {
    if (user?.id && ai_id) {
      loadTemplates();
      checkIntegration();
    }
  }, [user, ai_id]);

  const checkIntegration = async () => {
    if (!user?.id || !ai_id) return;
    const { data, error } = await supabase
      .from("whatsapp_integrations")
      .select("id")
      .eq("user_id", user.id)
      .eq("ai_id", ai_id)
      .maybeSingle();

    setHasIntegration(!!data);
  };

  useEffect(() => {
    filterTemplates();
  }, [templates, statusFilter, searchQuery]);

  const loadTemplates = async () => {
    setLoading(true);
    try {
      const resp = await fetch(`/api/whatsapp/templates/list?ai_id=${encodeURIComponent(ai_id!)}&include_archived=true`);
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        const msg = data?.error || data?.message || data?.body || "Failed";
        throw new Error(typeof msg === 'string' ? msg : JSON.stringify(msg));
      }

      // Normalize possible shapes: {templates}, {items}, {data}, or array
      const rows: any[] =
        (Array.isArray((data as any)?.templates) && (data as any).templates) ||
        (Array.isArray((data as any)?.items) && (data as any).items) ||
        (Array.isArray((data as any)?.data) && (data as any).data) ||
        (Array.isArray(data) ? (data as any) : []);

      const mapped: Template[] = rows.map((t: any) => {
        // Prefer Graph fields
        const comps = Array.isArray(t?.components) ? t.components : [];
        const body = comps.find((c: any) => (c?.type || '').toUpperCase() === 'BODY');
        const header = comps.find((c: any) => (c?.type || '').toUpperCase() === 'HEADER');
        const footer = comps.find((c: any) => (c?.type || '').toUpperCase() === 'FOOTER');

        // Determine type: HEADER.format or first non-BODY type
        const nonBody = comps.find((c: any) => (c?.type || '').toUpperCase() !== 'BODY');
        const typeRaw = (header?.format || nonBody?.type || 'TEXT').toString().toUpperCase();

        // Map status to our union
        const s = (t?.status || '').toString().toUpperCase();
        const status: TemplateStatus = s.includes('ARCHIVE')
          ? 'ARCHIVED'
          : s.includes('APPROVED')
            ? 'APPROVED'
            : s.includes('REJECT')
              ? 'REJECTED'
              : s.includes('DRAFT')
                ? 'DRAFT'
                : 'PENDING';

        const hasGraphId = typeof t.id === "string" && typeof t.db_id === "string"
          ? t.id !== t.db_id
          : typeof t.id === "string" && typeof t.db_id === "undefined";

        const metaTemplateId = hasGraphId
          ? t.id
          : (typeof t.template_id === "string" ? t.template_id : null);

        const dbId = typeof t.db_id === "string"
          ? t.db_id
          : (!hasGraphId && typeof t.id === "string" ? t.id : null);

        return {
          id: metaTemplateId ? `meta:${metaTemplateId}` : `db:${dbId || crypto.randomUUID()}`,
          template_id: metaTemplateId || null,
          db_id: dbId || null,
          name: t.name || t.template_name || 'template',
          category: ((t.category || 'UTILITY') as string).toUpperCase() as TemplateCategory,
          status,
          language: t.language || t.lang || 'en',
          template_type: typeRaw,
          body_text: body?.text || '',
          header_text: header?.text,
          footer_text: footer?.text,
          created_at: t.last_updated_time || t.updated_time || t.created_time || new Date().toISOString(),
        };
      }) as Template[];
      setTemplates(mapped);
    } catch (error: any) {
      console.error("[Templates] Load error:", error);
      toast.error(`Failed to load templates from Meta: ${error?.message || 'Unknown error'}`);
    } finally {
      setLoading(false);
    }
  };

  const handleSync = async () => {
    if (!ai_id) return;
    setSyncing(true);
    try {
      const resp = await fetch("/api/whatsapp/templates/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ai_id })
      });

      const data = await resp.json().catch(() => ({}));

      if (!resp.ok || !data?.success) {
        const err = data?.error || data?.message || "Failed to sync templates";
        throw new Error(typeof err === "string" ? err : JSON.stringify(err));
      }

      toast.success(`Synced ${data.synced || 0} templates`);
      await loadTemplates();
    } catch (error: any) {
      console.error("[Templates] Sync error:", error);
      toast.error(error?.message || "Failed to sync templates");
    } finally {
      setSyncing(false);
    }
  };

  const filterTemplates = () => {
    const query = searchQuery.trim().toLowerCase();

    const filtered = templates.filter((template) => {
      const matchesStatus = statusFilter === "ALL"
        ? true
        : template.status === statusFilter;

      if (!matchesStatus) return false;

      if (!query) return true;

      return (
        template.name.toLowerCase().includes(query) ||
        template.body_text.toLowerCase().includes(query)
      );
    });

    setFilteredTemplates(filtered);
  };

  const getStatusBadge = (status: TemplateStatus) => {
    const badges: Record<TemplateStatus, ReactElement> = {
      APPROVED: <Badge className="bg-orange-500 hover:bg-orange-600 text-white">Approved</Badge>,
      PENDING: <Badge className="bg-yellow-500 hover:bg-yellow-600 text-white">Pending</Badge>,
      REJECTED: <Badge className="bg-red-500 hover:bg-red-600 text-white">Rejected</Badge>,
      DRAFT: <Badge className="bg-gray-500 hover:bg-gray-600 text-white">Draft</Badge>,
      ARCHIVED: <Badge className="bg-gray-400 hover:bg-gray-500 text-white">Archived</Badge>
    };
    return badges[status];
  };

  const getTypeIcon = (type: string) => {
    const icons = {
      TEXT: <Type className="h-4 w-4" />,
      IMAGE: <ImageIcon className="h-4 w-4" />,
      VIDEO: <Video className="h-4 w-4" />,
      DOCUMENT: <FileText className="h-4 w-4" />,
      LOCATION: <MapPin className="h-4 w-4" />,
    };
    return icons[type as keyof typeof icons] || <Type className="h-4 w-4" />;
  };

  const getTemplateInfo = (template: Template) => {
    const variableCount = (template.body_text.match(/\{\{[^}]+\}\}/g) || []).length;
    const hasHeader = template.header_text || template.template_type !== "TEXT";
    const hasFooter = !!template.footer_text;

    const info: ReactNode[] = [];
    if (hasHeader) info.push(getTypeIcon(template.template_type));
    if (variableCount > 0) info.push(`${variableCount} var`);
    if (hasFooter) info.push("Footer");

    return info;
  };

  const handleArchiveTemplate = async () => {
    if (!selectedTemplate || !ai_id) return;
    setTemplateArchiving(true);
    try {
      const payload: Record<string, any> = {
        ai_id,
        name: selectedTemplate.name,
        template_id: selectedTemplate.template_id,
        db_id: selectedTemplate.db_id
      };

      const resp = await fetch("/api/whatsapp/templates/delete", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const data = await resp.json().catch(() => ({}));

      if (!resp.ok || !data?.success) {
        throw new Error(data?.error || "Failed to delete template");
      }

      toast.success(`Template "${selectedTemplate.name}" archived`);
      setArchiveConfirmOpen(false);
      setSelectedTemplate(null);
      await loadTemplates();
    } catch (error: any) {
      console.error("[Templates] Delete error", error);
      toast.error(error?.message || "Failed to delete template");
    } finally {
      setTemplateArchiving(false);
    }
  };

  return (
    <div className="min-h-screen bg-white">
      <Header
        title="WhatsApp Templates"
        description="View and manage all your message templates"
        showTitleInHeader={false}
      />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex items-center justify-between mb-6">
          <Button
            variant="ghost"
            onClick={() => router.push("/whatsapp-templates")}
            className="text-gray-600 hover:text-gray-900"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              onClick={handleSync}
              disabled={syncing || !hasIntegration}
              className="flex items-center gap-2"
            >
              {syncing ? (
                <>
                  <span className="h-3 w-3 animate-spin rounded-full border border-emerald-600 border-r-transparent" />
                  Syncing...
                </>
              ) : (
                "Sync with Meta"
              )}
            </Button>
            <Button
              onClick={() => router.push(`/whatsapp-templates/create?ai_id=${ai_id || ""}`)}
              disabled={!hasIntegration}
            >
              <Plus className="h-4 w-4 mr-2" />
              New
            </Button>
          </div>
        </div>

        <Card>
          <CardContent className="p-0">
            {!hasIntegration && (
              <div className="m-4 rounded-md bg-yellow-50 p-3 text-sm text-yellow-800 border border-yellow-200">
                <p className="font-medium">No WhatsApp Integration Found</p>
                <p className="mt-1">This AI does not have a connected WhatsApp number. Please connect one in Integrations.</p>
              </div>
            )}
            {/* Filters */}
            <div className="p-4 border-b space-y-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  placeholder="Search templates..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>

              <Tabs value={statusFilter} onValueChange={handleStatusChange}>
                <TabsList className="grid w-full grid-cols-6 gap-2">
                  <TabsTrigger value="ALL">All</TabsTrigger>
                  <TabsTrigger value="APPROVED">Approved</TabsTrigger>
                  <TabsTrigger value="PENDING">Pending</TabsTrigger>
                  <TabsTrigger value="REJECTED">Rejected</TabsTrigger>
                  <TabsTrigger value="DRAFT">Draft</TabsTrigger>
                  <TabsTrigger value="ARCHIVED">Archived</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

            {/* Templates Table */}
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[200px]">Name</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Language</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Template Type</TableHead>
                    <TableHead>Info</TableHead>
                    <TableHead className="w-[150px]">Created</TableHead>
                    <TableHead className="w-[80px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-12 text-gray-500">
                        Loading templates...
                      </TableCell>
                    </TableRow>
                  ) : filteredTemplates.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-12 text-gray-500">
                        No templates found
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredTemplates.map((template) => (
                      <TableRow key={template.id}>
                        <TableCell className="font-medium">{template.name}</TableCell>
                        <TableCell>{template.category}</TableCell>
                        <TableCell>{template.language}</TableCell>
                        <TableCell>{getStatusBadge(template.status)}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {getTypeIcon(template.template_type)}
                            <span className="capitalize">{template.template_type.toLowerCase()}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2 text-sm text-gray-600">
                            {getTemplateInfo(template).map((item, idx) => (
                              <span key={idx} className="flex items-center gap-1">
                                {item}
                              </span>
                            ))}
                          </div>
                        </TableCell>
                        <TableCell className="text-sm text-gray-600">
                          {format(parseISO(template.created_at), "MMM dd, yyyy HH:mm")}
                        </TableCell>
                        <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                                <MoreVertical className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem
                                onClick={() => {
                                  setSelectedTemplate(template);
                                  setPreviewOpen(true);
                                }}
                              >
                                <Eye className="h-4 w-4 mr-2" />
                                Preview
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => {
                                  // Navigate to campaigns with pre-selected template
                                  router.push(`/whatsapp-campaigns?template=${template.id}`);
                                }}
                              >
                                <Send className="h-4 w-4 mr-2" />
                                Send
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                className="text-red-600 focus:text-red-600"
                                disabled={template.status === "ARCHIVED"}
                                onClick={() => {
                                  setSelectedTemplate(template);
                                  setArchiveConfirmOpen(true);
                                }}
                              >
                                <Archive className="h-4 w-4 mr-2" />
                                Archive
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Pagination */}
            <div className="p-4 border-t flex items-center justify-between">
              <div className="text-sm text-gray-600">
                Showing {filteredTemplates.length} of {templates.length} templates
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-600">Rows per page: 10</span>
                <Button variant="outline" size="sm" disabled>
                  Previous
                </Button>
                <span className="text-sm px-3 py-1 bg-gray-100 rounded">Page 1 of 1</span>
                <Button variant="outline" size="sm" disabled>
                  Next
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Preview Dialog */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Template Preview</DialogTitle>
            <DialogDescription>Preview how this template will appear to customers</DialogDescription>
          </DialogHeader>
          {selectedTemplate && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-gray-600">Name:</span>
                  <span className="ml-2 font-medium">{selectedTemplate.name}</span>
                </div>
                <div>
                  <span className="text-gray-600">Category:</span>
                  <span className="ml-2 font-medium">{selectedTemplate.category}</span>
                </div>
                <div>
                  <span className="text-gray-600">Status:</span>
                  <span className="ml-2">{getStatusBadge(selectedTemplate.status)}</span>
                </div>
                <div>
                  <span className="text-gray-600">Language:</span>
                  <span className="ml-2 font-medium">{selectedTemplate.language}</span>
                </div>
              </div>

              <div className="border rounded-lg p-4 bg-gradient-to-b from-green-50 to-green-100">
                <div className="bg-white rounded-lg shadow-sm p-4 space-y-3">
                  {selectedTemplate.header_text && (
                    <div className="font-semibold text-gray-900 pb-2 border-b">
                      {selectedTemplate.header_text}
                    </div>
                  )}
                  {selectedTemplate.template_type !== "TEXT" && (
                    <div className="flex items-center justify-center h-40 bg-gray-100 rounded">
                      {getTypeIcon(selectedTemplate.template_type)}
                      <span className="ml-2 text-gray-500 capitalize">{selectedTemplate.template_type}</span>
                    </div>
                  )}
                  <div className="text-sm text-gray-800 whitespace-pre-wrap">
                    {selectedTemplate.body_text}
                  </div>
                  {selectedTemplate.footer_text && (
                    <div className="text-xs text-gray-500 pt-2 border-t">
                      {selectedTemplate.footer_text}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={archiveConfirmOpen} onOpenChange={setArchiveConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archive template</AlertDialogTitle>
            <AlertDialogDescription>
              Archiving removes the template from Meta and hides it from new campaigns, but keeps past campaign history. You can recreate the template later if needed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={templateArchiving}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleArchiveTemplate}
              disabled={templateArchiving}
              className="bg-red-600 hover:bg-red-700"
            >
              {templateArchiving ? "Archiving..." : "Archive"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default function TemplatesListPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white flex items-center justify-center">Loading...</div>}>
      <TemplatesListContent />
    </Suspense>
  );
}
