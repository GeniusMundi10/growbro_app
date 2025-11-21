"use client";

import React, { useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Plus, ArrowLeft, Edit, Trash2 } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";
import { format } from "date-fns";

// Force dynamic rendering
export const dynamic = 'force-dynamic';

interface Flow {
    id: string;
    flow_id: string | null;
    name: string;
    status: "DRAFT" | "PUBLISHED" | "DEPRECATED" | "SYNC_FAILED";
    created_at: string;
    updated_at: string;
    responses?: { count: number }[];
    categories: string[];
}

function FlowsListContent() {
    const searchParams = useSearchParams();
    const router = useRouter();
    const ai_id = searchParams.get("ai_id");

    const [flows, setFlows] = useState<Flow[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!ai_id) {
            toast.error("Missing AI ID");
            router.push("/whatsapp-flows");
            return;
        }
        loadFlows();
    }, [ai_id]);

    const loadFlows = async () => {
        if (!ai_id) return;

        setLoading(true);
        try {
            const res = await fetch(`/api/whatsapp/flows/list?ai_id=${ai_id}`);
            const data = await res.json();

            if (!res.ok) throw new Error(data.error || "Failed to load flows");

            setFlows(data.flows || []);
        } catch (e: any) {
            console.error("Error loading flows:", e);
            toast.error(e.message || "Failed to load flows");
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (flowId: string) => {
        if (!confirm("Are you sure you want to delete this flow?")) return;

        try {
            const res = await fetch("/api/whatsapp/flows/delete", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ flow_id: flowId }),
            });

            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Failed to delete flow");

            toast.success("Flow deleted successfully");
            loadFlows();
        } catch (e: any) {
            console.error("Error deleting flow:", e);
            toast.error(e.message || "Failed to delete flow");
        }
    };

    const getStatusBadge = (status: Flow["status"]) => {
        const variants: Record<Flow["status"], { variant: "default" | "secondary" | "destructive" | "outline"; label: string }> = {
            DRAFT: { variant: "secondary", label: "Draft" },
            PUBLISHED: { variant: "default", label: "Published" },
            DEPRECATED: { variant: "destructive", label: "Deprecated" },
            SYNC_FAILED: { variant: "destructive", label: "Sync Failed" },
        };
        const config = variants[status];
        return <Badge variant={config.variant}>{config.label}</Badge>;
    };

    return (
        <div className="p-6 space-y-6 max-w-6xl mx-auto">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <Link href="/whatsapp-flows">
                        <Button variant="ghost" size="icon">
                            <ArrowLeft className="h-4 w-4" />
                        </Button>
                    </Link>
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Manage Flows</h1>
                        <p className="text-muted-foreground text-sm">
                            View and manage your WhatsApp Flows
                        </p>
                    </div>
                </div>
                <Link href={`/whatsapp-flows/create?ai_id=${ai_id}`}>
                    <Button>
                        <Plus className="mr-2 h-4 w-4" />
                        Create New Flow
                    </Button>
                </Link>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Your Flows</CardTitle>
                </CardHeader>
                <CardContent>
                    {loading ? (
                        <div className="text-center py-10">Loading flows...</div>
                    ) : flows.length === 0 ? (
                        <div className="text-center py-10 text-muted-foreground">
                            No flows found. Create your first flow!
                        </div>
                    ) : (
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Name</TableHead>
                                    <TableHead>Status</TableHead>
                                    <TableHead>Stats</TableHead>
                                    <TableHead>Categories</TableHead>
                                    <TableHead>Last Updated</TableHead>
                                    <TableHead className="text-right">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {flows.map((flow) => (
                                    <TableRow key={flow.id}>
                                        <TableCell className="font-medium">
                                            <div className="flex flex-col">
                                                <span>{flow.name}</span>
                                                {flow.flow_id && (
                                                    <span className="text-xs text-muted-foreground font-mono">
                                                        ID: {flow.flow_id}
                                                    </span>
                                                )}
                                            </div>
                                        </TableCell>
                                        <TableCell>{getStatusBadge(flow.status)}</TableCell>
                                        <TableCell>
                                            <div className="flex flex-col text-xs text-muted-foreground">
                                                <span>Responses: {flow.responses?.[0]?.count || 0}</span>
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex gap-1 flex-wrap">
                                                {flow.categories?.map((cat) => (
                                                    <Badge key={cat} variant="outline" className="text-[10px]">
                                                        {cat}
                                                    </Badge>
                                                ))}
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-sm text-muted-foreground">
                                            {format(new Date(flow.updated_at), "MMM d, yyyy HH:mm")}
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <div className="flex justify-end gap-2">
                                                <Link href={`/whatsapp-flows/create?ai_id=${ai_id}&flow_id=${flow.id}`}>
                                                    <Button variant="ghost" size="sm">
                                                        <Edit className="h-4 w-4 mr-1" />
                                                        Edit
                                                    </Button>
                                                </Link>

                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    className="text-red-500 hover:text-red-600 hover:bg-red-50"
                                                    onClick={() => handleDelete(flow.id)}
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}

export default function FlowsListPage() {
    return (
        <Suspense fallback={
            <div className="p-6 space-y-6 max-w-6xl mx-auto">
                <div className="text-center py-10">Loading...</div>
            </div>
        }>
            <FlowsListContent />
        </Suspense>
    );
}
