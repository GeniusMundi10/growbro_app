"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Check, Sparkles } from "lucide-react";
import { WORKFLOW_TEMPLATES, WorkflowTemplate, applyTemplate } from "@/lib/agent-workflow-templates";

interface TemplateSelectorProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSelectTemplate: (config: any) => void;
}

export function TemplateSelector({ open, onOpenChange, onSelectTemplate }: TemplateSelectorProps) {
    const [selectedTemplate, setSelectedTemplate] = useState<WorkflowTemplate | null>(null);
    const [previewMode, setPreviewMode] = useState(false);

    const handleSelectTemplate = (template: WorkflowTemplate) => {
        setSelectedTemplate(template);
        setPreviewMode(true);
    };

    const handleApplyTemplate = () => {
        if (!selectedTemplate) return;

        const config = applyTemplate(selectedTemplate);
        onSelectTemplate(config);
        onOpenChange(false);
        setPreviewMode(false);
        setSelectedTemplate(null);
    };

    const handleBack = () => {
        setPreviewMode(false);
        setSelectedTemplate(null);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-5xl max-h-[90vh]">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Sparkles className="h-5 w-5 text-blue-600" />
                        {previewMode ? "Template Preview" : "Choose a Template"}
                    </DialogTitle>
                    <DialogDescription>
                        {previewMode
                            ? "Review the template configuration before applying"
                            : "Start with a pre-configured template for your industry"}
                    </DialogDescription>
                </DialogHeader>

                <ScrollArea className="max-h-[calc(90vh-180px)]">
                    {!previewMode ? (
                        // Template Grid View
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 p-4">
                            {WORKFLOW_TEMPLATES.map((template) => (
                                <Card
                                    key={template.id}
                                    className="cursor-pointer hover:border-blue-500 hover:shadow-lg transition-all"
                                    onClick={() => handleSelectTemplate(template)}
                                >
                                    <CardHeader>
                                        <div className="flex items-center justify-between">
                                            <span className="text-3xl">{template.icon}</span>
                                            <Badge variant="outline" className="text-xs">
                                                {template.services.length} services
                                            </Badge>
                                        </div>
                                        <CardTitle className="text-lg">{template.name}</CardTitle>
                                        <CardDescription className="text-sm">{template.description}</CardDescription>
                                    </CardHeader>
                                    <CardContent>
                                        <div className="space-y-2 text-sm text-gray-600">
                                            <div className="flex items-center gap-2">
                                                <span className="font-medium">Includes:</span>
                                            </div>
                                            <ul className="list-disc list-inside space-y-1 text-xs">
                                                <li>{template.forms.length} form fields</li>
                                                <li>Pre-configured labels</li>
                                                <li>Sample confirmation messages</li>
                                            </ul>
                                        </div>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    ) : (
                        // Preview Mode
                        selectedTemplate && (
                            <div className="p-6 space-y-6">
                                {/* Template Header */}
                                <div className="flex items-start gap-4 pb-4 border-b">
                                    <span className="text-5xl">{selectedTemplate.icon}</span>
                                    <div className="flex-1">
                                        <h3 className="text-2xl font-bold">{selectedTemplate.name}</h3>
                                        <p className="text-gray-600 mt-1">{selectedTemplate.description}</p>
                                        <div className="flex gap-2 mt-3">
                                            <Badge>{selectedTemplate.services.length} Services</Badge>
                                            <Badge variant="secondary">{selectedTemplate.forms.length} Form Fields</Badge>
                                        </div>
                                    </div>
                                </div>

                                {/* Services Preview */}
                                <div>
                                    <h4 className="font-semibold text-lg mb-3 flex items-center gap-2">
                                        <Check className="h-4 w-4 text-green-600" />
                                        Included Services
                                    </h4>
                                    <div className="grid gap-3">
                                        {selectedTemplate.services.map((service) => (
                                            <Card key={service.key} className="border-l-4 border-l-blue-500">
                                                <CardHeader className="pb-3">
                                                    <div className="flex items-start justify-between">
                                                        <div>
                                                            <CardTitle className="text-base">{service.name}</CardTitle>
                                                            <CardDescription className="text-sm">{service.description}</CardDescription>
                                                        </div>
                                                        <Badge variant={service.booking_type === "appointment" ? "default" : "secondary"}>
                                                            {service.booking_type}
                                                        </Badge>
                                                    </div>
                                                </CardHeader>
                                                <CardContent className="pt-0">
                                                    <div className="flex flex-wrap gap-2 text-xs text-gray-600">
                                                        {service.duration_minutes && (
                                                            <span className="bg-gray-100 px-2 py-1 rounded">
                                                                {service.duration_minutes} min
                                                            </span>
                                                        )}
                                                        {service.channels.map((channel) => (
                                                            <span key={channel} className="bg-blue-100 text-blue-700 px-2 py-1 rounded">
                                                                {channel}
                                                            </span>
                                                        ))}
                                                    </div>
                                                </CardContent>
                                            </Card>
                                        ))}
                                    </div>
                                </div>

                                {/* Forms Preview */}
                                <div>
                                    <h4 className="font-semibold text-lg mb-3 flex items-center gap-2">
                                        <Check className="h-4 w-4 text-green-600" />
                                        Intake Form Fields
                                    </h4>
                                    <div className="grid gap-2">
                                        {selectedTemplate.forms.map((field) => (
                                            <div
                                                key={field.id}
                                                className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                                            >
                                                <div className="flex-1">
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-medium text-sm">{field.label}</span>
                                                        {field.required && (
                                                            <Badge variant="destructive" className="text-xs">
                                                                Required
                                                            </Badge>
                                                        )}
                                                    </div>
                                                    {field.helper_text && (
                                                        <p className="text-xs text-gray-500 mt-1">{field.helper_text}</p>
                                                    )}
                                                </div>
                                                <Badge variant="outline" className="text-xs capitalize">
                                                    {field.type}
                                                </Badge>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Labels Preview */}
                                <div>
                                    <h4 className="font-semibold text-lg mb-3 flex items-center gap-2">
                                        <Check className="h-4 w-4 text-green-600" />
                                        Dashboard Labels
                                    </h4>
                                    <div className="bg-blue-50 p-4 rounded-lg space-y-2">
                                        <div className="grid grid-cols-2 gap-4 text-sm">
                                            <div>
                                                <span className="text-gray-600">Dashboard Title:</span>
                                                <p className="font-medium">{selectedTemplate.labels.dashboard_title}</p>
                                            </div>
                                            <div>
                                                <span className="text-gray-600">Scheduled Tab:</span>
                                                <p className="font-medium">{selectedTemplate.labels.scheduled_tab}</p>
                                            </div>
                                            <div>
                                                <span className="text-gray-600">Request Tab:</span>
                                                <p className="font-medium">{selectedTemplate.labels.request_tab}</p>
                                            </div>
                                            <div>
                                                <span className="text-gray-600">Default Slot Duration:</span>
                                                <p className="font-medium">{selectedTemplate.slot_settings.duration_minutes} minutes</p>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )
                    )}
                </ScrollArea>

                {/* Footer Actions */}
                <div className="flex items-center justify-between pt-4 border-t">
                    <div>
                        {previewMode && (
                            <p className="text-sm text-gray-600">
                                You can customize everything after applying the template
                            </p>
                        )}
                    </div>
                    <div className="flex gap-2">
                        {previewMode ? (
                            <>
                                <Button variant="outline" onClick={handleBack}>
                                    Back to Templates
                                </Button>
                                <Button onClick={handleApplyTemplate} className="bg-blue-600 hover:bg-blue-700">
                                    Apply Template
                                </Button>
                            </>
                        ) : (
                            <Button variant="outline" onClick={() => onOpenChange(false)}>
                                Cancel
                            </Button>
                        )}
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
