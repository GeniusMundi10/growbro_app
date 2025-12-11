"use client";

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Calendar, Box, Ticket, Trash2, Plus, Globe, MessageCircle, Phone, Mail, Check, Smartphone, Tablet } from "lucide-react";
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
    const [editingServiceKey, setEditingServiceKey] = useState<string | null>(null);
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
            if (editingServiceKey) {
                // UPDATE EXISTING SERVICE
                return {
                    ...prev,
                    services: prev.services.map((svc) => {
                        if (svc.key === editingServiceKey) {
                            return {
                                ...svc,
                                name: trimmed,
                                booking_type: newService.booking_type,
                                workflow_type: newService.booking_type,
                                description: newService.description.trim(),
                                active: newService.active,
                                channels: Array.from(new Set(newService.channels)),
                                duration_minutes: typeof newService.duration_minutes === "number" ? newService.duration_minutes : undefined,
                            };
                        }
                        return svc;
                    }),
                };
            } else {
                // CREATE NEW SERVICE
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
            }
        });

        resetForm();
    };

    const handleEditService = (service: BookingService) => {
        setEditingServiceKey(service.key);
        setNewService({
            name: service.name,
            description: service.description || "",
            booking_type: service.booking_type || "appointment",
            workflow_type: service.workflow_type || "appointment",
            channels: service.channels || ["web"],
            duration_minutes: service.duration_minutes || 30,
            active: service.active,
        });
        setIsCreateServiceOpen(true);
    };

    const resetForm = () => {
        setNewService({
            name: "",
            description: "",
            booking_type: "appointment",
            workflow_type: "appointment",
            channels: ["web", "whatsapp"],
            duration_minutes: 30,
            active: true,
        });
        setEditingServiceKey(null);
        setIsCreateServiceOpen(false);
    };

    const getChannelIcon = (channel: string) => {
        switch (channel) {
            case 'web': return <Globe className="h-6 w-6" />;
            case 'whatsapp': return <MessageCircle className="h-6 w-6" />;
            case 'email': return <Mail className="h-6 w-6" />;
            case 'phone': return <Phone className="h-6 w-6" />;
            default: return <Smartphone className="h-6 w-6" />;
        }
    };

    const getChannelLabel = (channel: string) => {
        switch (channel) {
            case 'web': return "Website Widget";
            case 'whatsapp': return "WhatsApp Bot";
            case 'email': return "Email Assistant";
            case 'phone': return "Voice Agent";
            default: return channel;
        }
    };

    const getWorkflowIcon = (type: string) => {
        if (type === 'appointment') return <Calendar className="h-8 w-8 text-purple-600 mb-3" />;
        if (type === 'on_demand') return <Box className="h-8 w-8 text-orange-600 mb-3" />;
        return <Ticket className="h-8 w-8 text-pink-600 mb-3" />;
    };

    return (
        <div className="space-y-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-gray-100">
                <div>
                    <h3 className="text-2xl font-bold text-gray-900">Services</h3>
                    <p className="text-sm text-gray-500 mt-1">
                        Build the catalog of services your AI agent can perform for customers.
                    </p>
                </div>
                <Dialog open={isCreateServiceOpen} onOpenChange={(open) => {
                    if (!open) resetForm();
                    setIsCreateServiceOpen(open);
                }}>
                    <DialogTrigger asChild>
                        <Button size="lg" className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 shadow-md text-white border-0 font-medium" onClick={() => { setEditingServiceKey(null); }}>
                            <Plus className="h-5 w-5 mr-2" />
                            Create New Service
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-[900px]">
                        <DialogHeader>
                            <DialogTitle className="text-2xl font-bold">{editingServiceKey ? "Edit Service" : "Create New Service"}</DialogTitle>
                            <DialogDescription className="text-base">
                                {editingServiceKey ? "Modify the details of this service." : "What kind of service would you like your agent to handle?"}
                            </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-8 py-6">

                            {/* Visual Workflow Type Selector */}
                            <div className="space-y-4">
                                <Label className="text-base font-semibold text-gray-900">1. Select Service Type</Label>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    {WORKFLOW_OPTIONS.map((opt) => {
                                        const isSelected = newService.booking_type === opt.value;
                                        return (
                                            <div
                                                key={opt.value}
                                                onClick={() => setNewService(prev => ({ ...prev, booking_type: opt.value, workflow_type: opt.value }))}
                                                className={cn(
                                                    "relative cursor-pointer rounded-xl border-2 p-5 transition-all duration-200 hover:shadow-md",
                                                    isSelected ? "border-indigo-600 bg-indigo-50/50" : "border-gray-200 bg-white hover:border-gray-300"
                                                )}
                                            >
                                                {isSelected && <div className="absolute top-3 right-3 bg-indigo-600 text-white rounded-full p-0.5"><Check className="h-3 w-3" /></div>}
                                                {getWorkflowIcon(opt.value)}
                                                <h4 className="font-bold text-gray-900 mb-1">{opt.label.replace(/^[^\s]+\s/, '')}</h4>
                                                <p className="text-xs text-gray-500 leading-relaxed">{opt.description}</p>
                                                <p className="text-[10px] text-indigo-600/80 font-medium mt-3 uppercase tracking-wide">
                                                    Best for: {opt.examples.split(",")[0]}
                                                </p>
                                            </div>
                                        )
                                    })}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <div className="space-y-4">
                                    <Label className="text-base font-semibold text-gray-900">2. Basic Details</Label>
                                    <div className="space-y-4 bg-gray-50/50 p-5 rounded-xl border border-gray-100">
                                        <div className="space-y-2">
                                            <Label className="text-sm font-medium text-gray-700">Service Name</Label>
                                            <Input
                                                placeholder="e.g., Free Consultation"
                                                value={newService.name}
                                                onChange={(e) => setNewService(prev => ({ ...prev, name: e.target.value }))}
                                                className="bg-white"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-sm font-medium text-gray-700">Customer-Facing Description</Label>
                                            <Textarea
                                                placeholder="This will be shown to customers when they ask about this service..."
                                                value={newService.description}
                                                onChange={(e) => setNewService(prev => ({ ...prev, description: e.target.value }))}
                                                className="bg-white resize-none"
                                                rows={3}
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-sm font-medium text-gray-700">Duration (Minutes)</Label>
                                            <Input
                                                type="number"
                                                step={5}
                                                min={5}
                                                value={newService.duration_minutes || ''}
                                                onChange={(e) => setNewService(prev => ({ ...prev, duration_minutes: parseInt(e.target.value) || undefined }))}
                                                className="bg-white"
                                            />
                                            <p className="text-xs text-gray-500">Average time this service takes to complete.</p>
                                        </div>
                                    </div>
                                </div>

                                {/* Visual Channel Selector */}
                                <div className="space-y-4">
                                    <Label className="text-base font-semibold text-gray-900">3. Available on Channels</Label>
                                    <div className="grid grid-cols-2 gap-3">
                                        {SERVICE_CHANNELS.map(channel => {
                                            const isSelected = newService.channels.includes(channel);
                                            return (
                                                <div
                                                    key={channel}
                                                    onClick={() => toggleDraftServiceChannel(channel)}
                                                    className={cn(
                                                        "cursor-pointer flex flex-col items-center justify-center gap-2 p-4 rounded-xl border transition-all",
                                                        isSelected
                                                            ? "bg-indigo-600 text-white border-indigo-600 shadow-md transform scale-105"
                                                            : "bg-white text-gray-500 border-gray-200 hover:bg-gray-50"
                                                    )}
                                                >
                                                    {getChannelIcon(channel)}
                                                    <span className="text-xs font-bold uppercase tracking-wider">{channel}</span>
                                                </div>
                                            )
                                        })}
                                    </div>
                                    <p className="text-xs text-gray-500 text-center mt-2">
                                        Click to toggle where this service can be booked.
                                    </p>
                                </div>
                            </div>

                        </div>
                        <DialogFooter className="py-4 border-t border-gray-100">
                            <Button variant="outline" size="lg" onClick={resetForm}>Cancel</Button>
                            <Button onClick={handleAddService} size="lg" className="bg-indigo-600 hover:bg-indigo-700 text-white px-8">
                                {editingServiceKey ? "Save Changes" : "Create Service"}
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>

            {bookingConfig.services.length === 0 ? (
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex flex-col items-center justify-center py-20 bg-white rounded-3xl border border-gray-100 shadow-sm text-center px-4"
                >
                    <div className="h-24 w-24 bg-indigo-50 text-indigo-500 rounded-full flex items-center justify-center mb-6 animate-pulse">
                        <Box className="h-10 w-10" />
                    </div>
                    <h3 className="text-2xl font-bold text-gray-900 mb-2">Your Service Catalog is Empty</h3>
                    <p className="text-gray-500 max-w-md mb-8 text-lg">
                        Start by adding a service. This teaches your AI agent exactly what it can offer to your customers.
                    </p>
                    <Button
                        size="lg"
                        className="bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg rounded-full px-8"
                        onClick={() => setIsCreateServiceOpen(true)}
                    >
                        <Plus className="h-5 w-5 mr-2" />
                        Add First Service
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
                                <div className="bg-white rounded-2xl border border-gray-200 shadow-sm hover:shadow-md transition-all overflow-hidden group">
                                    <div className="flex items-stretch min-h-[160px]">
                                        {/* Left Visual Strip */}
                                        <div className={cn(
                                            "w-3",
                                            service.active
                                                ? (service.booking_type === 'appointment' ? "bg-purple-500" : service.booking_type === 'on_demand' ? "bg-orange-500" : "bg-pink-500")
                                                : "bg-gray-300"
                                        )} />

                                        <div className="flex-1 p-6 md:p-8 flex flex-col md:flex-row gap-8">
                                            {/* Main Content */}
                                            <div className="flex-1 space-y-4">
                                                <div className="flex items-start justify-between">
                                                    <div className="flex items-center gap-4">
                                                        <div className={cn(
                                                            "h-14 w-14 rounded-2xl flex items-center justify-center shadow-sm",
                                                            service.booking_type === 'appointment' ? "bg-purple-50 text-purple-600" :
                                                                service.booking_type === 'on_demand' ? "bg-orange-50 text-orange-600" :
                                                                    "bg-blue-50 text-blue-600"
                                                        )}>
                                                            {service.booking_type === 'appointment' && <Calendar className="h-7 w-7" />}
                                                            {service.booking_type === 'on_demand' && <Box className="h-7 w-7" />}
                                                            {(!service.booking_type || service.booking_type === 'event') && <Ticket className="h-7 w-7" />}
                                                        </div>
                                                        <div>
                                                            <h4 className="text-xl font-bold text-gray-900 flex items-center gap-3">
                                                                {service.name}
                                                                {!service.active && <Badge variant="secondary" className="bg-gray-100 text-gray-500 font-medium">Inactive</Badge>}
                                                            </h4>
                                                            <p className="text-sm text-gray-500 mt-1 font-medium flex items-center gap-2">
                                                                {WORKFLOW_OPTIONS.find(o => o.value === (service.booking_type || service.workflow_type))?.label}
                                                                <span className="h-1 w-1 bg-gray-300 rounded-full"></span>
                                                                {service.duration_minutes} mins
                                                            </p>
                                                        </div>
                                                    </div>

                                                    <div className="flex items-center gap-2 md:hidden">
                                                        <Button variant="ghost" size="icon" onClick={() => handleRemoveService(service.key)}>
                                                            <Trash2 className="h-5 w-5 text-gray-400" />
                                                        </Button>
                                                    </div>
                                                </div>

                                                <p className="text-gray-600 text-base leading-relaxed bg-gray-50/50 p-4 rounded-xl border border-gray-100/50">
                                                    {service.description || <span className="text-gray-400 italic">No description provided for customers.</span>}
                                                </p>
                                            </div>

                                            {/* Right Actions & Status */}
                                            <div className="flex flex-row md:flex-col items-center md:items-end justify-between md:justify-center gap-6 min-w-[200px] border-t md:border-t-0 md:border-l border-gray-100 pt-4 md:pt-0 md:pl-8">

                                                <div className="flex items-center gap-3">
                                                    <Label className="text-sm font-semibold text-gray-700 cursor-pointer" htmlFor={`active-${service.key}`}>
                                                        {service.active ? 'Enabled' : 'Disabled'}
                                                    </Label>
                                                    <Switch
                                                        id={`active-${service.key}`}
                                                        checked={service.active}
                                                        onCheckedChange={(checked) => updateService(service.key, { active: checked })}
                                                        className="scale-110 data-[state=checked]:bg-green-600"
                                                    />
                                                </div>

                                                <div className="flex items-center gap-1.5 bg-gray-50 p-1.5 rounded-lg">
                                                    {SERVICE_CHANNELS.map(channel => (
                                                        <div
                                                            key={channel}
                                                            className={cn(
                                                                "p-2 rounded-md transition-all",
                                                                service.channels.includes(channel)
                                                                    ? "bg-white text-indigo-600 shadow-sm"
                                                                    : "text-gray-300"
                                                            )}
                                                            title={service.channels.includes(channel) ? `Available on ${channel}` : `Not available on ${channel}`}
                                                        >
                                                            {channel === 'web' && <Globe className="h-4 w-4" />}
                                                            {channel === 'whatsapp' && <MessageCircle className="h-4 w-4" />}
                                                            {channel === 'email' && <Mail className="h-4 w-4" />}
                                                            {channel === 'phone' && <Phone className="h-4 w-4" />}
                                                        </div>
                                                    ))}
                                                </div>

                                                <Button
                                                    variant="ghost"
                                                    className="text-gray-400 hover:text-red-600 hidden md:flex"
                                                    onClick={() => handleRemoveService(service.key)}
                                                >
                                                    <Trash2 className="h-4 w-4 mr-2" />
                                                    Remove
                                                </Button>

                                                <Button
                                                    variant="outline"
                                                    className="w-full md:w-auto border-indigo-200 text-indigo-700 hover:bg-indigo-50"
                                                    onClick={() => handleEditService(service)}
                                                >
                                                    Edit Details
                                                </Button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </motion.div>
                        ))}
                    </AnimatePresence>
                </div>
            )}
        </div>
    );
}
