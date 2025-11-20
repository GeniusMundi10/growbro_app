import React from 'react';
import { useFlowStore } from './useFlowStore';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Trash2, ArrowUp, ArrowDown, Settings } from 'lucide-react';
import { cn } from "@/lib/utils";

export const ScreenEditor: React.FC = () => {
    const {
        screens,
        currentScreenId,
        selectedComponentId,
        updateScreen,
        deleteComponent,
        moveComponent,
        selectScreen,
        selectComponent
    } = useFlowStore();

    const currentScreen = screens.find(s => s.id === currentScreenId);

    if (!currentScreen) {
        return <div className="flex-1 p-8 flex items-center justify-center text-muted-foreground">Select a screen to edit</div>;
    }

    return (
        <div className="flex-1 bg-slate-50 p-8 overflow-y-auto flex justify-center" onClick={() => selectComponent(null)}>
            <div className="w-full max-w-md space-y-6" onClick={(e) => e.stopPropagation()}>
                {/* Screen Header */}
                <div className="bg-white p-4 rounded-lg shadow-sm border space-y-4">
                    <div className="space-y-2">
                        <Label>Screen Title</Label>
                        <Input
                            value={currentScreen.title}
                            onChange={(e) => updateScreen(currentScreen.id, { title: e.target.value })}
                            placeholder="Screen Title"
                        />
                    </div>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <span>ID: {currentScreen.id}</span>
                        {currentScreen.terminal && <span className="bg-red-100 text-red-700 px-2 py-0.5 rounded text-xs">Terminal</span>}
                    </div>
                </div>

                {/* Components List (Visual Preview) */}
                <div className="space-y-3 min-h-[400px]">
                    {currentScreen.components.length === 0 ? (
                        <div className="border-2 border-dashed border-slate-200 rounded-lg h-40 flex items-center justify-center text-slate-400 text-sm">
                            Drag components here or click to add from toolbox
                        </div>
                    ) : (
                        currentScreen.components.map((comp, index) => (
                            <div
                                key={comp.id}
                                className={cn(
                                    "group relative bg-white border rounded-lg p-4 shadow-sm transition-all cursor-pointer",
                                    selectedComponentId === comp.id ? "border-primary ring-1 ring-primary" : "hover:border-primary/50"
                                )}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    selectComponent(comp.id);
                                }}
                            >
                                {/* Component Content Preview */}
                                <div className="pointer-events-none">
                                    {comp.type === 'TextHeading' && <h3 className="font-bold text-lg">{comp.props.text}</h3>}
                                    {comp.type === 'TextBody' && <p className="text-sm">{comp.props.text}</p>}
                                    {comp.type === 'TextCaption' && <p className="text-xs text-muted-foreground">{comp.props.text}</p>}

                                    {(comp.type === 'TextInput' || comp.type === 'TextArea') && (
                                        <div className="space-y-1.5">
                                            <Label>{comp.props.label} {comp.props.required && '*'}</Label>
                                            <div className="h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm text-muted-foreground flex items-center">
                                                {comp.props.name}
                                            </div>
                                        </div>
                                    )}

                                    {(comp.type === 'CheckboxGroup' || comp.type === 'RadioButtonsGroup' || comp.type === 'Dropdown') && (
                                        <div className="space-y-1.5">
                                            <Label>{comp.props.label} {comp.props.required && '*'}</Label>
                                            <div className="space-y-1">
                                                {comp.props.options?.map((opt: any) => (
                                                    <div key={opt.id} className="flex items-center gap-2 text-sm text-muted-foreground">
                                                        <div className="h-4 w-4 border rounded" />
                                                        <span>{opt.title}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {comp.type === 'Footer' && (
                                        <Button className="w-full">{comp.props.label}</Button>
                                    )}

                                    {comp.type === 'OptIn' && (
                                        <div className="flex items-center gap-2">
                                            <div className="h-4 w-4 border rounded" />
                                            <span className="text-sm">{comp.props.label}</span>
                                        </div>
                                    )}
                                </div>

                                {/* Actions Overlay */}
                                <div className={cn(
                                    "absolute top-2 right-2 transition-opacity flex gap-1 bg-white shadow-sm rounded-md border p-1",
                                    selectedComponentId === comp.id ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                                )}>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-6 w-6"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            moveComponent(currentScreen.id, comp.id, 'up');
                                        }}
                                        disabled={index === 0}
                                    >
                                        <ArrowUp className="h-3 w-3" />
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-6 w-6"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            moveComponent(currentScreen.id, comp.id, 'down');
                                        }}
                                        disabled={index === currentScreen.components.length - 1}
                                    >
                                        <ArrowDown className="h-3 w-3" />
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-6 w-6 text-red-500 hover:text-red-600"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            deleteComponent(currentScreen.id, comp.id);
                                        }}
                                    >
                                        <Trash2 className="h-3 w-3" />
                                    </Button>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
};
