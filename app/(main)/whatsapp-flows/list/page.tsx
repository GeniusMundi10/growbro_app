"use client";

import React, { useEffect, useState } from "react";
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
import { Plus, ArrowLeft, Edit, Trash2, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";
import { format } from "date-fns";

// Force dynamic rendering
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

interface Flow {
    id: string;
    flow_id: string | null;
    name: string;
    status: "DRAFT" | "PUBLISHED" | "DEPRECATED" | "SYNC_FAILED";
    created_at: string;
    updated_at: string;
    categories: string[];
}

export default function FlowsListPage() {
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
        setLoading(true);
        try {
            const res = await fetch(`/api/whatsapp/flows/list?ai_id=${ai_id}`);
            const data = await res.json();
            if (data.flows) {
                setFlows(data.flows);
            } else {
                toast.error(data.error || "Failed to load flows");
            }
        } catch (e) {
            console.error("Error loading flows:", e);
            toast.error("Failed to load flows");
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (flowId: string) => {
        if (!confirm("Are you sure you want to delete this flow? This cannot be undone.")) return;

        try {
            const res = await fetch("/api/whatsapp/flows/delete", {
                method: "POST",
                body: JSON.stringify({ flow_id: flowId }),
            });
            const data = await res.json();
            if (data.success) {
                toast.success("Flow deleted");
                loadFlows();
            } else {
                toast.error(data.error || "Failed to delete flow");
            }
        } catch (e) {
            toast.error("Error deleting flow");
        }
    };

    const getStatusBadge = (status: string) => {
        switch (status) {
            case "PUBLISHED":
                return <Badge className="bg-green-500">Published</Badge>;
            case "DRAFT":
                return <Badge variant="secondary">Draft</Badge>;
            case "DEPRECATED":
                return <Badge variant="destructive">Deprecated</Badge>;
            case "SYNC_FAILED":
                return <Badge variant="destructive">Sync Failed</Badge>;
            default:
                return <Badge variant="outline">{status}</Badge>;
        }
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
