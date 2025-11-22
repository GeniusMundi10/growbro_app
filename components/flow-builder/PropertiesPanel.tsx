import React, { useState, useRef } from 'react';
import { useFlowStore } from './useFlowStore';
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Trash2, Plus, UploadCloud, Loader2 } from 'lucide-react';

import { Check, X } from 'lucide-react';

const ScreenRenamer: React.FC<{ currentId: string }> = ({ currentId }) => {
    const { renameScreen } = useFlowStore();
    const [newName, setNewName] = useState(currentId);
    const [isEditing, setIsEditing] = useState(false);

    // Reset when ID changes externally (e.g. selecting another screen)
    React.useEffect(() => {
        setNewName(currentId);
    }, [currentId]);

    const handleRename = () => {
        if (newName && newName !== currentId) {
            // Basic validation: alphanumeric and underscores only
            const sanitized = newName.replace(/[^a-zA-Z0-9_]/g, '_').toUpperCase();
            renameScreen(currentId, sanitized);
            setIsEditing(false);
        } else {
            setIsEditing(false);
        }
    };

    if (!isEditing) {
        return (
            <Button variant="outline" size="sm" className="w-full" onClick={() => setIsEditing(true)}>
                Rename Screen ID
            </Button>
        );
    }

    return (
        <div className="flex gap-2">
            <Input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="NEW_SCREEN_ID"
                className="uppercase"
                autoFocus
            />
            <Button size="icon" variant="ghost" onClick={handleRename} className="h-10 w-10 text-green-600">
                <Check className="h-4 w-4" />
            </Button>
            <Button size="icon" variant="ghost" onClick={() => { setIsEditing(false); setNewName(currentId); }} className="h-10 w-10 text-red-600">
                <X className="h-4 w-4" />
            </Button>
        </div>
    );
};

