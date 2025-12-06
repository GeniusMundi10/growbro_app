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

    // Color scale function
    const getColor = (value: number) => {
        if (value === 0) return "bg-gray-50";
        const intensity = Math.min(value / maxValue, 1);
        if (intensity < 0.2) return "bg-indigo-100";
        if (intensity < 0.4) return "bg-indigo-200";
        if (intensity < 0.6) return "bg-indigo-400";
        if (intensity < 0.8) return "bg-indigo-500";
        return "bg-indigo-600";
    };

    const getTextColor = (value: number) => {
        if (value === 0) return "text-gray-400";
        const intensity = Math.min(value / maxValue, 1);
        return intensity >= 0.5 ? "text-white" : "text-indigo-900";
    };

    // Find peak hour
    const peakEntry = data.reduce((max, d) => (d.value > max.value ? d : max), { day: 0, hour: 0, value: 0 });

    return (
        <Card className="border-gray-100 shadow-sm">
            <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                    <div>
                        <CardTitle className="text-lg font-bold text-gray-900">Activity Heatmap</CardTitle>
                        <CardDescription>Message intensity by day and hour</CardDescription>
                    </div>
                    {peakEntry.value > 0 && (
                        <div className="text-right">
                            <p className="text-xs text-gray-500 uppercase tracking-wider">Peak Activity</p>
                            <p className="text-sm font-bold text-indigo-600">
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
                                    className="flex-1 text-center text-[10px] font-medium text-gray-400"
                                >
                                    {hour % 3 === 0 ? `${hour}:00` : ""}
                                </div>
                            ))}
                        </div>

                        {/* Grid */}
                        {DAYS.map((day, dayIdx) => (
                            <div key={day} className="flex items-center mb-1">
                                <div className="w-12 shrink-0 text-xs font-semibold text-gray-600 pr-2 text-right">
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
                        <div className="flex items-center justify-end gap-2 mt-4 pt-3 border-t border-gray-100">
                            <span className="text-xs text-gray-500">Less</span>
                            <div className="flex gap-0.5">
                                <div className="w-4 h-4 rounded-sm bg-gray-50" />
                                <div className="w-4 h-4 rounded-sm bg-indigo-100" />
                                <div className="w-4 h-4 rounded-sm bg-indigo-200" />
                                <div className="w-4 h-4 rounded-sm bg-indigo-400" />
                                <div className="w-4 h-4 rounded-sm bg-indigo-500" />
                                <div className="w-4 h-4 rounded-sm bg-indigo-600" />
                            </div>
                            <span className="text-xs text-gray-500">More</span>
                        </div>
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}
