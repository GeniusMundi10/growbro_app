"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Globe, Sparkles, Edit2, LayoutTemplate } from "lucide-react";
import { WorkflowVisualizer } from "@/components/agent-workflows/WorkflowVisualizer";
import { BookingConfig, LABEL_OPTIONS } from "../types";
import { motion } from "framer-motion";

interface GeneralTabProps {
    bookingConfig: BookingConfig;
    setBookingConfig: React.Dispatch<React.SetStateAction<BookingConfig>>;
    setTemplateSelectorOpen: (open: boolean) => void;
}

export function GeneralTab({ bookingConfig, setBookingConfig, setTemplateSelectorOpen }: GeneralTabProps) {
    return (
        <div className="space-y-6">
            <WorkflowVisualizer />

            <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
            >
                <Card className="border-indigo-100 shadow-sm overflow-hidden">
                    <CardHeader className="bg-gradient-to-r from-indigo-50/50 to-white">
                        <CardTitle className="text-indigo-900">Platform Configuration</CardTitle>
                        <CardDescription>Control global booking behaviour and labels</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-8 pt-6">
                        {/* Enable Toggle */}
                        <div className="flex items-center justify-between p-5 bg-white rounded-xl border border-indigo-100 shadow-sm transition-all hover:shadow-md">
                            <div className="flex items-center gap-4">
                                <div className={`h-12 w-12 rounded-full flex items-center justify-center transition-colors ${bookingConfig.enabled ? 'bg-indigo-100 text-indigo-600' : 'bg-gray-100 text-gray-400'}`}>
                                    <Globe className="h-6 w-6" />
                                </div>
                                <div>
                                    <Label className="text-lg font-semibold text-gray-900 cursor-pointer">Enable Booking System</Label>
                                    <p className="text-sm text-gray-500 mt-1">Allow customers to submit bookings across supported channels</p>
                                </div>
                            </div>
                            <Switch
                                checked={bookingConfig.enabled}
                                onCheckedChange={(checked) => setBookingConfig((prev) => ({ ...prev, enabled: checked }))}
                                className="data-[state=checked]:bg-indigo-600 scale-125"
                            />
                        </div>

                        {/* Template Selector Section */}
                        <div className="relative overflow-hidden p-6 bg-gradient-to-br from-indigo-600 to-purple-700 rounded-xl text-white shadow-lg group">
                            <div className="absolute top-0 right-0 -mt-4 -mr-4 w-32 h-32 bg-white/10 rounded-full blur-2xl group-hover:bg-white/20 transition-all"></div>

                            <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">
                                <div className="flex-1">
                                    <div className="flex items-center gap-2.5 mb-3">
                                        <span className="bg-white/20 p-1.5 rounded-lg backdrop-blur-sm">
                                            <Sparkles className="h-5 w-5 text-yellow-300" />
                                        </span>
                                        <h3 className="text-xl font-bold">Quick Start with Templates</h3>
                                    </div>
                                    <p className="text-indigo-100/90 mb-6 max-w-xl leading-relaxed">
                                        Don't start from scratch. Choose from our industry-specific templates to instantly configure your services, forms, and settings.
                                    </p>
                                    <Button
                                        onClick={() => setTemplateSelectorOpen(true)}
                                        className="bg-white text-indigo-600 hover:bg-white/90 shadow-xl border-0 font-semibold"
                                        size="lg"
                                    >
                                        <LayoutTemplate className="h-4 w-4 mr-2" />
                                        Browse Templates
                                    </Button>
                                </div>
                                <div className="hidden md:block text-[5rem] animate-pulse opacity-30 select-none">
                                    🚀
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                            {/* Industry Type */}
                            <div className="space-y-4">
                                <div>
                                    <Label className="text-base font-medium mb-1.5 block">Industry Type</Label>
                                    <Input
                                        placeholder="e.g. healthcare"
                                        value={bookingConfig.industry_type}
                                        onChange={(event) => setBookingConfig((prev) => ({ ...prev, industry_type: event.target.value }))}
                                        className="max-w-md border-gray-200 focus:border-indigo-300 focus:ring-indigo-100"
                                    />
                                    <p className="text-xs text-gray-500 mt-2 flex items-center gap-1">
                                        <span className="inline-block w-1 h-1 bg-indigo-400 rounded-full"></span>
                                        Used to optimize AI responses for your specific field
                                    </p>
                                </div>
                            </div>

                            {/* Interface Labels */}
                            <div className="space-y-6 lg:pl-8 lg:border-l border-gray-100">
                                <div className="flex items-center gap-2 mb-2">
                                    <div className="p-1.5 bg-gray-100 rounded-md">
                                        <Edit2 className="h-4 w-4 text-gray-600" />
                                    </div>
                                    <div>
                                        <h3 className="font-semibold text-gray-900">Interface Customization</h3>
                                        <p className="text-xs text-gray-500">How the booking interface appears to customers</p>
                                    </div>
                                </div>

                                <div className="space-y-5">
                                    <div className="space-y-3">
                                        <Label htmlFor="label-preset" className="text-sm font-medium text-gray-700">Load a Preset</Label>
                                        <Select
                                            value={LABEL_OPTIONS.find(opt => opt.dashboard_title === bookingConfig.labels.dashboard_title && opt.scheduled_tab === bookingConfig.labels.scheduled_tab && opt.request_tab === bookingConfig.labels.request_tab)?.value || "custom"}
                                            onValueChange={(value) => {
                                                if (value === "custom") {
                                                    // Keep current custom values
                                                } else {
                                                    const preset = LABEL_OPTIONS.find(opt => opt.value === value);
                                                    if (preset) {
                                                        setBookingConfig(prev => ({
                                                            ...prev,
                                                            labels: {
                                                                dashboard_title: preset.dashboard_title,
                                                                scheduled_tab: preset.scheduled_tab,
                                                                request_tab: preset.request_tab
                                                            }
                                                        }));
                                                    }
                                                }
                                            }}
                                        >
                                            <SelectTrigger className="bg-gray-50/50 border-gray-200">
                                                <SelectValue placeholder="Select a label preset" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {LABEL_OPTIONS.map(option => (
                                                    <SelectItem key={option.value} value={option.value}>
                                                        {option.label}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    <div className="space-y-4 pt-2">
                                        <div>
                                            <Label htmlFor="dashboard-title" className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5 block">Dashboard Title</Label>
                                            <Input
                                                id="dashboard-title"
                                                value={bookingConfig.labels.dashboard_title}
                                                onChange={(e) => setBookingConfig(prev => ({
                                                    ...prev,
                                                    labels: { ...prev.labels, dashboard_title: e.target.value }
                                                }))}
                                                placeholder="e.g., Patient Bookings"
                                                className="bg-gray-50/30"
                                            />
                                        </div>
                                        <div className="grid grid-cols-2 gap-4">
                                            <div>
                                                <Label htmlFor="scheduled-tab" className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5 block">Scheduled Tab</Label>
                                                <Input
                                                    id="scheduled-tab"
                                                    value={bookingConfig.labels.scheduled_tab}
                                                    onChange={(e) => setBookingConfig(prev => ({
                                                        ...prev,
                                                        labels: { ...prev.labels, scheduled_tab: e.target.value }
                                                    }))}
                                                    placeholder="e.g., Appointments"
                                                    className="bg-gray-50/30"
                                                />
                                            </div>
                                            <div>
                                                <Label htmlFor="request-tab" className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5 block">Request Tab</Label>
                                                <Input
                                                    id="request-tab"
                                                    value={bookingConfig.labels.request_tab}
                                                    onChange={(e) => setBookingConfig(prev => ({
                                                        ...prev,
                                                        labels: { ...prev.labels, request_tab: e.target.value }
                                                    }))}
                                                    placeholder="e.g., Consultations"
                                                    className="bg-gray-50/30"
                                                />
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </motion.div>
        </div>
    );
}
