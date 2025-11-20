"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, List, MessageSquare } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

interface IntegrationItem {
  ai_id: string;
  ai_name: string | null;
  phone_number: string | null;
  phone_number_id: string | null;
  waba_id: string | null;
  status: string | null;
}

export default function WhatsAppFlowsPage() {
  const [items, setItems] = useState<IntegrationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [displayNameByAi, setDisplayNameByAi] = useState<Record<string, string>>({});

  const loadIntegrations = async () => {
    setLoading(true);
    try {
      const resp = await fetch("/api/whatsapp/list");
      const json = await resp.json();
      const list: IntegrationItem[] = Array.isArray(json?.items) ? json.items : [];
      setItems(list);

      // Fetch verified display names
      const aiIds = Array.from(new Set(list.map((i) => i.ai_id).filter(Boolean)));
      if (aiIds.length > 0) {
        const entries = await Promise.all(
          aiIds.map(async (id) => {
            try {
              const r = await fetch(`/api/whatsapp/display-name/status?ai_id=${encodeURIComponent(id)}`);
              const d = await r.json();
              const name = d?.verified_name || d?.new_display_name || "";
              return [id, name] as const;
            } catch {
              return [id, ""] as const;
            }
          })
        );
        setDisplayNameByAi(Object.fromEntries(entries));
      }
    } catch (e) {
      console.error("Error loading integrations:", e);
      toast.error("Failed to load WhatsApp numbers");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadIntegrations();
  }, []);

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">WhatsApp Flows</h1>
        <p className="text-muted-foreground mt-2">
          Create and manage interactive flows (forms, surveys, bookings) for your WhatsApp numbers.
        </p>
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-10 text-center">
            <MessageSquare className="h-10 w-10 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold">No WhatsApp Numbers Connected</h3>
            <p className="text-muted-foreground max-w-sm mt-2 mb-6">
              Connect a WhatsApp number to start creating Flows.
            </p>
            <Link href="/integrations/whatsapp">
              <Button>Connect WhatsApp</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {items.map((item) => {
            const displayName = displayNameByAi[item.ai_id] || item.ai_name || item.phone_number || "Unknown";
            
            return (
              <Card key={item.ai_id} className="overflow-hidden">
                <CardHeader className="pb-4">
                  <div className="flex justify-between items-start">
                    <div>
                      <CardTitle className="text-xl">{displayName}</CardTitle>
                      <CardDescription className="mt-1 font-mono text-xs">
                        {item.phone_number}
                      </CardDescription>
                    </div>
                    <div className="bg-green-100 text-green-700 px-2 py-1 rounded text-xs font-medium">
                      Connected
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="bg-muted/30 p-4 border-t">
                  <div className="grid grid-cols-2 gap-3">
                    <Link href={`/whatsapp-flows/create?ai_id=${item.ai_id}`} className="w-full">
                      <Button className="w-full" variant="default">
                        <Plus className="mr-2 h-4 w-4" />
                        Create Flow
                      </Button>
                    </Link>
                    <Link href={`/whatsapp-flows/list?ai_id=${item.ai_id}`} className="w-full">
                      <Button className="w-full" variant="outline">
                        <List className="mr-2 h-4 w-4" />
                        View Flows
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