export const PropertiesPanel: React.FC = () => {
    const { screens, currentScreenId, selectedComponentId, updateComponent } = useFlowStore();
    const [uploading, setUploading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const currentScreen = screens.find(s => s.id === currentScreenId);
    const selectedComponent = currentScreen?.components.find(c => c.id === selectedComponentId);

    const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        if (!file.type.startsWith('image/')) {
            alert("Please upload an image file");
            return;
        }

        setUploading(true);
        try {
            const formData = new FormData();
            formData.append('file', file);

            const res = await fetch('/api/whatsapp/flows/upload', {
                method: 'POST',
                body: formData
            });

            const data = await res.json();

            if (data.success && data.url) {
                if (currentScreenId && selectedComponentId) {
                    updateComponent(currentScreenId, selectedComponentId, { src: data.url });
                }
            } else {
                console.error("Upload failed:", data.error);
                alert("Upload failed: " + (data.error || "Unknown error"));
            }
        } catch (err) {
            console.error("Upload error:", err);
            alert("Upload failed");
        } finally {
            setUploading(false);
            if (fileInputRef.current) {
                fileInputRef.current.value = '';
            }
        }
    };

    if (!selectedComponent) {
        if (currentScreen) {
            return (
                <div className="w-80 border-l bg-white p-4 h-full overflow-y-auto">
                    <h3 className="font-semibold mb-4 text-sm uppercase tracking-wider text-muted-foreground">
                        Screen Properties
                    </h3>
                    <div className="space-y-4">
                        <div className="space-y-2">
                            <Label>Screen ID (Unique)</Label>
                            <div className="flex gap-2">
                                <Input
                                    value={currentScreen.id}
                                    onChange={(e) => {
                                        // We don't update immediately on change for ID to avoid breaking things while typing
                                        // But for simplicity in this UI, we can just rename on blur or have a "Rename" button
                                        // Let's use a local state or just rename directly if we are careful.
                                        // Actually, renaming on every keystroke is bad because it changes the ID which is the key.
                                        // Let's use a separate component or just handle it carefully.
                                        // BETTER: Just show it here, but use a specific "Rename" handler that takes the new value.
                                    }}
                                    disabled // Disable direct editing, use the rename input below
                                    className="bg-gray-100"
                                />
                            </div>
                            <p className="text-[10px] text-muted-foreground">ID used for navigation and logic.</p>
                        </div>

                        <ScreenRenamer currentId={currentScreen.id} />

                        <div className="space-y-2">
                            <Label>Screen Title (Internal)</Label>
                            <Input
                                value={currentScreen.title}
                                onChange={(e) => {
                                    const { updateScreen } = useFlowStore.getState();
                                    updateScreen(currentScreen.id, { title: e.target.value });
                                }}
                            />
                        </div>

                        <div className="space-y-2">
                            <Label>Terminal Screen?</Label>
                            <div className="flex items-center gap-2">
                                <Switch
                                    checked={currentScreen.terminal}
                                    onCheckedChange={(checked) => {
                                        const { updateScreen } = useFlowStore.getState();
                                        updateScreen(currentScreen.id, { terminal: checked });
                                    }}
                                />
                                <span className="text-sm text-muted-foreground">Is this a final screen?</span>
                            </div>
                        </div>

                        {currentScreen.terminal && (
                            <div className="space-y-2">
                                <Label>Success?</Label>
                                <div className="flex items-center gap-2">
                                    <Switch
                                        checked={currentScreen.success}
                                        onCheckedChange={(checked) => {
                                            const { updateScreen } = useFlowStore.getState();
                                            updateScreen(currentScreen.id, { success: checked });
                                        }}
                                    />
                                    <span className="text-sm text-muted-foreground">Mark flow as successful?</span>
                                </div>
                            </div>
                        )}

                        <div className="pt-4 border-t">
                            <Button
                                variant="destructive"
                                size="sm"
                                className="w-full"
                                onClick={() => {
                                    const { deleteScreen } = useFlowStore.getState();
                                    if (confirm('Are you sure you want to delete this screen?')) {
                                        deleteScreen(currentScreen.id);
                                    }
                                }}
                            >
                                <Trash2 className="w-4 h-4 mr-2" />
                                Delete Screen
                            </Button>
                        </div>
                    </div>
                </div>
            );
        }
        return (
            <div className="w-80 border-l bg-white p-4 h-full overflow-y-auto flex flex-col items-center justify-center text-center text-muted-foreground">
                <p>Select a screen or component to edit properties.</p>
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
                        <div className="flex items-center justify-between">
                            <Label>Enabled</Label>
                            <Switch
                                checked={selectedComponent.props.enabled !== false}
                                onCheckedChange={(checked) => handleChange('enabled', checked)}
                            />
                        </div>
                        <div className="flex items-center justify-between">
                            <Label>Visible</Label>
                            <Switch
                                checked={selectedComponent.props.visible !== false}
                                onCheckedChange={(checked) => handleChange('visible', checked)}
                            />
                        </div>
                    </>
                )}

                {selectedComponent.type === 'TextInput' && (
                    <>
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
                        <div className="space-y-2">
                            <Label>Helper Text</Label>
                            <Input
                                value={selectedComponent.props['helper-text'] || ''}
                                onChange={(e) => handleChange('helper-text', e.target.value)}
                                placeholder="Helpful hint"
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <div className="space-y-2">
                                <Label>Min Chars</Label>
                                <Input
                                    type="number"
                                    value={selectedComponent.props['min-chars'] || ''}
                                    onChange={(e) => handleChange('min-chars', parseInt(e.target.value))}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label>Max Chars</Label>
                                <Input
                                    type="number"
                                    value={selectedComponent.props['max-chars'] || ''}
                                    onChange={(e) => handleChange('max-chars', parseInt(e.target.value))}
                                />
                            </div>
                        </div>
                        <div className="space-y-2">
                            <Label>Regex Pattern</Label>
                            <Input
                                value={selectedComponent.props.pattern || ''}
                                onChange={(e) => handleChange('pattern', e.target.value)}
                                className="font-mono text-xs"
                            />
                        </div>
                    </>
                )}

                {(selectedComponent.type === 'TextInput' || selectedComponent.type === 'TextArea') && (
                    <div className="space-y-2">
                        <Label>Initial Value</Label>
                        <Input
                            value={selectedComponent.props['init-value'] || ''}
                            onChange={(e) => handleChange('init-value', e.target.value)}
                        />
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
                    <>
                        <div className="space-y-2">
                            <Label>Button Label</Label>
                            <Input
                                value={selectedComponent.props.label || ''}
                                onChange={(e) => handleChange('label', e.target.value)}
                            />
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                            <div className="space-y-2">
                                <Label className="text-xs">Left Caption</Label>
                                <Input
                                    className="text-xs"
                                    value={selectedComponent.props['left-caption'] || ''}
                                    onChange={(e) => handleChange('left-caption', e.target.value)}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label className="text-xs">Center</Label>
                                <Input
                                    className="text-xs"
                                    value={selectedComponent.props['center-caption'] || ''}
                                    onChange={(e) => handleChange('center-caption', e.target.value)}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label className="text-xs">Right Caption</Label>
                                <Input
                                    className="text-xs"
                                    value={selectedComponent.props['right-caption'] || ''}
                                    onChange={(e) => handleChange('right-caption', e.target.value)}
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label>Action Type</Label>
                            <select
                                className="w-full border rounded-md p-2 text-sm"
                                value={selectedComponent.props['on-click-action']?.name || 'complete'}
                                onChange={(e) => {
                                    const currentAction = selectedComponent.props['on-click-action'] || {};
                                    const newAction = { ...currentAction, name: e.target.value };

                                    // Set default values based on action type
                                    if (e.target.value === 'navigate') {
                                        newAction.next = { type: 'screen', name: screens[0]?.id || 'WELCOME' };
                                        newAction.payload = {};
                                    } else if (e.target.value === 'complete' || e.target.value === 'data_exchange') {
                                        newAction.payload = {};
                                        delete newAction.next;
                                    }

                                    handleChange('on-click-action', newAction);
                                }}
                            >
                                <option value="complete">Complete (End Flow)</option>
                                <option value="navigate">Navigate to Screen</option>
                                <option value="data_exchange">Data Exchange</option>
                            </select>
                        </div>

                        {selectedComponent.props['on-click-action']?.name === 'navigate' && (
                            <div className="space-y-2">
                                <Label>Target Screen</Label>
                                <select
                                    className="w-full border rounded-md p-2 text-sm"
                                    value={selectedComponent.props['on-click-action']?.next?.name || ''}
                                    onChange={(e) => {
                                        const currentAction = selectedComponent.props['on-click-action'] || {};
                                        const newAction = {
                                            ...currentAction,
                                            next: { type: 'screen', name: e.target.value }
                                        };
                                        handleChange('on-click-action', newAction);
                                    }}
                                >
                                    <option value="">Select screen...</option>
                                    {screens.map(screen => (
                                        <option key={screen.id} value={screen.id}>
                                            {screen.title} ({screen.id})
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}

                        <div className="flex items-center justify-between">
                            <Label>Enabled</Label>
                            <Switch
                                checked={selectedComponent.props.enabled !== false}
                                onCheckedChange={(checked) => handleChange('enabled', checked)}
                            />
                        </div>
                    </>
                )}

                {selectedComponent.type === 'RadioButtonsGroup' && (
                    <div className="space-y-2 border-t pt-4 mt-4">
                        <Label className="font-semibold">Selection Action</Label>
                        <div className="space-y-2">
                            <Label>Action Type</Label>
                            <select
                                className="w-full border rounded-md p-2 text-sm"
                                value={selectedComponent.props['on-select-action']?.name || ''}
                                onChange={(e) => {
                                    if (!e.target.value) {
                                        handleChange('on-select-action', undefined);
                                        return;
                                    }
                                    const newAction = { name: e.target.value, payload: {} };
                                    handleChange('on-select-action', newAction);
                                }}
                            >
                                <option value="">None</option>
                                <option value="data_exchange">Data Exchange</option>
                            </select>
                        </div>
                    </div>
                )}

                {selectedComponent.type === 'NavigationList' && (
                    <>
                        <div className="space-y-2">
                            <Label>List Title (Optional)</Label>
                            <Input
                                value={selectedComponent.props.label || ''}
                                onChange={(e) => handleChange('label', e.target.value)}
                                placeholder="e.g. Our Products"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Description (Optional)</Label>
                            <Input
                                value={selectedComponent.props.description || ''}
                                onChange={(e) => handleChange('description', e.target.value)}
                                placeholder="Select a product to view details"
                            />
                        </div>

                        <div className="space-y-4 mt-4">
                            <div className="flex items-center justify-between">
                                <Label className="font-semibold">List Items</Label>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => {
                                        const newItems = [...(selectedComponent.props['list-items'] || [])];
                                        newItems.push({
                                            id: `item_${Date.now()}`,
                                            'main-content': { title: 'New Item', description: '' },
                                            'on-click-action': { name: 'navigate', next: { type: 'screen', name: screens[0]?.id || 'WELCOME' }, payload: {} }
                                        });
                                        handleChange('list-items', newItems);
                                    }}
                                >
                                    <Plus className="h-3 w-3 mr-2" /> Add Item
                                </Button>
                            </div>

                            <div className="space-y-4">
                                {selectedComponent.props['list-items']?.map((item: any, idx: number) => (
                                    <div key={idx} className="border rounded-md p-3 space-y-3 bg-slate-50">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-medium text-muted-foreground">Item {idx + 1}</span>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-6 w-6 text-red-500"
                                                onClick={() => {
                                                    const newItems = selectedComponent.props['list-items'].filter((_: any, i: number) => i !== idx);
                                                    handleChange('list-items', newItems);
                                                }}
                                            >
                                                <Trash2 className="h-3 w-3" />
                                            </Button>
                                        </div>

                                        <div className="space-y-2">
                                            <Input
                                                value={item['main-content']?.title || ''}
                                                onChange={(e) => {
                                                    const newItems = [...selectedComponent.props['list-items']];
                                                    newItems[idx] = {
                                                        ...item,
                                                        'main-content': { ...item['main-content'], title: e.target.value }
                                                    };
                                                    handleChange('list-items', newItems);
                                                }}
                                                placeholder="Item Title"
                                                className="bg-white"
                                            />
                                            <Input
                                                value={item['main-content']?.description || ''}
                                                onChange={(e) => {
                                                    const newItems = [...selectedComponent.props['list-items']];
                                                    newItems[idx] = {
                                                        ...item,
                                                        'main-content': { ...item['main-content'], description: e.target.value }
                                                    };
                                                    handleChange('list-items', newItems);
                                                }}
                                                placeholder="Description (optional)"
                                                className="bg-white text-xs"
                                            />
                                        </div>

                                        <div className="space-y-2">
                                            <Label className="text-xs">Action</Label>
                                            <select
                                                className="w-full border rounded-md p-2 text-xs bg-white"
                                                value={item['on-click-action']?.name || 'navigate'}
                                                onChange={(e) => {
                                                    const newItems = [...selectedComponent.props['list-items']];
                                                    const newAction = { ...item['on-click-action'], name: e.target.value };
                                                    if (e.target.value === 'navigate') {
                                                        newAction.next = { type: 'screen', name: screens[0]?.id || 'WELCOME' };
                                                    } else {
                                                        delete newAction.next;
                                                    }
                                                    newItems[idx] = { ...item, 'on-click-action': newAction };
                                                    handleChange('list-items', newItems);
                                                }}
                                            >
                                                <option value="navigate">Navigate</option>
                                                <option value="data_exchange">Data Exchange</option>
                                            </select>
                                        </div>

                                        {item['on-click-action']?.name === 'navigate' && (
                                            <div className="space-y-2">
                                                <Label className="text-xs">Target Screen</Label>
                                                <select
                                                    className="w-full border rounded-md p-2 text-xs bg-white"
                                                    value={item['on-click-action']?.next?.name || ''}
                                                    onChange={(e) => {
                                                        const newItems = [...selectedComponent.props['list-items']];
                                                        const newAction = {
                                                            ...item['on-click-action'],
                                                            next: { type: 'screen', name: e.target.value }
                                                        };
                                                        newItems[idx] = { ...item, 'on-click-action': newAction };
                                                        handleChange('list-items', newItems);
                                                    }}
                                                >
                                                    <option value="">Select screen...</option>
                                                    {screens.map(screen => (
                                                        <option key={screen.id} value={screen.id}>
                                                            {screen.title} ({screen.id})
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    </>
                )}

                {selectedComponent.type === 'EmbeddedLink' && (
                    <>
                        <div className="space-y-2">
                            <Label>Link Text</Label>
                            <Input
                                value={selectedComponent.props.text || ''}
                                onChange={(e) => handleChange('text', e.target.value)}
                                placeholder="Click here"
                            />
                        </div>

                        <div className="space-y-2">
                            <Label>Action Type</Label>
                            <select
                                className="w-full border rounded-md p-2 text-sm"
                                value={selectedComponent.props['on-click-action']?.name || 'navigate'}
                                onChange={(e) => {
                                    const currentAction = selectedComponent.props['on-click-action'] || {};
                                    const newAction = { ...currentAction, name: e.target.value };

                                    // Set default values based on action type
                                    if (e.target.value === 'navigate') {
                                        newAction.next = { type: 'screen', name: screens[0]?.id || 'WELCOME' };
                                        newAction.payload = {};
                                    } else if (e.target.value === 'data_exchange') {
                                        newAction.payload = {};
                                        delete newAction.next;
                                        delete newAction.url;
                                    } else if (e.target.value === 'open_url') {
                                        newAction.url = 'https://';
                                        delete newAction.next;
                                        delete newAction.payload;
                                    }

                                    handleChange('on-click-action', newAction);
                                }}
                            >
                                <option value="navigate">Navigate to Screen</option>
                                <option value="data_exchange">Data Exchange</option>
                                <option value="open_url">Open URL</option>
                            </select>
                        </div>

                        {selectedComponent.props['on-click-action']?.name === 'navigate' && (
                            <div className="space-y-2">
                                <Label>Target Screen</Label>
                                <select
                                    className="w-full border rounded-md p-2 text-sm"
                                    value={selectedComponent.props['on-click-action']?.next?.name || ''}
                                    onChange={(e) => {
                                        const currentAction = selectedComponent.props['on-click-action'] || {};
                                        const newAction = {
                                            ...currentAction,
                                            next: { type: 'screen', name: e.target.value }
                                        };
                                        handleChange('on-click-action', newAction);
                                    }}
                                >
                                    <option value="">Select screen...</option>
                                    {screens.map(screen => (
                                        <option key={screen.id} value={screen.id}>
                                            {screen.title} ({screen.id})
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}

                        {selectedComponent.props['on-click-action']?.name === 'open_url' && (
                            <div className="space-y-2">
                                <Label>URL</Label>
                                <Input
                                    value={selectedComponent.props['on-click-action']?.url || ''}
                                    onChange={(e) => {
                                        const currentAction = selectedComponent.props['on-click-action'] || {};
                                        const newAction = { ...currentAction, url: e.target.value };
                                        handleChange('on-click-action', newAction);
                                    }}
                                    placeholder="https://example.com"
                                />
                            </div>
                        )}
                    </>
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

                {selectedComponent.type === 'Image' && (
                    <>
                        <div className="space-y-2">
                            <Label>Image URL</Label>
                            <div className="flex gap-2">
                                <Input
                                    value={selectedComponent.props.src || ''}
                                    onChange={(e) => handleChange('src', e.target.value)}
                                    placeholder="https://example.com/image.jpg"
                                />
                                <input
                                    type="file"
                                    ref={fileInputRef}
                                    className="hidden"
                                    accept="image/*"
                                    onChange={handleImageUpload}
                                />
                                <Button
                                    variant="outline"
                                    size="icon"
                                    title="Upload Image"
                                    onClick={() => fileInputRef.current?.click()}
                                    disabled={uploading}
                                >
                                    {uploading ? (
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                    ) : (
                                        <UploadCloud className="h-4 w-4" />
                                    )}
                                </Button>
                            </div>
                            <p className="text-[10px] text-muted-foreground">Must be a direct HTTPS link (JPG/PNG)</p>
                        </div>
                        <div className="space-y-2">
                            <Label>Height (px)</Label>
                            <Input
                                type="number"
                                value={selectedComponent.props.height || ''}
                                onChange={(e) => handleChange('height', parseInt(e.target.value))}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Scale Type</Label>
                            <select
                                className="w-full border rounded-md p-2 text-sm"
                                value={selectedComponent.props['scale-type'] || 'cover'}
                                onChange={(e) => handleChange('scale-type', e.target.value)}
                            >
                                <option value="cover">Cover (Fill)</option>
                                <option value="contain">Contain (Fit)</option>
                            </select>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};
