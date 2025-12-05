"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Clock, Calendar, CheckCircle2, AlertCircle } from "lucide-react";
import { BookingConfig, BusinessHours, BusinessHoursDay, DAYS } from "../types";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";

interface HoursTabProps {
    bookingConfig: BookingConfig;
    setBookingConfig: React.Dispatch<React.SetStateAction<BookingConfig>>;
    businessHours: BusinessHours;
    setBusinessHours: React.Dispatch<React.SetStateAction<BusinessHours>>;
}

export function HoursTab({ bookingConfig, setBookingConfig, businessHours, setBusinessHours }: HoursTabProps) {

    const updateBusinessHours = (day: string, field: keyof BusinessHoursDay, value: string | boolean) => {
        setBusinessHours((prev) => ({
            ...prev,
            [day]: {
                ...prev[day],
                [field]: value,
            },
        }));
    };

    const activeDaysCount = Object.values(businessHours).filter(d => d.enabled).length;

    return (
        <div className="space-y-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-gray-100">
                <div>
                    <h3 className="text-2xl font-bold text-gray-900">Availability</h3>
                    <p className="text-sm text-gray-500 mt-1">
                        Define when your team or resources are available to accept bookings.
                    </p>
                </div>
                <div className="flex items-center gap-3 bg-white px-4 py-2 rounded-full border border-gray-200 shadow-sm">
                    <div className={`h-2.5 w-2.5 rounded-full ${activeDaysCount > 0 ? "bg-green-500 animate-pulse" : "bg-gray-300"}`} />
                    <span className="text-sm font-medium text-gray-700">
                        {activeDaysCount === 0
                            ? "No availability configured"
                            : `Open ${activeDaysCount} days a week`}
                    </span>
                </div>
            </div>

            <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-6"
            >
                {/* Slot Duration Setting - Highlighted */}
                <div className="bg-gradient-to-r from-blue-50 via-indigo-50 to-white p-6 rounded-2xl border border-blue-100 flex flex-col md:flex-row items-center justify-between gap-6 shadow-sm relative overflow-hidden group">
                    <div className="absolute right-0 top-0 h-full w-40 bg-gradient-to-l from-white to-transparent opacity-50 pointer-events-none" />

                    <div className="flex items-center gap-5 relative z-10">
                        <div className="h-14 w-14 bg-white text-blue-600 rounded-2xl shadow-sm flex items-center justify-center border border-blue-50 transition-transform group-hover:scale-105">
                            <Clock className="h-7 w-7" />
                        </div>
                        <div>
                            <Label className="text-lg font-bold text-gray-900">Appointment Duration</Label>
                            <p className="text-sm text-gray-600 max-w-sm mt-1">
                                How long is a standard slot? This is used to generate available times.
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3 relative z-10 bg-white p-2 rounded-xl shadow-sm border border-gray-100 pl-4">
                        <span className="text-gray-400 text-sm font-medium">Every</span>
                        <Input
                            type="number"
                            min={5}
                            step={5}
                            value={bookingConfig.slot_settings.duration_minutes}
                            onChange={(event) =>
                                setBookingConfig((prev) => ({
                                    ...prev,
                                    slot_settings: {
                                        ...prev.slot_settings,
                                        duration_minutes: Math.max(5, Number(event.target.value) || 5),
                                    },
                                }))
                            }
                            className="w-20 text-center font-bold text-xl h-10 border-0 focus-visible:ring-0 text-blue-600 p-0"
                        />
                        <span className="text-gray-900 font-bold text-sm pr-2">mins</span>
                    </div>
                </div>

                {/* Business Hours Grid */}
                <div className="space-y-4">
                    <div className="flex items-center gap-2 mb-2">
                        <Calendar className="h-5 w-5 text-gray-900" />
                        <h4 className="text-lg font-bold text-gray-900">Weekly Schedule</h4>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                        {DAYS.map((day, index) => {
                            const isEnabled = businessHours[day]?.enabled ?? false;
                            return (
                                <div
                                    key={day}
                                    className={cn(
                                        "group relative rounded-xl border transition-all duration-200 overflow-hidden",
                                        isEnabled
                                            ? "bg-white border-gray-200 shadow-sm ring-1 ring-black/5"
                                            : "bg-gray-50 border-gray-100 opacity-70 hover:opacity-100 grayscale hover:grayscale-0"
                                    )}
                                >
                                    {/* Header */}
                                    <div className={cn(
                                        "px-4 py-3 flex items-center justify-between border-b transition-colors",
                                        isEnabled ? "bg-white border-gray-100" : "bg-gray-100 border-gray-100"
                                    )}>
                                        <Label className={cn("capitalize font-bold text-base flex items-center gap-2", isEnabled ? "text-gray-900" : "text-gray-500")}>
                                            {day}
                                            {isEnabled && <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />}
                                        </Label>
                                        <Switch
                                            checked={isEnabled}
                                            onCheckedChange={(checked) => updateBusinessHours(day, "enabled", checked)}
                                            className={cn("data-[state=checked]:bg-green-600 scale-90")}
                                        />
                                    </div>

                                    {/* Content */}
                                    <div className="p-4">
                                        {isEnabled ? (
                                            <div className="flex items-center gap-2">
                                                <div className="flex-1">
                                                    <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider block mb-1">From</span>
                                                    <div className="relative">
                                                        <Input
                                                            type="time"
                                                            value={businessHours[day]?.open || "09:00"}
                                                            onChange={(event) => updateBusinessHours(day, "open", event.target.value)}
                                                            className="h-9 px-2 text-sm font-semibold bg-gray-50 border-gray-200 focus:bg-white transition-colors"
                                                        />
                                                    </div>
                                                </div>
                                                <div className="text-gray-300 mt-4">-</div>
                                                <div className="flex-1">
                                                    <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider block mb-1">To</span>
                                                    <div className="relative">
                                                        <Input
                                                            type="time"
                                                            value={businessHours[day]?.close || "18:00"}
                                                            onChange={(event) => updateBusinessHours(day, "close", event.target.value)}
                                                            className="h-9 px-2 text-sm font-semibold bg-gray-50 border-gray-200 focus:bg-white transition-colors"
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="h-[54px] flex flex-col items-center justify-center text-center">
                                                <span className="text-xs font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1.5">
                                                    <AlertCircle className="h-3 w-3" />
                                                    Closed
                                                </span>
                                            </div>
                                        )}
                                    </div>

                                    {/* Active Indicator Bar */}
                                    <div className={cn("h-1 w-full transition-all", isEnabled ? "bg-green-500" : "bg-transparent")} />
                                </div>
                            );
                        })}
                    </div>
                </div>
            </motion.div>
        </div>
    );
}
