"use client";

import React from "react";
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

interface UserSegmentPieChartProps {
  data: Array<{ label: string; value: number; color: string }>;
}

const CustomTooltip = ({ active, payload }: any) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div className="bg-white p-3 border border-gray-200 rounded-lg shadow-lg text-sm">
        <p className="font-bold text-gray-900">{data.label}</p>
        <p className="text-gray-600">{data.value} users</p>
      </div>
    );
  }
  return null;
};

const UserSegmentPieChart: React.FC<UserSegmentPieChartProps> = ({ data }) => {
  const total = data.reduce((sum, d) => sum + d.value, 0);

  return (
    <Card className="border-gray-100 shadow-sm h-full">
      <CardHeader className="pb-2">
        <CardTitle className="text-lg font-bold text-gray-900">User Segments</CardTitle>
        <CardDescription>New vs Returning users</CardDescription>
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
                  stroke="#fff"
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
                  <span className="text-xs text-gray-600">
                    {value} ({percent}%)
                  </span>
                );
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        {total === 0 && (
          <div className="text-center text-gray-400 text-sm -mt-32">
            No user segment data available
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default UserSegmentPieChart;
