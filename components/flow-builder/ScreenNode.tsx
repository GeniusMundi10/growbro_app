import React, { memo } from 'react';
import { Handle, Position, NodeProps } from 'reactflow';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useFlowStore } from './useFlowStore';
import { cn } from "@/lib/utils";
import { FlowScreen } from './types';
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Trash2, ArrowUp, ArrowDown, Settings, Copy } from 'lucide-react';

// Custom Node Component
const ScreenNode = ({ data, selected }: NodeProps<FlowScreen>) => {
    const {
        currentScreenId,
        selectedComponentId,
        selectScreen,
        selectComponent,
        deleteComponent,
        moveComponent,
        deleteScreen
    } = useFlowStore();

    const isSelected = currentScreenId === data.id;

    return (
        <div
            className={cn(
                "w-[350px] bg-white rounded-lg shadow-md border-2 transition-all",
                isSelected ? "border-primary ring-2 ring-primary/20" : "border-slate-200 hover:border-primary/50"
            )}
            onClick={(e) => {
                e.stopPropagation(); // Prevent canvas click
                selectScreen(data.id);
                selectComponent(data.id, null); // Deselect component but keep screen
            }}
        >
            {/* Input Handle for incoming connections */}
            <Handle
                type="target"
                position={Position.Left}
                className="w-4 h-4 !bg-slate-400 !border-2 !border-white"
            />

            {/* Header */}
            <div className="p-3 border-b bg-slate-50 rounded-t-lg">
                <div className="flex items-center justify-between mb-2">
                    <div>
                        <h3 className="font-semibold text-sm">{data.title}</h3>
                        <p className="text-xs text-muted-foreground">ID: {data.id}</p>
                    </div>
                    <div className="flex items-center gap-2">
                        {data.terminal && (
                            <span className="bg-red-100 text-red-700 px-2 py-0.5 rounded text-[10px] font-medium">
                                Terminal
                            </span>
                        )}
                        <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6 text-red-500 hover:text-red-600 hover:bg-red-50"
                            onClick={(e) => {
                                e.stopPropagation();
                                if (confirm(`Delete screen "${data.title}"?`)) {
                                    deleteScreen(data.id);
                                }
                            }}
                        >
                            <Trash2 className="h-3 w-3" />
                        </Button>
                    </div>
                </div>
                <div className="flex items-center gap-2 text-xs">
                    <input
                        type="checkbox"
                        id={`terminal-${data.id}`}
                        checked={data.terminal}
                        onChange={(e) => {
                            e.stopPropagation();
                            const { updateScreen } = useFlowStore.getState();
                            // When marking as terminal, also set success to true
                            updateScreen(data.id, {
                                terminal: e.target.checked,
                                success: e.target.checked
                            });
                        }}
                        className="rounded border-gray-300"
                    />
                    <label htmlFor={`terminal-${data.id}`} className="text-muted-foreground cursor-pointer">
                        Terminal Screen (ends flow)
                    </label>
                </div>
            </div>

            {/* Body - Component List */}
            <div className="p-2 space-y-2 min-h-[100px]">
                {data.components.length === 0 ? (
                    <div className="text-center py-8 text-xs text-slate-400 border-2 border-dashed rounded">
                        Empty Screen
                    </div>
                ) : (
                    data.components.map((comp, index) => (
                        <div
                            key={comp.id}
                            className={cn(
                                "relative group border rounded p-2 text-sm bg-white transition-colors cursor-pointer",
                                selectedComponentId === comp.id ? "border-primary bg-primary/5" : "hover:border-primary/30"
                            )}
                            onClick={(e) => {
                                e.stopPropagation();
                                selectComponent(data.id, comp.id);
                            }}
                        >
                            {/* Component Content Preview */}
                            <div className="pr-6">
                                {comp.type === 'TextHeading' && <span className="font-bold block truncate">{comp.props.text}</span>}
                                {comp.type === 'TextBody' && <span className="block truncate text-slate-600">{comp.props.text}</span>}
                                {comp.type === 'TextCaption' && <span className="block truncate text-xs text-slate-500">{comp.props.text}</span>}

                                {(comp.type === 'TextInput' || comp.type === 'TextArea') && (
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs font-medium bg-slate-100 px-1 rounded">Input</span>
                                        <span className="truncate">{comp.props.label}</span>
                                    </div>
                                )}

                                {(comp.type === 'CheckboxGroup' || comp.type === 'RadioButtonsGroup' || comp.type === 'Dropdown') && (
                                    <div className="space-y-1">
                                        {comp.props.label && <div className="text-xs font-semibold text-slate-500 mb-1">{comp.props.label}</div>}
                                        {comp.props.options?.map((option: any, i: number) => (
                                            <div key={i} className="flex items-center gap-2 bg-slate-50 p-1.5 rounded border border-slate-100">
                                                {comp.type === 'CheckboxGroup' && (
                                                    <div className="w-3 h-3 border border-slate-400 rounded" />
                                                )}
                                                {comp.type === 'RadioButtonsGroup' && (
                                                    <div className="w-3 h-3 border border-slate-400 rounded-full" />
                                                )}
                                                {comp.type === 'Dropdown' && (
                                                    <span className="text-xs text-slate-400">▫</span>
                                                )}
                                                <span className="text-xs truncate">{option.title}</span>
                                            </div>
                                        ))}
                                        {(!comp.props.options || comp.props.options.length === 0) && (
                                            <div className="text-[10px] text-slate-400 italic">No options</div>
                                        )}
                                    </div>
                                )}

                                {comp.type === 'Footer' && (
                                    <div className="flex items-center justify-between">
                                        <span className="font-medium text-primary">{comp.props.label}</span>
                                    </div>
                                )}

                                {comp.type === 'OptIn' && (
                                    <div className="flex items-center gap-2">
                                        <div className="w-3 h-3 border rounded" />
                                        <span className="truncate">{comp.props.label}</span>
                                    </div>
                                )}

                                {comp.type === 'EmbeddedLink' && (
                                    <div className="flex items-center gap-2 text-primary">
                                        <span className="text-xs font-medium bg-blue-50 px-1 rounded">Link</span>
                                        <span className="truncate font-medium">{comp.props.text || 'Click here'}</span>
                                    </div>
                                )}

                                {comp.type === 'NavigationList' && (
                                    <div className="space-y-1">
                                        {comp.props.label && <div className="text-xs font-semibold text-slate-500 mb-1">{comp.props.label}</div>}
                                        {comp.props['list-items']?.map((item: any, i: number) => (
                                            <div key={i} className="flex items-center justify-between bg-slate-50 p-1.5 rounded border border-slate-100 relative">
                                                <div className="flex flex-col overflow-hidden">
                                                    <span className="text-xs font-medium truncate">{item['main-content']?.title}</span>
                                                    {item['main-content']?.description && (
                                                        <span className="text-[10px] text-slate-500 truncate">{item['main-content']?.description}</span>
                                                    )}
                                                </div>
                                                <div className="text-[10px] text-blue-500 font-medium px-1">
                                                    {item['on-click-action']?.name === 'navigate' ? '→' : '⚡'}
                                                </div>

                                                {/* Handle for individual item navigation */}
                                                <Handle
                                                    type="source"
                                                    position={Position.Right}
                                                    id={`${comp.id}-item-${i}`}
                                                    className="w-2 h-2 !bg-blue-500 !border-1 !border-white -right-[14px]"
                                                    style={{ top: '50%' }}
                                                />
                                            </div>
                                        ))}
                                        {(!comp.props['list-items'] || comp.props['list-items'].length === 0) && (
                                            <div className="text-[10px] text-slate-400 italic">No items</div>
                                        )}
                                    </div>
                                )}

                                {comp.type === 'Image' && (
                                    <div
                                        className="w-full bg-slate-100 rounded overflow-hidden relative mt-2"
                                        style={{ height: `${comp.props.height || 200}px` }}
                                    >
                                        {comp.props.src ? (
                                            <img
                                                src={comp.props.src}
                                                alt="Component Preview"
                                                className="w-full h-full"
                                                style={{ objectFit: comp.props['scale-type'] || 'cover' }}
                                            />
                                        ) : (
                                            <div className="flex items-center justify-center h-full text-slate-400 text-xs">
                                                No Image URL
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* Actions Overlay */}
                            <div className={cn(
                                "absolute top-1 right-1 flex gap-1 bg-white shadow-sm rounded-md border p-0.5 z-10",
                                selectedComponentId === comp.id ? "opacity-100" : "opacity-0 group-hover:opacity-100 transition-opacity"
                            )}>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-5 w-5"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        moveComponent(data.id, comp.id, 'up');
                                    }}
                                    disabled={index === 0}
                                >
                                    <ArrowUp className="h-3 w-3" />
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-5 w-5"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        moveComponent(data.id, comp.id, 'down');
                                    }}
                                    disabled={index === data.components.length - 1}
                                >
                                    <ArrowDown className="h-3 w-3" />
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-5 w-5 text-red-500 hover:text-red-600 hover:bg-red-50"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        deleteComponent(data.id, comp.id);
                                    }}
                                >
                                    <Trash2 className="h-3 w-3" />
                                </Button>
                            </div>

                            {/* Output Handle for Navigation */}
                            {/* Only show handle if component can trigger navigation */}
                            {/* For now, let's assume Footer and maybe others can navigate */}
                            {/* Ideally we check if 'on-click-action' is 'navigate' or 'data_exchange' */}
                            <Handle
                                type="source"
                                position={Position.Right}
                                id={comp.id}
                                className="w-3 h-3 !bg-primary !border-2 !border-white -right-[9px]"
                            />
                        </div>
                    ))
                )}
            </div>
        </div>
    );
};

export default memo(ScreenNode);
