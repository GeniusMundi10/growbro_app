"use client";

import React from "react";
import { motion } from "framer-motion";
import { Users, MessageSquare, User, ChevronDown } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export interface FunnelChartProps {
  stages: Array<{ label: string; value: number; color?: string }>;
  title?: string;
  description?: string;
}

const ICONS: Record<string, React.ReactNode> = {
  "Conversations Started": <Users className="w-5 h-5" />,
  "Engaged Conversations": <MessageSquare className="w-5 h-5" />,
  "Leads (Unique)": <User className="w-5 h-5" />,
};

const COLORS: Record<string, { bg: string; text: string; border: string }> = {
  "Conversations Started": { bg: "bg-blue-500", text: "text-blue-600 dark:text-blue-400", border: "border-blue-200 dark:border-blue-800" },
  "Engaged Conversations": { bg: "bg-green-500", text: "text-green-600 dark:text-green-400", border: "border-green-200 dark:border-green-800" },
  "Leads (Unique)": { bg: "bg-amber-500", text: "text-amber-600 dark:text-amber-400", border: "border-amber-200 dark:border-amber-800" },
};

const FunnelChart: React.FC<FunnelChartProps> = ({ stages, title, description }) => {
  const maxValue = Math.max(...stages.map((s) => s.value), 1);

  // Calculate conversion rates
  const conversions = stages.map((stage, idx) => {
    if (idx === 0) return null;
    const prev = stages[idx - 1];
    const rate = prev.value > 0 ? (stage.value / prev.value) * 100 : 0;
    return rate;
  });

  return (
    <Card className="border-gray-100 dark:border-gray-800 shadow-sm bg-white dark:bg-gray-900">
      <CardHeader className="pb-4">
        {title && <CardTitle className="text-lg font-bold text-gray-900 dark:text-white">{title}</CardTitle>}
        {description && <CardDescription className="dark:text-gray-400">{description}</CardDescription>}
      </CardHeader>
      <CardContent>
        <div className="flex flex-col items-center space-y-3">
          {stages.map((stage, idx) => {
            const widthPercent = Math.max(30, (stage.value / maxValue) * 100);
            const colors = COLORS[stage.label] || { bg: "bg-gray-500", text: "text-gray-600 dark:text-gray-400", border: "border-gray-200 dark:border-gray-700" };

            return (
              <React.Fragment key={stage.label}>
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: idx * 0.15, duration: 0.4 }}
                  className="w-full flex flex-col items-center"
                >
                  {/* Funnel Segment */}
                  <div
                    className={cn(
                      "relative flex items-center justify-between px-6 py-4 rounded-xl transition-all duration-500",
                      colors.bg,
                      "text-white shadow-md"
                    )}
                    style={{
                      width: `${widthPercent}%`,
                      minWidth: "200px",
                    }}
                  >
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-white/20 rounded-lg">
                        {ICONS[stage.label] || <Users className="w-5 h-5" />}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-white/80">{stage.label}</p>
                        <p className="text-2xl font-bold">{stage.value.toLocaleString()}</p>
                      </div>
                    </div>

                    {/* Percentage of total */}
                    <div className="text-right">
                      <p className="text-2xl font-bold">{((stage.value / maxValue) * 100).toFixed(0)}%</p>
                      <p className="text-xs text-white/70">of total</p>
                    </div>
                  </div>
                </motion.div>

                {/* Conversion Arrow */}
                {idx < stages.length - 1 && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: idx * 0.15 + 0.1 }}
                    className="flex flex-col items-center py-1"
                  >
                    <ChevronDown className="w-5 h-5 text-gray-300 dark:text-gray-600" />
                    <div className="bg-gray-100 dark:bg-gray-800 px-3 py-1 rounded-full">
                      <span className={cn("text-xs font-semibold", conversions[idx + 1]! >= 50 ? "text-green-600 dark:text-green-400" : conversions[idx + 1]! >= 25 ? "text-amber-600 dark:text-amber-400" : "text-red-600 dark:text-red-400")}>
                        {conversions[idx + 1]?.toFixed(1)}% conversion
                      </span>
                    </div>
                  </motion.div>
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* Summary Footer */}
        <div className="mt-6 pt-4 border-t border-gray-100 dark:border-gray-800 flex justify-center gap-8">
          <div className="text-center">
            <p className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider">Overall Conversion</p>
            <p className="text-xl font-bold text-green-600 dark:text-green-400">
              {stages.length >= 2 && stages[0].value > 0
                ? ((stages[stages.length - 1].value / stages[0].value) * 100).toFixed(1)
                : 0}%
            </p>
          </div>
          <div className="text-center">
            <p className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider">Drop-off</p>
            <p className="text-xl font-bold text-red-500 dark:text-red-400">
              {stages.length >= 2 && stages[0].value > 0
                ? (100 - (stages[stages.length - 1].value / stages[0].value) * 100).toFixed(1)
                : 0}%
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default FunnelChart;
