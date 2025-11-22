"use client";

import React, { useState } from 'react';
import { useFlowStore } from './useFlowStore';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Trash2, Plus, Save } from 'lucide-react';
import { LogicRule } from './types';

export const LogicBuilder: React.FC = () => {
    const { screens, logicRules, addRule, updateRule, deleteRule } = useFlowStore();
    const [newRule, setNewRule] = useState<Partial<LogicRule>>({
        screen: screens[0]?.id || '',
        condition: 'true',
        action: 'navigate',
        data: {}
    });

    const handleAddRule = () => {
        if (!newRule.screen || !newRule.action) return;

        addRule({
            screen: newRule.screen,
            condition: newRule.condition || 'true',
            action: newRule.action as any,
            next_screen: newRule.next_screen,
            error_message: newRule.error_message,
            data: newRule.data
        });

        // Reset form
        setNewRule({
            screen: screens[0]?.id || '',
            condition: 'true',
            action: 'navigate',
            data: {}
        });
    };

    return (
        <div className="flex flex-col h-full p-6 overflow-y-auto bg-gray-50">
            <div className="max-w-4xl mx-auto w-full space-y-6">
                <div className="flex justify-between items-center">
                    <h2 className="text-2xl font-bold">Logic & Rules</h2>
                    <p className="text-sm text-muted-foreground">Define how your flow navigates and processes data.</p>
                </div>

                {/* Add New Rule Card */}
                <Card>
                    <CardHeader>
                        <CardTitle className="text-lg">Add New Rule</CardTitle>
                    </CardHeader>
                    <CardContent className="grid gap-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label>When on Screen</Label>
                                <Select
                                    value={newRule.screen}
                                    onValueChange={(v) => setNewRule({ ...newRule, screen: v })}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select Screen" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {screens.map(s => (
                                            <SelectItem key={s.id} value={s.id}>{s.title} ({s.id})</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-2">
                                <Label>And Condition is Met</Label>
                                <Input
                                    placeholder="e.g. data.choice == 'pizza' or true"
                                    value={newRule.condition}
                                    onChange={(e) => setNewRule({ ...newRule, condition: e.target.value })}
                                />
                                <p className="text-xs text-muted-foreground">Use 'true' for default action.</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label>Then Do Action</Label>
                                <Select
                                    value={newRule.action}
                                    onValueChange={(v) => setNewRule({ ...newRule, action: v as any })}
                                >
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="navigate">Navigate to Screen</SelectItem>
                                        <SelectItem value="complete">Complete Flow</SelectItem>
                                        <SelectItem value="error">Show Error</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            {newRule.action === 'navigate' && (
                                <div className="space-y-2">
                                    <Label>Next Screen</Label>
                                    <Select
                                        value={newRule.next_screen}
                                        onValueChange={(v) => setNewRule({ ...newRule, next_screen: v })}
                                    >
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select Screen" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {screens.map(s => (
                                                <SelectItem key={s.id} value={s.id}>{s.title} ({s.id})</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            )}

                            {newRule.action === 'error' && (
                                <div className="space-y-2">
                                    <Label>Error Message</Label>
                                    <Input
                                        placeholder="Invalid input"
                                        value={newRule.error_message}
                                        onChange={(e) => setNewRule({ ...newRule, error_message: e.target.value })}
                                    />
                                </div>
                            )}
                        </div>

                        <Button onClick={handleAddRule} className="w-full">
                            <Plus className="w-4 h-4 mr-2" /> Add Rule
                        </Button>
                    </CardContent>
                </Card>

                {/* Existing Rules List */}
                <div className="space-y-4">
                    <h3 className="font-semibold text-lg">Existing Rules</h3>
                    {logicRules.length === 0 && (
                        <div className="text-center py-8 text-muted-foreground bg-white rounded-lg border border-dashed">
                            No rules defined yet.
                        </div>
                    )}
                    {logicRules.map((rule, index) => (
                        <Card key={rule.id || index} className="relative group">
                            <CardContent className="p-4 flex items-center justify-between">
                                <div className="space-y-1">
                                    <div className="flex items-center gap-2">
                                        <span className="font-medium bg-blue-100 text-blue-800 px-2 py-0.5 rounded text-sm">
                                            {screens.find(s => s.id === rule.screen)?.title || rule.screen}
                                        </span>
                                        <span className="text-muted-foreground text-sm">if</span>
                                        <code className="bg-gray-100 px-2 py-0.5 rounded text-sm">{rule.condition}</code>
                                    </div>
                                    <div className="flex items-center gap-2 text-sm">
                                        <span className="text-muted-foreground">then</span>
                                        <span className="font-medium uppercase text-xs tracking-wide bg-green-100 text-green-800 px-2 py-0.5 rounded">
                                            {rule.action}
                                        </span>
                                        {rule.action === 'navigate' && (
                                            <>
                                                <span>to</span>
                                                <span className="font-medium">
                                                    {screens.find(s => s.id === rule.next_screen)?.title || rule.next_screen}
                                                </span>
                                            </>
                                        )}
                                        {rule.action === 'error' && (
                                            <span className="text-red-600">"{rule.error_message}"</span>
                                        )}
                                    </div>
                                </div>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="text-red-500 hover:text-red-700 hover:bg-red-50"
                                    onClick={() => deleteRule(rule.id)}
                                >
                                    <Trash2 className="w-4 h-4" />
                                </Button>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            </div>
        </div>
    );
};
