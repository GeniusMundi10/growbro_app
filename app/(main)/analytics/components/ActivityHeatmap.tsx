"use client";

import React from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface ActivityHeatmapProps {
    data: { day: number; hour: number; value: number }[];
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const HOURS = Array.from({ length: 24 }, (_, i) => i);

export default function ActivityHeatmap({ data }: ActivityHeatmapProps) {
    // Create a lookup map for quick access
    const dataMap = new Map<string, number>();
    data.forEach((d) => {
        dataMap.set(`${d.day}-${d.hour}`, d.value);
    });

    // Find max value for color scaling
    const maxValue = Math.max(...data.map((d) => d.value), 1);

    // Color scale function with dark mode support
    const getColor = (value: number) => {
        if (value === 0) return "bg-gray-50 dark:bg-gray-800";
        const intensity = Math.min(value / maxValue, 1);
        if (intensity < 0.2) return "bg-green-100 dark:bg-green-900/40";
        if (intensity < 0.4) return "bg-green-200 dark:bg-green-800/50";
        if (intensity < 0.6) return "bg-green-400 dark:bg-green-700/60";
        if (intensity < 0.8) return "bg-green-500 dark:bg-green-600";
        return "bg-green-600 dark:bg-green-500";
    };

    const getTextColor = (value: number) => {
        if (value === 0) return "text-gray-400 dark:text-gray-600";
        const intensity = Math.min(value / maxValue, 1);
        return intensity >= 0.5 ? "text-white" : "text-green-900 dark:text-green-100";
    };

    // Find peak hour
    const peakEntry = data.reduce((max, d) => (d.value > max.value ? d : max), { day: 0, hour: 0, value: 0 });

    return (
        <Card className="border-gray-100 dark:border-gray-800 shadow-sm bg-white dark:bg-gray-900">
            <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                    <div>
                        <CardTitle className="text-lg font-bold text-gray-900 dark:text-white">Activity Heatmap</CardTitle>
                        <CardDescription className="dark:text-gray-400">Message intensity by day and hour</CardDescription>
                    </div>
                    {peakEntry.value > 0 && (
                        <div className="text-right">
                            <p className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider">Peak Activity</p>
                            <p className="text-sm font-bold text-green-600 dark:text-green-400">
                                {DAYS[peakEntry.day]} at {peakEntry.hour}:00
                            </p>
                        </div>
                    )}
                </div>
            </CardHeader>
            <CardContent>
                <div className="overflow-x-auto">
                    <div className="min-w-[700px]">
                        {/* Hour Labels */}
                        <div className="flex mb-1">
                            <div className="w-12 shrink-0" /> {/* Spacer for day labels */}
                            {HOURS.map((hour) => (
                                <div
                                    key={hour}
                                    className="flex-1 text-center text-[10px] font-medium text-gray-400 dark:text-gray-500"
                                >
                                    {hour % 3 === 0 ? `${hour}:00` : ""}
                                </div>
                            ))}
                        </div>

                        {/* Grid */}
                        {DAYS.map((day, dayIdx) => (
                            <div key={day} className="flex items-center mb-1">
                                <div className="w-12 shrink-0 text-xs font-semibold text-gray-600 dark:text-gray-400 pr-2 text-right">
                                    {day}
                                </div>
                                <div className="flex-1 flex gap-0.5">
                                    {HOURS.map((hour) => {
                                        const value = dataMap.get(`${dayIdx}-${hour}`) || 0;
                                        return (
                                            <div
                                                key={hour}
                                                className={cn(
                                                    "flex-1 h-7 rounded-sm flex items-center justify-center text-[9px] font-medium transition-all duration-200 hover:scale-110 hover:z-10 cursor-default",
                                                    getColor(value),
                                                    getTextColor(value)
                                                )}
                                                title={`${day} ${hour}:00 - ${value} messages`}
                                            >
                                                {value > 0 && value}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}

                        {/* Legend */}
                        <div className="flex items-center justify-end gap-2 mt-4 pt-3 border-t border-gray-100 dark:border-gray-800">
                            <span className="text-xs text-gray-500 dark:text-gray-400">Less</span>
                            <div className="flex gap-0.5">
                                <div className="w-4 h-4 rounded-sm bg-gray-50 dark:bg-gray-800" />
                                <div className="w-4 h-4 rounded-sm bg-green-100 dark:bg-green-900/40" />
                                <div className="w-4 h-4 rounded-sm bg-green-200 dark:bg-green-800/50" />
                                <div className="w-4 h-4 rounded-sm bg-green-400 dark:bg-green-700/60" />
                                <div className="w-4 h-4 rounded-sm bg-green-500 dark:bg-green-600" />
                                <div className="w-4 h-4 rounded-sm bg-green-600 dark:bg-green-500" />
                            </div>
                            <span className="text-xs text-gray-500 dark:text-gray-400">More</span>
                        </div>
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}
