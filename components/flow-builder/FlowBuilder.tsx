"use client";

import React, { useEffect, useState } from 'react';
import { useFlowStore } from './useFlowStore';
import { ComponentToolbox } from './ComponentToolbox';
import { FlowCanvas } from './FlowCanvas';
import { PropertiesPanel } from './PropertiesPanel';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ArrowLeft, Save, Play, UploadCloud, Plus } from 'lucide-react';
import Link from "next/link";
import { toast } from "sonner";
import { generateFlowJSON } from './jsonGenerator';
import { validateFlowJSON } from '@/lib/flowValidation';
import { useRouter, useSearchParams } from 'next/navigation';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Smartphone } from 'lucide-react';

import { LogicBuilder } from './LogicBuilder';
import { LayoutTemplate, GitGraph } from 'lucide-react';

export const FlowBuilder: React.FC = () => {
    const { flowName, setFlowName, screens, categories, logicRules, loadState, addScreen, reset } = useFlowStore();
    const [saving, setSaving] = useState(false);
    const [previewOpen, setPreviewOpen] = useState(false);
    const [previewPhone, setPreviewPhone] = useState("");
    const [sendingPreview, setSendingPreview] = useState(false);
    const [viewMode, setViewMode] = useState<'design' | 'logic'>('design');
    const router = useRouter();
    const searchParams = useSearchParams();

    const ai_id = searchParams.get('ai_id');
    const flow_id = searchParams.get('flow_id');

    // Load existing flow if editing, otherwise reset state
    useEffect(() => {
        if (flow_id) {
            loadFlow(flow_id);
        } else {
            reset();
        }
    }, [flow_id]);

    const loadFlow = async (id: string) => {
        try {
            const res = await fetch(`/api/whatsapp/flows/list?ai_id=${ai_id}`);
            const data = await res.json();
            const flow = data.flows?.find((f: any) => f.id === id);

            if (flow && flow.builder_state) {
                loadState(flow.builder_state);
                setFlowName(flow.name);
            }
            // Also load logic rules if they exist in flow_json
            if (flow && flow.flow_json && flow.flow_json.logic && flow.flow_json.logic.rules) {
                loadState({ logicRules: flow.flow_json.logic.rules });
            }
        } catch (e) {
            console.error("Error loading flow:", e);
            toast.error("Failed to load flow");
        }
    };

    const handleSave = async (publish = false): Promise<string | null> => {
        if (!ai_id) {
            toast.error("Missing AI ID");
            return null;
        }

        setSaving(true);
        try {
            const flowJson = generateFlowJSON({
                screens,
                currentScreenId: screens[0].id,
                selectedComponentId: null,
                flowName,
                categories,
                setFlowName: () => { },
                addScreen: () => { },
                deleteScreen: () => { },
                selectScreen: () => { },
                selectComponent: () => { },
                updateScreen: () => { },
                addComponent: () => { },
                deleteComponent: () => { },
                updateComponent: () => { },
                moveComponent: () => { },
                loadState: () => { },
                updateScreenPosition: () => { },
                reset: () => { },
                logicRules: [], // Not needed for generator
                addRule: () => { },
                updateRule: () => { },
                deleteRule: () => { }
            });

            console.log("GENERATED FLOW JSON:", JSON.stringify(flowJson, null, 2));

            // Inject Logic Rules into flow_json
            // This is where we save the rules for the backend Rule Engine
            (flowJson as any).logic = {
                rules: logicRules
            };

            const builderState = {
                screens,
                currentScreenId: screens[0].id,
                flowName,
                categories,
                logicRules // Save state so we can reload it
            };

            // Validate Flow JSON before saving
            const validation = validateFlowJSON(flowJson);

            if (!validation.valid) {
                if (publish) {
                    toast.error(`Cannot publish: ${validation.errors[0]}`);
                    setSaving(false);
                    return null;
                } else {
                    toast.warning(`Saved with errors: ${validation.errors[0]}`);
                }
            }

            if (validation.warnings.length > 0) {
                validation.warnings.forEach(warning => toast.warning(warning));
            }

            const endpoint = flow_id ? '/api/whatsapp/flows/update' : '/api/whatsapp/flows/create';
            const payload: any = {
                ai_id,
                name: flowName,
                builder_state: builderState,
                categories: categories,
                flow_json: flowJson
            };

            if (flow_id) {
                payload.flow_id = flow_id;
            } else {
                // Fetch integration to get user_id (hack/workaround as discussed)
                const integRes = await fetch(`/api/whatsapp/list`);
                const integData = await integRes.json();
                const integ = integData.items?.find((i: any) => i.ai_id === ai_id);
                if (integ) {
                    payload.user_id = integ.user_id;
                }
                if (!payload.user_id) {
                    payload.user_id = "00000000-0000-0000-0000-000000000000";
                }
            }

            const res = await fetch(endpoint, {
                method: 'POST',
                body: JSON.stringify(payload)
            });

            const data = await res.json();

            if (!res.ok) throw new Error(data.error);

            const savedFlowId = flow_id || data.id;

            if (publish) {
                const syncRes = await fetch('/api/whatsapp/flows/sync', {
                    method: 'POST',
                    body: JSON.stringify({
                        flow_id: savedFlowId,
                        publish: true
                    })
                });
                const syncData = await syncRes.json();
                if (!syncRes.ok) throw new Error(syncData.error);
                toast.success("Flow published successfully!");
            } else {
                toast.success("Flow saved successfully!");
            }

            if (!flow_id) {
                router.push(`/whatsapp-flows/create?ai_id=${ai_id}&flow_id=${savedFlowId}`);
            }

            return savedFlowId;
        } catch (e: any) {
            console.error("Error saving flow:", e);
            toast.error(e.message || "Failed to save flow");
            return null;
        } finally {
            setSaving(false);
        }
    };

    const handlePreview = async () => {
        if (!previewPhone) {
            toast.error("Please enter a phone number");
            return;
        }

        setSendingPreview(true);
        try {
            const savedId = await handleSave(false);
            if (!savedId) throw new Error("Failed to save draft");

            const syncRes = await fetch('/api/whatsapp/flows/sync', {
                method: 'POST',
                body: JSON.stringify({
                    flow_id: savedId,
                    publish: false
                })
            });

            if (!syncRes.ok) throw new Error("Failed to sync draft to Meta");

            const sendRes = await fetch('/api/whatsapp/flows/send', {
                method: 'POST',
                body: JSON.stringify({
                    flow_id: savedId,
                    phone_number: previewPhone,
                    ai_id: ai_id
                })
            });

            if (!sendRes.ok) throw new Error("Failed to send preview");

            toast.success("Preview sent! Check your WhatsApp.");
            setPreviewOpen(false);

        } catch (e: any) {
            console.error("Preview error:", e);
            toast.error(e.message || "Failed to send preview");
        } finally {
            setSendingPreview(false);
        }
    };

    return (
        <div className="flex flex-col h-[calc(100vh-4rem)]">
            {/* Header */}
            <div className="border-b bg-white p-4 flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <Link href={`/whatsapp-flows/list?ai_id=${ai_id}`}>
                        <Button variant="ghost" size="icon">
                            <ArrowLeft className="h-4 w-4" />
                        </Button>
                    </Link>
                    <div className="flex items-center gap-2">
                        <Input
                            value={flowName}
                            onChange={(e) => setFlowName(e.target.value)}
                            className="font-semibold text-lg h-auto py-1 px-2 border-transparent hover:border-input focus:border-input w-64"
                        />
                    </div>

                    {/* View Mode Toggle */}
                    <div className="flex bg-gray-100 rounded-lg p-1 gap-1">
                        <Button
                            variant={viewMode === 'design' ? 'white' : 'ghost'}
                            size="sm"
                            onClick={() => setViewMode('design')}
                            className={viewMode === 'design' ? 'bg-white shadow-sm' : ''}
                        >
                            <LayoutTemplate className="w-4 h-4 mr-2" />
                            Design
                        </Button>
                        <Button
                            variant={viewMode === 'logic' ? 'white' : 'ghost'}
                            size="sm"
                            onClick={() => setViewMode('logic')}
                            className={viewMode === 'logic' ? 'bg-white shadow-sm' : ''}
                        >
                            <GitGraph className="w-4 h-4 mr-2" />
                            Logic
                        </Button>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    {viewMode === 'design' && (
                        <Button variant="outline" size="sm" onClick={() => addScreen()}>
                            <Plus className="w-4 h-4 mr-2" />
                            Add Screen
                        </Button>
                    )}
                    <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
                        <DialogTrigger asChild>
                            <Button variant="outline" size="sm">
                                <Smartphone className="w-4 h-4 mr-2" />
                                Preview
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-[425px]">
                            <DialogHeader>
                                <DialogTitle>Send Preview</DialogTitle>
                                <DialogDescription>
                                    Send a test message to your WhatsApp number to preview this Flow.
                                </DialogDescription>
                            </DialogHeader>
                            <div className="grid gap-4 py-4">
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="phone" className="text-right">
                                        Phone
                                    </Label>
                                    <Input
                                        id="phone"
                                        placeholder="+1234567890"
                                        className="col-span-3"
                                        value={previewPhone}
                                        onChange={(e) => setPreviewPhone(e.target.value)}
                                    />
                                </div>
                            </div>
                            <DialogFooter>
                                <Button type="submit" onClick={handlePreview} disabled={sendingPreview}>
                                    {sendingPreview ? "Sending..." : "Send Preview"}
                                </Button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>

                    <Button variant="outline" size="sm" onClick={() => handleSave(false)} disabled={saving}>
                        <Save className="w-4 h-4 mr-2" />
                        Save Draft
                    </Button>
                    <Button size="sm" onClick={() => handleSave(true)} disabled={saving}>
                        <UploadCloud className="w-4 h-4 mr-2" />
                        Publish
                    </Button>
                </div>
            </div>

            {/* Main Content */}
            <div className="flex flex-1 overflow-hidden">
                {viewMode === 'design' ? (
                    <>
                        <ComponentToolbox />
                        <FlowCanvas />
                        <PropertiesPanel />
                    </>
                ) : (
                    <LogicBuilder />
                )}
            </div>
        </div>
    );
};
