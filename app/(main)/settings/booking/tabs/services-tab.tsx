"use client";

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Calendar, Box, Ticket, Trash2, Plus, Globe, MessageCircle, Phone, Mail, MoreHorizontal } from "lucide-react";
import { BookingConfig, BookingService, WORKFLOW_OPTIONS, SERVICE_CHANNELS, WorkflowType } from "../types";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";

interface ServicesTabProps {
    bookingConfig: BookingConfig;
    setBookingConfig: React.Dispatch<React.SetStateAction<BookingConfig>>;
}

const generateServiceKey = (value: string) => {
    const slugify = (text: string) =>
        text
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9]+/g, "_")
            .replace(/^_+|_+$/g, "");

    const base = slugify(value) || "service";
    return `${base}_${Math.random().toString(36).slice(2, 8)}`;
};

export function ServicesTab({ bookingConfig, setBookingConfig }: ServicesTabProps) {
    const [isCreateServiceOpen, setIsCreateServiceOpen] = useState(false);
    const [newService, setNewService] = useState({
        name: "",
        description: "",
        booking_type: "appointment" as WorkflowType,
        workflow_type: "appointment" as WorkflowType,
        channels: ["web", "whatsapp"],
        duration_minutes: 30 as number | undefined,
        active: true,
    });

    const updateService = (key: string, updates: Partial<BookingService>) => {
        setBookingConfig((prev) => ({
            ...prev,
            services: prev.services.map((service) => (service.key === key ? { ...service, ...updates } : service)),
        }));
    };

    const toggleServiceChannel = (key: string, channel: string) => {
        setBookingConfig((prev) => ({
            ...prev,
            services: prev.services.map((service) => {
                if (service.key !== key) return service;
                const exists = service.channels.includes(channel);
                const channels = exists
                    ? service.channels.filter((value) => value !== channel)
                    : [...service.channels, channel];
                return {
                    ...service,
                    channels: channels.length > 0 ? channels : ["web"],
                };
            }),
        }));
    };

    const handleRemoveService = (key: string) => {
        setBookingConfig((prev) => ({
            ...prev,
            services: prev.services.filter((service) => service.key !== key),
            forms: prev.forms.map((field) => ({
                ...field,
                service_keys: field.service_keys.filter((value) => value !== key),
            })),
        }));
    };

    const toggleDraftServiceChannel = (channel: string) => {
        setNewService((prev) => {
            const exists = prev.channels.includes(channel);
            const channels = exists ? prev.channels.filter((value) => value !== channel) : [...prev.channels, channel];
            return {
                ...prev,
                channels: channels.length > 0 ? channels : ["web"],
            };
        });
    };

    const handleAddService = () => {
        const trimmed = newService.name.trim();
        if (!trimmed) {
            alert("Service name is required");
            return;
        }

        setBookingConfig((prev) => {
            const existing = new Set(prev.services.map((item) => item.key));
            let key = generateServiceKey(trimmed);
            while (existing.has(key)) {
                key = generateServiceKey(`${trimmed}_${Math.random().toString(36).slice(2, 4)}`);
            }

            const service: BookingService = {
                key,
                name: trimmed,
                booking_type: newService.booking_type,
                workflow_type: newService.booking_type,
                description: newService.description.trim(),
                active: newService.active,
                channels: Array.from(new Set(newService.channels)),
                duration_minutes: typeof newService.duration_minutes === "number" ? newService.duration_minutes : undefined,
            };

            return {
                ...prev,
                services: [...prev.services, service],
            };
        });

        setNewService({
            name: "",
            description: "",
            booking_type: "appointment",
            workflow_type: "appointment",
            channels: ["web", "whatsapp"],
            duration_minutes: 30,
            active: true,
        });
        setIsCreateServiceOpen(false);
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h3 className="text-xl font-bold text-gray-900">Service Catalog</h3>
                    <p className="text-sm text-gray-500">Define the services your AI agent can offer to customers</p>
                </div>
                <Dialog open={isCreateServiceOpen} onOpenChange={setIsCreateServiceOpen}>
                    <DialogTrigger asChild>
                        <Button className="bg-indigo-600 hover:bg-indigo-700 shadow-md transition-all hover:scale-105">
                            <Plus className="h-4 w-4 mr-2" />
                            Create New Service
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-[600px]">
                        <DialogHeader>
                            <DialogTitle>Create New Service</DialogTitle>
                            <DialogDescription>
                                Configure a new service flow for your customers.
                            </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-6 py-4">
                            <div className="space-y-2">
                                <Label>Service Name</Label>
                                <Input
                                    placeholder="e.g., General Consultation"
                                    value={newService.name}
                                    onChange={(e) => setNewService(prev => ({ ...prev, name: e.target.value }))}
                                    className="font-medium"
                                />
                            </div>

                            <div className="space-y-2">
                                <Label>Description</Label>
                                <Textarea
                                    placeholder="Briefly describe this service..."
                                    value={newService.description}
                                    onChange={(e) => setNewService(prev => ({ ...prev, description: e.target.value }))}
                                    className="resize-none"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label>Workflow Type</Label>
                                    <Select
                                        value={newService.booking_type}
                                        onValueChange={(value: WorkflowType) => setNewService(prev => ({ ...prev, booking_type: value, workflow_type: value }))}
                                    >
                                        <SelectTrigger>
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {WORKFLOW_OPTIONS.map(opt => (
                                                <SelectItem key={opt.value} value={opt.value}>
                                                    <span className="flex items-center gap-2">
                                                        {opt.value === 'appointment' && <Calendar className="h-4 w-4 text-purple-500" />}
                                                        {opt.value === 'on_demand' && <Box className="h-4 w-4 text-orange-500" />}
                                                        {opt.value === 'event' && <Ticket className="h-4 w-4 text-pink-500" />}
                                                        {opt.label}
                                                    </span>
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-2">
                                    <Label>Duration (min)</Label>
                                    <Input
                                        type="number"
                                        step={5}
                                        min={5}
                                        value={newService.duration_minutes || ''}
                                        onChange={(e) => setNewService(prev => ({ ...prev, duration_minutes: parseInt(e.target.value) || undefined }))}
                                    />
                                </div>
                            </div>

                            <div className="space-y-3">
                                <Label>Allowed Channels</Label>
                                <div className="flex flex-wrap gap-2">
                                    {SERVICE_CHANNELS.map(channel => (
                                        <Button
                                            key={channel}
                                            type="button"
                                            variant={newService.channels.includes(channel) ? "default" : "outline"}
                                            size="sm"
                                            onClick={() => toggleDraftServiceChannel(channel)}
                                            className={cn(
                                                "capitalize transition-all",
                                                newService.channels.includes(channel) ? "bg-indigo-600 hover:bg-indigo-700" : "hover:bg-gray-50"
                                            )}
                                        >
                                            {channel === 'web' && <Globe className="h-3.5 w-3.5 mr-2" />}
                                            {channel === 'whatsapp' && <MessageCircle className="h-3.5 w-3.5 mr-2" />}
                                            {channel === 'phone' && <Phone className="h-3.5 w-3.5 mr-2" />}
                                            {channel === 'email' && <Mail className="h-3.5 w-3.5 mr-2" />}
                                            {channel}
                                        </Button>
                                    ))}
                                </div>
                            </div>
                        </div>
                        <DialogFooter>
                            <Button variant="outline" onClick={() => setIsCreateServiceOpen(false)}>Cancel</Button>
                            <Button onClick={handleAddService} className="bg-indigo-600 hover:bg-indigo-700">Create Service</Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>

            {bookingConfig.services.length === 0 ? (
                <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="text-center py-16 bg-white rounded-2xl border-2 border-dashed border-gray-200 shadow-sm"
                >
                    <div className="h-16 w-16 bg-gradient-to-br from-indigo-50 to-purple-50 text-indigo-500 rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner ring-4 ring-white">
                        <Box className="h-8 w-8" />
                    </div>
                    <h3 className="text-xl font-bold text-gray-900">No services configured</h3>
                    <p className="text-gray-500 mt-2 max-w-sm mx-auto leading-relaxed">
                        Create your first service to start accepting bookings and requests from your customers.
                    </p>
                    <Button
                        className="mt-8 bg-white text-indigo-600 border border-indigo-200 hover:bg-indigo-50"
                        variant="outline"
                        onClick={() => setIsCreateServiceOpen(true)}
                    >
                        <Plus className="h-4 w-4 mr-2" />
                        Create Service
                    </Button>
                </motion.div>
            ) : (
                <div className="grid grid-cols-1 gap-6">
                    <AnimatePresence>
                        {bookingConfig.services.map((service, index) => (
                            <motion.div
                                key={service.key}
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.95 }}
                                transition={{ delay: index * 0.05 }}
                            >
                                <Card className="group hover:shadow-lg transition-all border-gray-200 overflow-hidden">
                                    <div className={cn(
                                        "h-1.5 w-full",
                                        service.active
                                            ? (service.booking_type === 'appointment' ? "bg-purple-500" : service.booking_type === 'on_demand' ? "bg-orange-500" : "bg-blue-500")
                                            : "bg-gray-200"
                                    )} />
                                    <CardHeader className="pb-4">
                                        <div className="flex items-start justify-between gap-4">
                                            <div className="flex items-center gap-4">
                                                <div className={cn(
                                                    "h-12 w-12 rounded-xl flex items-center justify-center shadow-sm",
                                                    service.booking_type === 'appointment' ? "bg-purple-100 text-purple-600" :
                                                        service.booking_type === 'on_demand' ? "bg-orange-100 text-orange-600" :
                                                            "bg-blue-100 text-blue-600"
                                                )}>
                                                    {service.booking_type === 'appointment' && <Calendar className="h-6 w-6" />}
                                                    {service.booking_type === 'on_demand' && <Box className="h-6 w-6" />}
                                                    {(!service.booking_type || service.booking_type === 'event') && <Ticket className="h-6 w-6" />}
                                                </div>
                                                <div>
                                                    <CardTitle className="text-lg font-bold flex items-center gap-3">
                                                        {service.name}
                                                        {!service.active && (
                                                            <Badge variant="secondary" className="text-xs font-normal bg-gray-100 text-gray-500">Inactive</Badge>
                                                        )}
                                                    </CardTitle>
                                                    <CardDescription className="line-clamp-1 mt-1 font-medium">
                                                        {WORKFLOW_OPTIONS.find(o => o.value === (service.booking_type || service.workflow_type))?.label}
                                                    </CardDescription>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <div className="flex items-center gap-2 mr-2 bg-gray-50 p-1 rounded-lg border border-gray-100">
                                                    <span className={cn("text-xs font-medium px-2 uppercase", service.active ? "text-gray-600" : "text-gray-400")}>{service.active ? 'Active' : 'Disabled'}</span>
                                                    <Switch
                                                        checked={service.active}
                                                        onCheckedChange={(checked) => updateService(service.key, { active: checked })}
                                                        className="scale-90"
                                                    />
                                                </div>
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="text-gray-400 hover:text-red-600 hover:bg-red-50"
                                                    onClick={() => handleRemoveService(service.key)}
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        </div>
                                    </CardHeader>
                                    <CardContent className="bg-gray-50/50 pt-6 border-t border-gray-100">
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                            <div className="space-y-5">
                                                <div className="space-y-3">
                                                    <Label className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-2">
                                                        Basic Info
                                                    </Label>
                                                    <Input
                                                        value={service.name}
                                                        onChange={(e) => updateService(service.key, { name: e.target.value })}
                                                        className="font-semibold text-gray-900 bg-white"
                                                    />
                                                    <Textarea
                                                        value={service.description}
                                                        onChange={(e) => updateService(service.key, { description: e.target.value })}
                                                        placeholder="Service description..."
                                                        rows={2}
                                                        className="resize-none bg-white min-h-[80px]"
                                                    />
                                                </div>
                                            </div>
                                            <div className="space-y-5">
                                                <div className="space-y-3">
                                                    <Label className="text-xs font-bold text-gray-400 uppercase tracking-wider">Configuration</Label>
                                                    <div className="grid grid-cols-2 gap-4">
                                                        <div>
                                                            <Label className="text-xs text-gray-500 mb-1.5 block">Type</Label>
                                                            <Select
                                                                value={service.booking_type || service.workflow_type}
                                                                onValueChange={(value: WorkflowType) => updateService(service.key, { booking_type: value, workflow_type: value })}
                                                            >
                                                                <SelectTrigger className="h-9 bg-white">
                                                                    <SelectValue />
                                                                </SelectTrigger>
                                                                <SelectContent>
                                                                    {WORKFLOW_OPTIONS.map(opt => (
                                                                        <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                                                                    ))}
                                                                </SelectContent>
                                                            </Select>
                                                        </div>
                                                        <div>
                                                            <Label className="text-xs text-gray-500 mb-1.5 block">Duration (min)</Label>
                                                            <Input
                                                                type="number"
                                                                className="h-9 bg-white"
                                                                value={service.duration_minutes || ''}
                                                                onChange={(e) => updateService(service.key, { duration_minutes: parseInt(e.target.value) || undefined })}
                                                            />
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="space-y-2">
                                                    <Label className="text-xs font-bold text-gray-400 uppercase tracking-wider">Channels</Label>
                                                    <div className="flex flex-wrap gap-2">
                                                        {SERVICE_CHANNELS.map(channel => (
                                                            <Button
                                                                key={channel}
                                                                type="button"
                                                                variant={service.channels.includes(channel) ? "secondary" : "ghost"}
                                                                size="sm"
                                                                onClick={() => toggleServiceChannel(service.key, channel)}
                                                                className={cn(
                                                                    "h-8 text-xs capitalize transition-all border",
                                                                    service.channels.includes(channel)
                                                                        ? "bg-indigo-50 text-indigo-700 border-indigo-100 hover:bg-indigo-100 shadow-sm"
                                                                        : "text-gray-500 border-gray-200 bg-white hover:bg-gray-50"
                                                                )}
                                                            >
                                                                {channel}
                                                            </Button>
                                                        ))}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>
                            </motion.div>
                        ))}
                    </AnimatePresence>
                </div>
            )}
        </div>
    );
}
