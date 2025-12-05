"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Clock, Calendar, CheckCircle2 } from "lucide-react";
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

    return (
        <div className="space-y-6">
            <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
            >
                <Card>
                    <CardHeader>
                        <CardTitle>Business Hours & Availability</CardTitle>
                        <CardDescription>Configure when your agents can schedule appointments.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-8">
                        {/* Slot Duration Setting */}
                        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-6 rounded-2xl border border-blue-100 flex flex-col md:flex-row items-center justify-between gap-6 shadow-sm">
                            <div className="flex items-center gap-4">
                                <div className="h-12 w-12 bg-white text-blue-600 rounded-xl shadow-sm flex items-center justify-center border border-blue-50">
                                    <Clock className="h-6 w-6" />
                                </div>
                                <div>
                                    <Label className="text-base font-bold text-gray-900">Appointment Duration</Label>
                                    <p className="text-sm text-gray-500">Base duration for generated time slots</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-3">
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
                                    className="w-24 text-center font-bold text-lg h-12 border-blue-200 focus:border-blue-400 focus:ring-blue-100"
                                />
                                <span className="text-gray-600 font-medium">minutes</span>
                            </div>
                        </div>

                        {/* Business Hours Grid */}
                        <div className="space-y-6">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <Calendar className="h-5 w-5 text-gray-400" />
                                    <Label className="text-lg font-semibold text-gray-900">Weekly Schedule</Label>
                                </div>
                                <Badge variant="outline" className="px-3 py-1 bg-green-50 text-green-700 border-green-200 text-sm font-medium">
                                    {Object.values(businessHours).filter(d => d.enabled).length} days active
                                </Badge>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {DAYS.map((day, index) => {
                                    const isEnabled = businessHours[day]?.enabled ?? false;
                                    return (
                                        <motion.div
                                            key={day}
                                            initial={{ opacity: 0, scale: 0.9 }}
                                            animate={{ opacity: 1, scale: 1 }}
                                            transition={{ delay: index * 0.05 }}
                                            className={cn(
                                                "p-5 rounded-xl border transition-all duration-200 group relative overflow-hidden",
                                                isEnabled
                                                    ? "bg-white border-gray-200 shadow-sm hover:border-indigo-300 hover:shadow-md"
                                                    : "bg-gray-50 border-gray-100 opacity-60 hover:opacity-100"
                                            )}
                                        >
                                            {isEnabled && <div className="absolute top-0 right-0 w-16 h-16 bg-gradient-to-bl from-indigo-50 to-transparent -mr-8 -mt-8 rounded-full pointer-events-none"></div>}

                                            <div className="flex items-center justify-between mb-4 relative z-10">
                                                <div className="flex items-center gap-2">
                                                    <Label className={cn("capitalize font-bold text-base", isEnabled ? "text-gray-900" : "text-gray-500")}>
                                                        {day}
                                                    </Label>
                                                    {isEnabled && <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />}
                                                </div>
                                                <Switch
                                                    checked={isEnabled}
                                                    onCheckedChange={(checked) => updateBusinessHours(day, "enabled", checked)}
                                                    className={cn("data-[state=checked]:bg-indigo-600", !isEnabled && "opacity-50 group-hover:opacity-100")}
                                                />
                                            </div>

                                            {isEnabled ? (
                                                <div className="space-y-3 relative z-10">
                                                    <div className="grid grid-cols-2 gap-3">
                                                        <div className="space-y-1.5">
                                                            <Label className="text-[10px] text-gray-500 uppercase tracking-wider font-bold">Open</Label>
                                                            <div className="relative">
                                                                <Input
                                                                    type="time"
                                                                    value={businessHours[day]?.open || "09:00"}
                                                                    onChange={(event) => updateBusinessHours(day, "open", event.target.value)}
                                                                    className="pl-2 h-9 text-sm font-medium border-gray-200 bg-gray-50 focus:bg-white transition-colors"
                                                                />
                                                            </div>
                                                        </div>
                                                        <div className="space-y-1.5">
                                                            <Label className="text-[10px] text-gray-500 uppercase tracking-wider font-bold">Close</Label>
                                                            <div className="relative">
                                                                <Input
                                                                    type="time"
                                                                    value={businessHours[day]?.close || "18:00"}
                                                                    onChange={(event) => updateBusinessHours(day, "close", event.target.value)}
                                                                    className="pl-2 h-9 text-sm font-medium border-gray-200 bg-gray-50 focus:bg-white transition-colors"
                                                                />
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="h-[60px] flex items-center justify-center bg-gray-100/50 rounded-lg border border-dashed border-gray-200">
                                                    <span className="text-sm text-gray-400 font-medium flex items-center gap-2">
                                                        Closed
                                                    </span>
                                                </div>
                                            )}
                                        </motion.div>
                                    );
                                })}
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </motion.div>
        </div>
    );
}
