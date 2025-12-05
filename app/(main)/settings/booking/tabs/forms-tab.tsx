"use client";

import { useState, useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ClipboardList, Trash2, Plus, Type, FileText, List, Hash, Mail, Phone, HelpCircle } from "lucide-react";
import { BookingConfig, BookingFormField, FormFieldType, FORM_FIELD_TYPES } from "../types";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";

interface FormsTabProps {
    bookingConfig: BookingConfig;
    setBookingConfig: React.Dispatch<React.SetStateAction<BookingConfig>>;
}

const generateFieldId = (value: string) => {
    const slugify = (text: string) =>
        text
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9]+/g, "_")
            .replace(/^_+|_+$/g, "");

    const base = slugify(value) || "field";
    return `${base}_${Math.random().toString(36).slice(2, 8)}`;
};

const getFieldIcon = (type: FormFieldType) => {
    switch (type) {
        case 'textarea': return <FileText className="h-5 w-5" />;
        case 'select': return <List className="h-5 w-5" />;
        case 'number': return <Hash className="h-5 w-5" />;
        case 'email': return <Mail className="h-5 w-5" />;
        case 'phone': return <Phone className="h-5 w-5" />;
        default: return <Type className="h-5 w-5" />;
    }
};

export function FormsTab({ bookingConfig, setBookingConfig }: FormsTabProps) {
    const [isCreateFieldOpen, setIsCreateFieldOpen] = useState(false);
    const [formOptionsInput, setFormOptionsInput] = useState("");
    const [formDraft, setFormDraft] = useState<BookingFormField>({
        id: "",
        label: "",
        type: "text",
        required: true,
        placeholder: "",
        helper_text: "",
        options: [],
        service_keys: [],
    });

    const availableServiceOptions = useMemo(() => bookingConfig.services, [bookingConfig.services]);

    const resetFormDraft = () => {
        setFormDraft({
            id: "",
            label: "",
            type: "text",
            required: true,
            placeholder: "",
            helper_text: "",
            options: [],
            service_keys: [],
        });
        setFormOptionsInput("");
    };

    const updateField = (id: string, updates: Partial<BookingFormField>) => {
        setBookingConfig((prev) => ({
            ...prev,
            forms: prev.forms.map((field) => (field.id === id ? { ...field, ...updates } : field)),
        }));
    };

    const handleRemoveField = (id: string) => {
        setBookingConfig((prev) => ({
            ...prev,
            forms: prev.forms.filter((field) => field.id !== id),
        }));
    };

    const toggleDraftServiceKey = (key: string) => {
        setFormDraft((prev) => {
            const exists = prev.service_keys.includes(key);
            return {
                ...prev,
                service_keys: exists ? prev.service_keys.filter((value) => value !== key) : [...prev.service_keys, key],
            };
        });
    };

    const toggleFieldServiceKey = (id: string, key: string) => {
        setBookingConfig((prev) => ({
            ...prev,
            forms: prev.forms.map((field) => {
                if (field.id !== id) return field;
                const exists = field.service_keys.includes(key);
                return {
                    ...field,
                    service_keys: exists ? field.service_keys.filter((value) => value !== key) : [...field.service_keys, key],
                };
            }),
        }));
    };

    const handleAddField = () => {
        const label = formDraft.label.trim();
        if (!label) {
            alert("Field label is required");
            return;
        }

        if (formDraft.type === "select") {
            const options = formOptionsInput
                .split(/\r?\n|,/)
                .map((value) => value.trim())
                .filter((value) => value.length > 0);
            if (options.length === 0) {
                alert("Select fields require at least one option");
                return;
            }
        }

        const validKeys = bookingConfig.services.map((service) => service.key);
        const field: BookingFormField = {
            id: generateFieldId(label),
            label,
            type: formDraft.type,
            required: formDraft.required,
            placeholder: formDraft.placeholder?.trim() || "",
            helper_text: formDraft.helper_text?.trim() || "",
            options:
                formDraft.type === "select"
                    ? formOptionsInput
                        .split(/\r?\n|,/)
                        .map((value) => value.trim())
                        .filter((value) => value.length > 0)
                    : [],
            service_keys: formDraft.service_keys.filter((key) => validKeys.includes(key)),
        };

        setBookingConfig((prev) => ({
            ...prev,
            forms: [...prev.forms, field],
        }));

        resetFormDraft();
        setIsCreateFieldOpen(false);
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h3 className="text-xl font-bold text-gray-900">Intake Form</h3>
                    <p className="text-sm text-gray-500">Design the questions your agent asks when booking a service.</p>
                </div>
                <Dialog open={isCreateFieldOpen} onOpenChange={setIsCreateFieldOpen}>
                    <DialogTrigger asChild>
                        <Button className="bg-indigo-600 hover:bg-indigo-700 shadow-md">
                            <Plus className="h-4 w-4 mr-2" />
                            Add Form Field
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-[600px]">
                        <DialogHeader>
                            <DialogTitle>Add Form Field</DialogTitle>
                            <DialogDescription>
                                Create a new question for your intake form.
                            </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-6 py-4">
                            <div className="space-y-2">
                                <Label>Field Label (Question)</Label>
                                <Input
                                    placeholder="e.g., What is your budget?"
                                    value={formDraft.label}
                                    onChange={(e) => setFormDraft(prev => ({ ...prev, label: e.target.value }))}
                                    className="font-medium"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label>Response Type</Label>
                                    <Select
                                        value={formDraft.type}
                                        onValueChange={(value: FormFieldType) => {
                                            setFormDraft(prev => ({
                                                ...prev,
                                                type: value,
                                                options: value === "select" ? prev.options : [],
                                            }));
                                            if (value !== "select") setFormOptionsInput("");
                                        }}
                                    >
                                        <SelectTrigger>
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {FORM_FIELD_TYPES.map(type => (
                                                <SelectItem key={type} value={type} className="capitalize">
                                                    {type}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="flex items-center justify-between border rounded-md px-4 bg-gray-50/50">
                                    <Label className="cursor-pointer flex-1 font-medium text-sm">Required Answer</Label>
                                    <Switch
                                        checked={formDraft.required}
                                        onCheckedChange={(checked) => setFormDraft(prev => ({ ...prev, required: checked }))}
                                    />
                                </div>
                            </div>

                            {formDraft.type === "select" && (
                                <div className="space-y-2">
                                    <Label>Options (one per line)</Label>
                                    <Textarea
                                        rows={4}
                                        placeholder={"Option A\nOption B\nOption C"}
                                        value={formOptionsInput}
                                        onChange={(e) => setFormOptionsInput(e.target.value)}
                                        className="bg-gray-50"
                                    />
                                </div>
                            )}

                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label>Placeholder Text</Label>
                                    <Input
                                        placeholder="e.g., Enter amount..."
                                        value={formDraft.placeholder || ''}
                                        onChange={(e) => setFormDraft(prev => ({ ...prev, placeholder: e.target.value }))}
                                    />
                                </div>
                                {/* Helper text input removed for simplicity/cleaner dialog, or can be added back if critical */}
                                <div className="space-y-2">
                                    <Label>Helper Text</Label>
                                    <Input
                                        placeholder="Small hint text..."
                                        value={formDraft.helper_text || ''}
                                        onChange={(e) => setFormDraft(prev => ({ ...prev, helper_text: e.target.value }))}
                                    />
                                </div>
                            </div>

                            <div className="space-y-3">
                                <Label>Attach to Services</Label>
                                <div className="flex flex-wrap gap-2 p-4 bg-gray-50 rounded-xl border border-gray-100">
                                    {availableServiceOptions.length === 0 ? (
                                        <div className="flex items-center gap-2 text-amber-600 bg-amber-50 px-3 py-2 rounded-lg text-sm w-full">
                                            <HelpCircle className="h-4 w-4" />
                                            <span>No services available. Create a service first.</span>
                                        </div>
                                    ) : (
                                        availableServiceOptions.map(service => (
                                            <Button
                                                key={service.key}
                                                type="button"
                                                variant={formDraft.service_keys.includes(service.key) ? "default" : "outline"}
                                                size="sm"
                                                onClick={() => toggleDraftServiceKey(service.key)}
                                                className={cn(
                                                    "text-xs transition-all",
                                                    formDraft.service_keys.includes(service.key) ? "bg-indigo-600 hover:bg-indigo-700" : "bg-white hover:bg-gray-100"
                                                )}
                                            >
                                                {service.name}
                                            </Button>
                                        ))
                                    )}
                                </div>
                                <p className="text-xs text-gray-500">This question will only be asked when booking selected services.</p>
                            </div>
                        </div>
                        <DialogFooter>
                            <Button variant="outline" onClick={() => setIsCreateFieldOpen(false)}>Cancel</Button>
                            <Button onClick={handleAddField} className="bg-indigo-600 hover:bg-indigo-700">Add Field</Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>

            {bookingConfig.forms.length === 0 ? (
                <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="text-center py-16 bg-white rounded-2xl border-2 border-dashed border-gray-200 shadow-sm"
                >
                    <div className="h-16 w-16 bg-gradient-to-br from-indigo-50 to-purple-50 text-indigo-500 rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner ring-4 ring-white">
                        <ClipboardList className="h-8 w-8" />
                    </div>
                    <h3 className="text-xl font-bold text-gray-900">No form fields configured</h3>
                    <p className="text-gray-500 mt-2 max-w-sm mx-auto leading-relaxed">
                        Add questions to collect information from your customers when they book.
                    </p>
                    <Button
                        className="mt-8 bg-white text-indigo-600 border border-indigo-200 hover:bg-indigo-50"
                        variant="outline"
                        onClick={() => setIsCreateFieldOpen(true)}
                    >
                        <Plus className="h-4 w-4 mr-2" />
                        Add Form Field
                    </Button>
                </motion.div>
            ) : (
                <div className="grid grid-cols-1 gap-4">
                    <AnimatePresence>
                        {bookingConfig.forms.map((field, index) => (
                            <motion.div
                                key={field.id}
                                initial={{ opacity: 0, x: -10 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, height: 0 }}
                                transition={{ delay: index * 0.05 }}
                            >
                                <Card className="group hover:shadow-md transition-all border-gray-200">
                                    <CardHeader className="py-4 px-6">
                                        <div className="flex items-center justify-between gap-4">
                                            <div className="flex items-center gap-4">
                                                <div className="h-10 w-10 bg-gradient-to-br from-gray-100 to-gray-200 text-gray-600 rounded-lg flex items-center justify-center shadow-inner">
                                                    {getFieldIcon(field.type)}
                                                </div>
                                                <div>
                                                    <CardTitle className="text-base font-semibold flex items-center gap-2 text-gray-900">
                                                        {field.label}
                                                        {field.required && (
                                                            <Badge variant="secondary" className="text-[10px] font-medium bg-rose-50 text-rose-600 border-rose-100 px-1.5 py-0">Required</Badge>
                                                        )}
                                                    </CardTitle>
                                                    <CardDescription className="capitalize text-xs font-medium mt-0.5">
                                                        {field.type} Input
                                                    </CardDescription>
                                                </div>
                                            </div>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                                                onClick={() => handleRemoveField(field.id)}
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    </CardHeader>
                                    <CardContent className="bg-gray-50/30 py-4 px-6 border-t border-gray-100/50">
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                            <div className="space-y-4">
                                                <div className="space-y-2">
                                                    <Label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Question Text</Label>
                                                    <Input
                                                        value={field.label}
                                                        onChange={(e) => updateField(field.id, { label: e.target.value })}
                                                        className="font-medium h-9"
                                                    />
                                                </div>
                                                <div className="space-y-2">
                                                    <Label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Helper Hint</Label>
                                                    <Input
                                                        value={field.helper_text || ''}
                                                        onChange={(e) => updateField(field.id, { helper_text: e.target.value })}
                                                        placeholder="Helper text..."
                                                        className="text-sm text-gray-500 h-9"
                                                    />
                                                </div>
                                            </div>
                                            <div className="space-y-4">
                                                <div className="space-y-2">
                                                    <Label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Configuration</Label>
                                                    <div className="grid grid-cols-2 gap-3">
                                                        <div>
                                                            <Select
                                                                value={field.type}
                                                                onValueChange={(value: FormFieldType) => {
                                                                    if (value !== "select") {
                                                                        updateField(field.id, { type: value, options: [] });
                                                                    } else {
                                                                        updateField(field.id, { type: value });
                                                                    }
                                                                }}
                                                            >
                                                                <SelectTrigger className="h-9 bg-white">
                                                                    <SelectValue />
                                                                </SelectTrigger>
                                                                <SelectContent>
                                                                    {FORM_FIELD_TYPES.map(type => (
                                                                        <SelectItem key={type} value={type} className="capitalize">{type}</SelectItem>
                                                                    ))}
                                                                </SelectContent>
                                                            </Select>
                                                        </div>
                                                        <div className="flex items-center justify-between border rounded-md px-3 h-9 bg-white">
                                                            <Label className="text-xs font-medium text-gray-600">Required</Label>
                                                            <Switch
                                                                checked={field.required}
                                                                onCheckedChange={(checked) => updateField(field.id, { required: checked })}
                                                                className="scale-75 origin-right"
                                                            />
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="space-y-2">
                                                    <Label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Applied to Services</Label>
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {availableServiceOptions.length === 0 && <span className="text-xs text-gray-400 italic">No services available</span>}
                                                        {availableServiceOptions.map(service => (
                                                            <button
                                                                key={service.key}
                                                                type="button"
                                                                onClick={() => toggleFieldServiceKey(field.id, service.key)}
                                                                className={cn(
                                                                    "text-[10px] px-2 py-0.5 rounded-full border transition-all",
                                                                    field.service_keys.includes(service.key)
                                                                        ? "bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100"
                                                                        : "bg-transparent text-gray-400 border-transparent hover:bg-gray-100 hover:text-gray-600"
                                                                )}
                                                            >
                                                                {service.name}
                                                            </button>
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
