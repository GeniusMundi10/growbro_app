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
import { ClipboardList, Trash2, Plus, Type, FileText, List, Hash, Mail, Phone, HelpCircle, CheckCircle2, AlignLeft, GripVertical } from "lucide-react";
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
        case 'textarea': return <AlignLeft className="h-5 w-5" />;
        case 'select': return <List className="h-5 w-5" />;
        case 'number': return <Hash className="h-5 w-5" />;
        case 'email': return <Mail className="h-5 w-5" />;
        case 'phone': return <Phone className="h-5 w-5" />;
        default: return <Type className="h-5 w-5" />;
    }
};

const getFieldTypeLabel = (type: FormFieldType) => {
    switch (type) {
        case 'text': return "Short Text";
        case 'textarea': return "Long Answer";
        case 'select': return "Multiple Choice";
        case 'number': return "Number";
        case 'email': return "Email Address";
        case 'phone': return "Phone Number";
        default: return type;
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

    // Helper to get visual cues for types
    const getTypeDescription = (type: FormFieldType) => {
        switch (type) {
            case 'text': return "One line answer like Name or City.";
            case 'textarea': return "Paragraph for descriptions or notes.";
            case 'select': return "User picks from a list of options.";
            case 'number': return "Only allows numeric input (e.g. Age).";
            case 'email': return "Validates email format automatically.";
            case 'phone': return "Validates phone format automatically.";
        }
    };

    return (
        <div className="space-y-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-gray-100">
                <div>
                    <h3 className="text-2xl font-bold text-gray-900">Intake Form</h3>
                    <p className="text-sm text-gray-500 mt-1">
                        Ask the right questions to qualify leads and gather booking details.
                    </p>
                </div>
                <Dialog open={isCreateFieldOpen} onOpenChange={setIsCreateFieldOpen}>
                    <DialogTrigger asChild>
                        <Button size="lg" className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-md text-white border-0 font-medium">
                            <Plus className="h-5 w-5 mr-2" />
                            Add Customer Question
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-[800px] h-[90vh] sm:h-auto overflow-y-auto">
                        <DialogHeader>
                            <DialogTitle className="text-2xl font-bold">Add Question</DialogTitle>
                            <DialogDescription className="text-base">
                                What information do you need from your customer?
                            </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-8 py-6">

                            <div className="space-y-4">
                                <Label className="text-base font-semibold text-gray-900">1. Question Type</Label>
                                <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
                                    {FORM_FIELD_TYPES.map((type) => {
                                        const isSelected = formDraft.type === type;
                                        return (
                                            <div
                                                key={type}
                                                onClick={() => {
                                                    setFormDraft(prev => ({ ...prev, type: type }));
                                                    if (type !== 'select') setFormOptionsInput("");
                                                }}
                                                className={cn(
                                                    "cursor-pointer flex flex-col items-start p-4 rounded-xl border-2 transition-all hover:bg-gray-50",
                                                    isSelected ? "border-blue-600 bg-blue-50/50" : "border-gray-200 bg-white"
                                                )}
                                            >
                                                <div className="flex w-full items-center justify-between mb-2">
                                                    <div className={cn("p-2 rounded-lg", isSelected ? "bg-blue-100 text-blue-700" : "bg-gray-100 text-gray-500")}>
                                                        {getFieldIcon(type)}
                                                    </div>
                                                    {isSelected && <CheckCircle2 className="h-5 w-5 text-blue-600" />}
                                                </div>
                                                <span className="font-bold text-sm text-gray-900 mb-1">{getFieldTypeLabel(type)}</span>
                                                <span className="text-xs text-gray-500 leading-tight">{getTypeDescription(type)}</span>
                                            </div>
                                        )
                                    })}
                                </div>
                            </div>

                            <div className="space-y-6">
                                <div className="space-y-4">
                                    <Label className="text-base font-semibold text-gray-900">2. Question Details</Label>
                                    <div className="bg-gray-50/50 p-6 rounded-xl border border-gray-100 space-y-5">
                                        <div className="space-y-2">
                                            <Label className="text-sm font-medium text-gray-700">Question Text</Label>
                                            <Input
                                                placeholder="e.g., What is your budget?"
                                                value={formDraft.label}
                                                onChange={(e) => setFormDraft(prev => ({ ...prev, label: e.target.value }))}
                                                className="bg-white text-base h-11"
                                            />
                                        </div>

                                        {formDraft.type === "select" && (
                                            <div className="space-y-2">
                                                <Label className="text-sm font-medium text-gray-700">Options (One per line)</Label>
                                                <Textarea
                                                    rows={4}
                                                    placeholder={"Budget under $1k\n$1k - $5k\n$5k+"}
                                                    value={formOptionsInput}
                                                    onChange={(e) => setFormOptionsInput(e.target.value)}
                                                    className="bg-white resize-none"
                                                />
                                            </div>
                                        )}

                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div className="space-y-2">
                                                <Label className="text-sm font-medium text-gray-700">Placeholder Hint</Label>
                                                <Input
                                                    placeholder="e.g., Enter amount..."
                                                    value={formDraft.placeholder || ''}
                                                    onChange={(e) => setFormDraft(prev => ({ ...prev, placeholder: e.target.value }))}
                                                    className="bg-white"
                                                />
                                            </div>
                                            <div className="flex items-center justify-between p-4 bg-white border border-gray-200 rounded-lg">
                                                <div>
                                                    <Label className="text-sm font-bold text-gray-900">Required?</Label>
                                                    <p className="text-xs text-gray-500">Must answer to book.</p>
                                                </div>
                                                <Switch
                                                    checked={formDraft.required}
                                                    onCheckedChange={(checked) => setFormDraft(prev => ({ ...prev, required: checked }))}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-4">
                                    <Label className="text-base font-semibold text-gray-900">3. Ask for which services?</Label>
                                    <div className="flex flex-wrap gap-2">
                                        {availableServiceOptions.length === 0 ? (
                                            <div className="p-4 w-full bg-amber-50 rounded-lg text-amber-800 text-sm flex items-center gap-2">
                                                <HelpCircle className="h-4 w-4" />
                                                Create a service first to attach questions.
                                            </div>
                                        ) : (
                                            availableServiceOptions.map(service => (
                                                <button
                                                    key={service.key}
                                                    type="button"
                                                    onClick={() => toggleDraftServiceKey(service.key)}
                                                    className={cn(
                                                        "px-4 py-2 rounded-full border text-sm font-medium transition-all",
                                                        formDraft.service_keys.includes(service.key)
                                                            ? "bg-indigo-600 text-white border-indigo-600 hover:bg-indigo-700"
                                                            : "bg-white text-gray-600 border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                                                    )}
                                                >
                                                    {service.name}
                                                </button>
                                            ))
                                        )}
                                    </div>
                                </div>
                            </div>

                        </div>
                        <DialogFooter className="py-4 border-t border-gray-100">
                            <Button variant="outline" size="lg" onClick={() => setIsCreateFieldOpen(false)}>Cancel</Button>
                            <Button onClick={handleAddField} size="lg" className="bg-indigo-600 hover:bg-indigo-700 text-white px-8">Add Question</Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>

            {bookingConfig.forms.length === 0 ? (
                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-center py-20 bg-white rounded-3xl border border-gray-100 shadow-sm"
                >
                    <div className="h-20 w-20 bg-blue-50 text-blue-500 rounded-full flex items-center justify-center mx-auto mb-6">
                        <ClipboardList className="h-10 w-10" />
                    </div>
                    <h3 className="text-xl font-bold text-gray-900">No Questions Configured</h3>
                    <p className="text-gray-500 mt-2 max-w-sm mx-auto leading-relaxed mb-8">
                        Your agent will only ask for the date/time. Add custom questions to collect more info.
                    </p>
                    <Button
                        size="lg"
                        className="bg-white text-blue-600 border border-blue-200 hover:bg-blue-50"
                        variant="outline"
                        onClick={() => setIsCreateFieldOpen(true)}
                    >
                        <Plus className="h-5 w-5 mr-2" />
                        Add First Question
                    </Button>
                </motion.div>
            ) : (
                <div className="space-y-4">
                    <AnimatePresence>
                        {bookingConfig.forms.map((field, index) => (
                            <motion.div
                                key={field.id}
                                initial={{ opacity: 0, x: -10 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, height: 0 }}
                                transition={{ delay: index * 0.05 }}
                            >
                                <div className="group bg-white rounded-xl border border-gray-200 p-4 hover:shadow-md transition-all flex items-center gap-4">
                                    <div className="cursor-grab text-gray-300 hover:text-gray-500">
                                        <GripVertical className="h-5 w-5" />
                                    </div>

                                    <div className="h-12 w-12 bg-gray-50 text-gray-600 rounded-lg flex items-center justify-center shrink-0 border border-gray-100">
                                        {getFieldIcon(field.type)}
                                    </div>

                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 mb-1">
                                            <h4 className="text-base font-bold text-gray-900 truncate">{field.label}</h4>
                                            {field.required && (
                                                <Badge variant="secondary" className="bg-rose-50 text-rose-600 border-rose-100 text-[10px] px-1.5 py-0 font-bold">REQUIRED</Badge>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-2 text-xs text-gray-500">
                                            <span className="bg-gray-100 px-1.5 py-0.5 rounded text-gray-600 font-medium">{getFieldTypeLabel(field.type)}</span>
                                            <span>•</span>
                                            <span className="truncate">
                                                {field.service_keys.length
                                                    ? `Applied to ${field.service_keys.length} service${field.service_keys.length > 1 ? 's' : ''}`
                                                    : 'No services associated'}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2">
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="text-gray-400 hover:text-red-600 hover:bg-red-50"
                                            onClick={() => handleRemoveField(field.id)}
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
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
