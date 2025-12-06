"use client";

import React from "react";
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

interface ConversationDurationPieChartProps {
  durations: number[];
}

const BUCKETS = [
  { label: "≤ 2 min", min: 0, max: 2, color: "#60a5fa" },
  { label: "2-5 min", min: 2, max: 5, color: "#34d399" },
  { label: "5-10 min", min: 5, max: 10, color: "#fbbf24" },
  { label: "10-15 min", min: 10, max: 15, color: "#f472b6" },
  { label: "> 15 min", min: 15, max: Infinity, color: "#a78bfa" },
];

function bucketizeDurations(durations: number[]) {
  const counts = BUCKETS.map((bucket) => ({ ...bucket, value: 0 }));
  durations.forEach((duration) => {
    const idx = BUCKETS.findIndex((b) => duration >= b.min && duration < b.max);
    if (idx !== -1) counts[idx].value += 1;
  });
  return counts.filter((b) => b.value > 0);
}

const CustomTooltip = ({ active, payload }: any) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div className="bg-white dark:bg-gray-800 p-3 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg text-sm">
        <p className="font-bold text-gray-900 dark:text-white">{data.label}</p>
        <p className="text-gray-600 dark:text-gray-400">{data.value} conversations</p>
      </div>
    );
  }
  return null;
};

const ConversationDurationPieChart: React.FC<ConversationDurationPieChartProps> = ({
  durations,
}) => {
  const data = bucketizeDurations(durations);
  const total = data.reduce((sum, d) => sum + d.value, 0);

  return (
    <Card className="border-gray-100 dark:border-gray-800 shadow-sm h-full bg-white dark:bg-gray-900">
      <CardHeader className="pb-2">
        <CardTitle className="text-lg font-bold text-gray-900 dark:text-white">
          Conversation Duration
        </CardTitle>
        <CardDescription className="dark:text-gray-400">Distribution of conversation lengths</CardDescription>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={280}>
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="label"
              cx="50%"
              cy="50%"
              innerRadius={60}
              outerRadius={100}
              paddingAngle={2}
              label={({ percent }) => `${(percent * 100).toFixed(0)}%`}
              labelLine={false}
            >
              {data.map((entry, idx) => (
                <Cell
                  key={`cell-${idx}`}
                  fill={entry.color}
                  stroke="transparent"
                  strokeWidth={2}
                />
              ))}
            </Pie>
            <Tooltip content={<CustomTooltip />} />
            <Legend
              layout="horizontal"
              verticalAlign="bottom"
              align="center"
              iconType="circle"
              formatter={(value, entry: any) => {
                const item = data.find((d) => d.label === value);
                const percent = total > 0 && item ? ((item.value / total) * 100).toFixed(0) : 0;
                return (
                  <span className="text-xs text-gray-600 dark:text-gray-400">
                    {value} ({percent}%)
                  </span>
                );
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        {total === 0 && (
          <div className="text-center text-gray-400 dark:text-gray-500 text-sm -mt-32">
            No conversation data available
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default ConversationDurationPieChart;
