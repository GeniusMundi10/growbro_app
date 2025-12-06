"use client";

import React, { useMemo } from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

interface UserSegmentPieChartProps {
  data: Array<{ label: string; value: number; color: string }>;
}

// Helper to create SVG arc path
function describeArc(x: number, y: number, radius: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(x, y, radius, endAngle);
  const end = polarToCartesian(x, y, radius, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";

  return [
    "M", start.x, start.y,
    "A", radius, radius, 0, largeArcFlag, 0, end.x, end.y
  ].join(" ");
}

function polarToCartesian(centerX: number, centerY: number, radius: number, angleInDegrees: number) {
  const angleInRadians = (angleInDegrees - 90) * Math.PI / 180.0;
  return {
    x: centerX + (radius * Math.cos(angleInRadians)),
    y: centerY + (radius * Math.sin(angleInRadians))
  };
}

const AnimatedDonutChart = ({ data, total }: { data: Array<{ label: string; value: number; color: string }>; total: number }) => {
  const size = 200;
  const center = size / 2;
  const outerRadius = 80;
  const innerRadius = 50;
  const strokeWidth = outerRadius - innerRadius;
  const chartRadius = (outerRadius + innerRadius) / 2;

  const arcs = useMemo(() => {
    let currentAngle = 0;
    return data.map((item, idx) => {
      const angle = (item.value / total) * 360;
      const startAngle = currentAngle;
      const endAngle = currentAngle + angle;
      currentAngle = endAngle;

      // Calculate label position (middle of arc, slightly outside)
      const midAngle = startAngle + angle / 2;
      const labelRadius = outerRadius + 25;
      const labelPos = polarToCartesian(center, center, labelRadius, midAngle);
      const percent = Math.round((item.value / total) * 100);

      return {
        ...item,
        startAngle,
        endAngle,
        labelPos,
        percent,
        delay: idx * 0.15
      };
    });
  }, [data, total]);

  return (
    <div className="flex flex-col items-center">
      <svg width={size + 80} height={size + 40} viewBox={`-40 -10 ${size + 80} ${size + 40}`}>
        {/* Background circle */}
        <circle
          cx={center}
          cy={center}
          r={chartRadius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-gray-100 dark:text-gray-800"
        />

        {/* Animated arcs */}
        {arcs.map((arc, idx) => (
          <motion.path
            key={idx}
            d={describeArc(center, center, chartRadius, arc.startAngle, Math.max(arc.endAngle - 1, arc.startAngle + 0.1))}
            fill="none"
            stroke={arc.color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{
              pathLength: { duration: 1, delay: arc.delay, ease: "easeOut" },
              opacity: { duration: 0.3, delay: arc.delay }
            }}
          />
        ))}

        {/* Center large percentage for primary segment */}
        {arcs.length > 0 && (
          <>
            <motion.text
              x={center}
              y={center - 5}
              textAnchor="middle"
              className="fill-gray-900 dark:fill-white text-3xl font-bold"
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.5 }}
            >
              {arcs[0].percent}%
            </motion.text>
            <motion.text
              x={center}
              y={center + 18}
              textAnchor="middle"
              className="fill-gray-500 dark:fill-gray-400 text-xs"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3, delay: 0.7 }}
            >
              {arcs[0].label}
            </motion.text>
          </>
        )}

        {/* Outer percentage labels */}
        {arcs.map((arc, idx) => (
          <motion.g key={`label-${idx}`}>
            <motion.text
              x={arc.labelPos.x}
              y={arc.labelPos.y}
              textAnchor="middle"
              dominantBaseline="middle"
              className="fill-gray-700 dark:fill-gray-300 text-sm font-bold"
              initial={{ opacity: 0, scale: 0 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.4, delay: arc.delay + 0.8, type: "spring" }}
            >
              {arc.percent}%
            </motion.text>
          </motion.g>
        ))}
      </svg>

      {/* Legend */}
      <div className="flex flex-wrap justify-center gap-4 mt-4">
        {arcs.map((arc, idx) => (
          <motion.div
            key={idx}
            className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-gray-50 dark:bg-gray-800"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 1 + idx * 0.1 }}
          >
            <div
              className="w-3 h-3 rounded-full"
              style={{ backgroundColor: arc.color }}
            />
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
              {arc.label}
            </span>
            <span className="text-sm text-gray-500 dark:text-gray-400">
              ({arc.value})
            </span>
          </motion.div>
        ))}
      </div>
    </div>
  );
};

const UserSegmentPieChart: React.FC<UserSegmentPieChartProps> = ({ data }) => {
  const total = data.reduce((sum, d) => sum + d.value, 0);

  return (
    <Card className="border-gray-100 dark:border-gray-800 shadow-sm h-full bg-white dark:bg-gray-900">
      <CardHeader className="pb-2">
        <CardTitle className="text-lg font-bold text-gray-900 dark:text-white">User Segments</CardTitle>
        <CardDescription className="dark:text-gray-400">New vs Returning users</CardDescription>
      </CardHeader>
      <CardContent className="flex items-center justify-center py-4">
        {total === 0 ? (
          <div className="text-center text-gray-400 dark:text-gray-500 text-sm py-16">
            No user segment data available
          </div>
        ) : (
          <AnimatedDonutChart data={data} total={total} />
        )}
      </CardContent>
    </Card>
  );
};

export default UserSegmentPieChart;
