"use client";

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Sparkles, LayoutTemplate, Briefcase, Zap, Settings2, Info } from "lucide-react";
import { BookingConfig, LABEL_OPTIONS } from "../types";
import { WorkflowVisualizer } from "@/components/agent-workflows/WorkflowVisualizer";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";

interface GeneralTabProps {
    bookingConfig: BookingConfig;
    setBookingConfig: React.Dispatch<React.SetStateAction<BookingConfig>>;
    setTemplateSelectorOpen: (open: boolean) => void;
}

export function GeneralTab({ bookingConfig, setBookingConfig, setTemplateSelectorOpen }: GeneralTabProps) {
    const [showAdvancedLabels, setShowAdvancedLabels] = useState(false);

    const handleIndustryChange = (value: string) => {
        const selected = LABEL_OPTIONS.find((opt) => opt.value === value);
        if (selected) {
            setBookingConfig((prev) => ({
                ...prev,
                industry_type: value,
                labels: {
                    dashboard_title: selected.dashboard_title,
                    scheduled_tab: selected.scheduled_tab,
                    request_tab: selected.request_tab,
                },
            }));
        } else {
            setBookingConfig((prev) => ({ ...prev, industry_type: value }));
        }
    };

    // Helper to update bookingConfig for the new structure
    const updateConfig = (changes: Partial<BookingConfig>) => {
        setBookingConfig((prev) => ({ ...prev, ...changes }));
    };

    return (
        <div className="space-y-8">
            {/* Hero Section */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-emerald-900 via-emerald-800 to-green-900 p-8 text-white shadow-xl">
                {/* Background Pattern */}
                <div className="absolute top-0 right-0 -mr-20 -mt-20 h-64 w-64 rounded-full bg-emerald-500/20 blur-3xl" />
                <div className="absolute bottom-0 left-0 -ml-20 -mb-20 h-64 w-64 rounded-full bg-green-500/20 blur-3xl" />

                <div className="relative z-10 flex flex-col md:flex-row gap-8 items-start md:items-center justify-between">
                    <div className="space-y-4 max-w-xl">
                        <Badge className="bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/30 border-emerald-500/30 px-3 py-1">
                            <Sparkles className="w-3 h-3 mr-2" />
                            AI Agent Configuration
                        </Badge>

                        <div>
                            <h3 className="text-3xl font-bold mb-2">Global Settings</h3>
                            <p className="text-emerald-100/80 leading-relaxed">
                                Configure how your agent behaves, what it calls itself, and enable the booking engine for your customers.
                            </p>
                        </div>
                    </div>

                    <Card className="bg-white/10 border-white/10 backdrop-blur-sm min-w-[300px]">
                        <CardContent className="p-4 space-y-4">
                            <div className="flex items-center justify-between gap-4">
                                <div className="flex items-center gap-3">
                                    <div className="p-2 rounded-lg bg-emerald-500/20">
                                        <Zap className="h-5 w-5 text-emerald-200" />
                                    </div>
                                    <div>
                                        <p className="font-medium text-white">Agent Booking System</p>
                                        <p className="text-xs text-emerald-200/70">
                                            {bookingConfig.enabled ? "System is active" : "System is currently paused"}
                                        </p>
                                    </div>
                                </div>
                                <Switch
                                    checked={bookingConfig.enabled}
                                    onCheckedChange={(checked) => updateConfig({ enabled: checked })}
                                    className="data-[state=checked]:bg-emerald-400"
                                />
                            </div>

                            <Button
                                variant="secondary"
                                className="w-full bg-white/10 hover:bg-white/20 text-white border-white/10"
                                onClick={() => setTemplateSelectorOpen(true)}
                            >
                                <LayoutTemplate className="w-4 h-4 mr-2" />
                                Browse Industry Templates
                            </Button>
                        </CardContent>
                    </Card>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

                {/* Left Column: Configuration */}
                <div className="lg:col-span-2 space-y-6">
                    <Card className="border-gray-200 overflow-hidden">
                        <CardHeader className="bg-gray-50/50 border-b border-gray-100 pb-4">
                            <div className="flex items-center gap-2">
                                <div className="h-8 w-8 bg-indigo-100 text-indigo-600 rounded-lg flex items-center justify-center">
                                    <Briefcase className="h-4 w-4" />
                                </div>
                                <CardTitle className="text-lg">Agent Persona & Industry</CardTitle>
                            </div>
                            <CardDescription>
                                Help the AI understand your business context to better serve customers.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="p-6 space-y-6">
                            <div>
                                <Label className="text-base font-semibold text-gray-900 mb-2 block">What is your industry?</Label>
                                <Select value={bookingConfig.industry_type} onValueChange={handleIndustryChange}>
                                    <SelectTrigger className="h-12 bg-white text-base">
                                        <SelectValue placeholder="Select an industry..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {LABEL_OPTIONS.map((option) => (
                                            <SelectItem key={option.value} value={option.value}>
                                                {option.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <div className="flex items-start gap-2 mt-2 text-sm text-gray-500 bg-blue-50/50 p-3 rounded-lg border border-blue-100">
                                    <Info className="h-4 w-4 text-blue-600 mt-0.5 shrink-0" />
                                    <p>
                                        Selecting an industry automatically configures the AI's vocabulary (e.g. "Patients" vs "Clients") and suggested services.
                                    </p>
                                </div>
                            </div>

                            <div className="pt-4 border-t border-gray-100">
                                <div className="flex items-center justify-between mb-4">
                                    <div>
                                        <Label className="text-base font-semibold text-gray-900">Interface Labels</Label>
                                        <p className="text-sm text-gray-500">Customize how tabs and titles appear.</p>
                                    </div>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => setShowAdvancedLabels(!showAdvancedLabels)}
                                        className="text-indigo-600 h-8"
                                    >
                                        {showAdvancedLabels ? "Hide Advanced" : "Show Advanced"}
                                    </Button>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label className="text-xs font-bold uppercase tracking-wider text-gray-500">Dashboard Title</Label>
                                        <Input
                                            value={bookingConfig.labels.dashboard_title}
                                            onChange={(e) =>
                                                setBookingConfig((prev) => ({
                                                    ...prev,
                                                    labels: { ...prev.labels, dashboard_title: e.target.value },
                                                }))
                                            }
                                            className="bg-white"
                                        />
                                    </div>

                                    {showAdvancedLabels && (
                                        <>
                                            <div className="space-y-2 animate-in fade-in slide-in-from-top-2 duration-300">
                                                <Label className="text-xs font-bold uppercase tracking-wider text-gray-500">"Scheduled" Tab Name</Label>
                                                <Input
                                                    value={bookingConfig.labels.scheduled_tab}
                                                    onChange={(e) =>
                                                        setBookingConfig((prev) => ({
                                                            ...prev,
                                                            labels: { ...prev.labels, scheduled_tab: e.target.value },
                                                        }))
                                                    }
                                                    className="bg-white"
                                                />
                                            </div>
                                            <div className="space-y-2 animate-in fade-in slide-in-from-top-4 duration-300">
                                                <Label className="text-xs font-bold uppercase tracking-wider text-gray-500">"Requests" Tab Name</Label>
                                                <Input
                                                    value={bookingConfig.labels.request_tab}
                                                    onChange={(e) =>
                                                        setBookingConfig((prev) => ({
                                                            ...prev,
                                                            labels: { ...prev.labels, request_tab: e.target.value },
                                                        }))
                                                    }
                                                    className="bg-white"
                                                />
                                            </div>
                                        </>
                                    )}
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Right Column: Visualizer */}
                <div className="space-y-6">
                    <Card className="bg-gray-900 border-gray-800 text-white overflow-hidden shadow-2xl">
                        <CardHeader className="border-b border-gray-800 pb-4 bg-gray-900/50">
                            <div className="flex items-center gap-2">
                                <Settings2 className="h-4 w-4 text-indigo-400" />
                                <CardTitle className="text-sm font-medium text-gray-300">Live Preview</CardTitle>
                            </div>
                        </CardHeader>
                        <CardContent className="p-0">
                            <div className="bg-gray-950 p-6 min-h-[300px] flex items-center justify-center">
                                <WorkflowVisualizer config={bookingConfig} />
                            </div>
                            <div className="p-4 bg-gray-900 border-t border-gray-800 text-xs text-gray-500 text-center">
                                This is a simplified preview of your agent flow logic.
                            </div>
                        </CardContent>
                    </Card>
                </div>

            </div>
        </div>
    );
}
