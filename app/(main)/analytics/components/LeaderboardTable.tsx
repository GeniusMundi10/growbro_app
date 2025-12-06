"use client";

import React from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { Trophy, Medal, Award } from "lucide-react";

export interface LeaderboardTableProps {
  rows: Array<{
    rank: number;
    name: string;
    value: number;
    subtitle?: string;
    iconUrl?: string;
    extra1?: number;
    extra2?: number;
  }>;
  title?: string;
  description?: string;
  valueLabel?: string;
  extra1Label?: string;
  extra2Label?: string;
}

const getRankIcon = (rank: number) => {
  switch (rank) {
    case 1:
      return <Trophy className="w-5 h-5 text-yellow-500" />;
    case 2:
      return <Medal className="w-5 h-5 text-gray-400" />;
    case 3:
      return <Award className="w-5 h-5 text-amber-600" />;
    default:
      return <span className="text-gray-400 dark:text-gray-500 font-bold text-sm">{rank}</span>;
  }
};

const getRankBg = (rank: number) => {
  switch (rank) {
    case 1:
      return "bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800";
    case 2:
      return "bg-gray-50 dark:bg-gray-800/50 border-gray-200 dark:border-gray-700";
    case 3:
      return "bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800";
    default:
      return "bg-white dark:bg-gray-900 border-gray-100 dark:border-gray-800";
  }
};

const LeaderboardTable: React.FC<LeaderboardTableProps> = ({
  rows,
  title,
  description,
  valueLabel,
  extra1Label,
  extra2Label,
}) => {
  return (
    <Card className="border-gray-100 dark:border-gray-800 shadow-sm mb-6 bg-white dark:bg-gray-900">
      <CardHeader className="pb-4">
        {title && <CardTitle className="text-lg font-bold text-gray-900 dark:text-white">{title}</CardTitle>}
        {description && <CardDescription className="dark:text-gray-400">{description}</CardDescription>}
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <div className="text-center py-8 text-gray-400 dark:text-gray-500">No data available</div>
        ) : (
          <div className="space-y-3">
            {rows.map((row) => (
              <div
                key={row.rank}
                className={cn(
                  "flex items-center gap-4 p-4 rounded-xl border transition-all hover:shadow-md dark:hover:shadow-gray-900/50",
                  getRankBg(row.rank)
                )}
              >
                {/* Rank */}
                <div className="w-10 h-10 flex items-center justify-center rounded-full bg-white dark:bg-gray-800 shadow-sm border border-gray-100 dark:border-gray-700">
                  {getRankIcon(row.rank)}
                </div>

                {/* Name & Subtitle */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    {row.iconUrl && (
                      <img src={row.iconUrl} alt="" className="w-6 h-6 rounded-full" />
                    )}
                    <span className="font-bold text-gray-900 dark:text-white truncate">{row.name}</span>
                  </div>
                  {row.subtitle && (
                    <p className="text-xs text-gray-500 dark:text-gray-400 truncate mt-0.5">{row.subtitle}</p>
                  )}
                </div>

                {/* Stats */}
                <div className="flex items-center gap-6 text-right">
                  {extra1Label && (
                    <div>
                      <p className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider">{extra1Label}</p>
                      <p className="text-lg font-bold text-gray-900 dark:text-white">{row.extra1?.toLocaleString() ?? "-"}</p>
                    </div>
                  )}
                  {extra2Label && (
                    <div>
                      <p className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider">{extra2Label}</p>
                      <p className="text-lg font-bold text-gray-900 dark:text-white">{row.extra2?.toLocaleString() ?? "-"}</p>
                    </div>
                  )}
                  <div className="min-w-[80px]">
                    <p className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider">{valueLabel || "Value"}</p>
                    <p className="text-xl font-bold text-green-600 dark:text-green-400">{row.value.toLocaleString()}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default LeaderboardTable;
