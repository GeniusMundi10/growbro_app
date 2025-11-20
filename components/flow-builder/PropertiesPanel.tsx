import React from 'react';
import { useFlowStore } from './useFlowStore';
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Trash2, Plus } from 'lucide-react';

export const PropertiesPanel: React.FC = () => {
    const { screens, currentScreenId, selectedComponentId, updateComponent } = useFlowStore();

    const currentScreen = screens.find(s => s.id === currentScreenId);
    const selectedComponent = currentScreen?.components.find(c => c.id === selectedComponentId);

    if (!selectedComponent) {
        return (
            <div className="w-80 border-l bg-white p-4 h-full overflow-y-auto flex flex-col items-center justify-center text-center text-muted-foreground">
                <p>Select a component to edit its properties.</p>
            </div>
        );
    }

    const handleChange = (key: string, value: any) => {
        if (currentScreenId && selectedComponentId) {
            updateComponent(currentScreenId, selectedComponentId, { [key]: value });
        }
    };

    return (
        <div className="w-80 border-l bg-white p-4 h-full overflow-y-auto">
            <h3 className="font-semibold mb-4 text-sm uppercase tracking-wider text-muted-foreground">
                Properties: {selectedComponent.type}
            </h3>

            <div className="space-y-4">
                {/* Common Props */}
                {(selectedComponent.type === 'TextHeading' || selectedComponent.type === 'TextBody' || selectedComponent.type === 'TextCaption') && (
                    <div className="space-y-2">
                        <Label>Text Content</Label>
                        <Textarea
                            value={selectedComponent.props.text || ''}
                            onChange={(e) => handleChange('text', e.target.value)}
                            rows={3}
                        />
                    </div>
                )}

                {(selectedComponent.type === 'TextInput' || selectedComponent.type === 'TextArea' || selectedComponent.type === 'Dropdown' || selectedComponent.type === 'CheckboxGroup' || selectedComponent.type === 'RadioButtonsGroup') && (
                    <>
                        <div className="space-y-2">
                            <Label>Field Label</Label>
                            <Input
                                value={selectedComponent.props.label || ''}
                                onChange={(e) => handleChange('label', e.target.value)}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Field Name (ID)</Label>
                            <Input
                                value={selectedComponent.props.name || ''}
                                onChange={(e) => handleChange('name', e.target.value)}
                                className="font-mono text-xs"
                            />
                        </div>
                        <div className="flex items-center justify-between">
                            <Label>Required</Label>
                            <Switch
                                checked={selectedComponent.props.required || false}
                                onCheckedChange={(checked) => handleChange('required', checked)}
                            />
                        </div>
                    </>
                )}

                {selectedComponent.type === 'TextInput' && (
                    <div className="space-y-2">
                        <Label>Input Type</Label>
                        <select
                            className="w-full border rounded-md p-2 text-sm"
                            value={selectedComponent.props['input-type'] || 'text'}
                            onChange={(e) => handleChange('input-type', e.target.value)}
                        >
                            <option value="text">Text</option>
                            <option value="email">Email</option>
                            <option value="number">Number</option>
                            <option value="phone">Phone</option>
                            <option value="url">URL</option>
                        </select>
                    </div>
                )}

                {(selectedComponent.type === 'Dropdown' || selectedComponent.type === 'RadioButtonsGroup' || selectedComponent.type === 'CheckboxGroup') && (
                    <div className="space-y-2">
                        <Label>Options</Label>
                        <div className="space-y-2">
                            {selectedComponent.props.options?.map((opt: any, idx: number) => (
                                <div key={idx} className="flex gap-2">
                                    <Input
                                        value={opt.id}
                                        onChange={(e) => {
                                            const newOptions = [...(selectedComponent.props.options || [])];
                                            newOptions[idx] = { ...opt, id: e.target.value };
                                            handleChange('options', newOptions);
                                        }}
                                        placeholder="ID"
                                        className="w-1/3 font-mono text-xs"
                                    />
                                    <Input
                                        value={opt.title}
                                        onChange={(e) => {
                                            const newOptions = [...(selectedComponent.props.options || [])];
                                            newOptions[idx] = { ...opt, title: e.target.value };
                                            handleChange('options', newOptions);
                                        }}
                                        placeholder="Label"
                                    />
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        onClick={() => {
                                            const newOptions = selectedComponent.props.options.filter((_: any, i: number) => i !== idx);
                                            handleChange('options', newOptions);
                                        }}
                                    >
                                        <Trash2 className="h-4 w-4 text-red-500" />
                                    </Button>
                                </div>
                            ))}
                            <Button
                                variant="outline"
                                size="sm"
                                className="w-full"
                                onClick={() => {
                                    const newOptions = [...(selectedComponent.props.options || []), { id: `opt_${Date.now()}`, title: 'New Option' }];
                                    handleChange('options', newOptions);
                                }}
                            >
                                <Plus className="h-3 w-3 mr-2" /> Add Option
                            </Button>
                        </div>
                    </div>
                )}

                {selectedComponent.type === 'Footer' && (
                    <div className="space-y-2">
                        <Label>Button Label</Label>
                        <Input
                            value={selectedComponent.props.label || ''}
                            onChange={(e) => handleChange('label', e.target.value)}
                        />
                    </div>
                )}

                {selectedComponent.type === 'OptIn' && (
                    <>
                        <div className="space-y-2">
                            <Label>Label Text</Label>
                            <Input
                                value={selectedComponent.props.label || ''}
                                onChange={(e) => handleChange('label', e.target.value)}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Field Name (ID)</Label>
                            <Input
                                value={selectedComponent.props.name || ''}
                                onChange={(e) => handleChange('name', e.target.value)}
                                className="font-mono text-xs"
                            />
                        </div>
                        <div className="flex items-center justify-between">
                            <Label>Required</Label>
                            <Switch
                                checked={selectedComponent.props.required || false}
                                onCheckedChange={(checked) => handleChange('required', checked)}
                            />
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};
