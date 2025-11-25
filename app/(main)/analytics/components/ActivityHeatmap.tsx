"use client"

import { ResponsiveContainer, ScatterChart, Scatter, XAxis, YAxis, ZAxis, Tooltip, Cell } from "recharts"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"

interface ActivityHeatmapProps {
    data: { day: number; hour: number; value: number }[]
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
const HOURS = Array.from({ length: 24 }, (_, i) => i)

export default function ActivityHeatmap({ data }: ActivityHeatmapProps) {
    // Normalize data for chart
    const chartData = data.map(d => ({
        ...d,
        index: 1 // Dummy index for scatter size if needed, or use value for Z
    }))

    // Find max value for color scaling
    const maxValue = Math.max(...data.map(d => d.value), 1)

    // Color scale function (blue gradient)
    const getColor = (value: number) => {
        if (value === 0) return "#f1f5f9" // slate-100
        const intensity = Math.min(value / maxValue, 1)
        // Interpolate between light blue and dark blue
        // Simple approach: opacity or distinct steps
        if (intensity < 0.2) return "#bae6fd" // sky-200
        if (intensity < 0.4) return "#7dd3fc" // sky-300
        if (intensity < 0.6) return "#38bdf8" // sky-400
        if (intensity < 0.8) return "#0ea5e9" // sky-500
        return "#0284c7" // sky-600
    }

    return (
        <Card className="w-full">
            <CardHeader>
                <CardTitle>Activity Heatmap</CardTitle>
                <CardDescription>Message intensity by day and hour</CardDescription>
            </CardHeader>
            <CardContent>
                <div className="h-[300px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                        <ScatterChart
                            margin={{ top: 20, right: 20, bottom: 20, left: 20 }}
                        >
                            <XAxis
                                type="number"
                                dataKey="hour"
                                name="Hour"
                                domain={[0, 23]}
                                tickCount={24}
                                tickFormatter={(hour) => `${hour}:00`}
                                interval={2} // Show every 3rd label to avoid clutter
                                tick={{ fontSize: 12 }}
                            />
                            <YAxis
                                type="number"
                                dataKey="day"
                                name="Day"
                                domain={[0, 6]}
                                tickCount={7}
                                tickFormatter={(day) => DAYS[day]}
                                reversed
                                tick={{ fontSize: 12, fontWeight: 500 }}
                            />
                            <ZAxis type="number" dataKey="value" range={[0, 500]} name="Messages" />
                            <Tooltip
                                cursor={{ strokeDasharray: '3 3' }}
                                content={({ active, payload }) => {
                                    if (active && payload && payload.length) {
                                        const data = payload[0].payload
                                        return (
                                            <div className="bg-white p-2 border rounded shadow-sm text-sm">
                                                <p className="font-semibold">{DAYS[data.day]} at {data.hour}:00</p>
                                                <p>Messages: {data.value}</p>
                                            </div>
                                        )
                                    }
                                    return null
                                }}
                            />
                            <Scatter data={chartData} shape="square">
                                {chartData.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={getColor(entry.value)} />
                                ))}
                            </Scatter>
                        </ScatterChart>
                    </ResponsiveContainer>
                </div>
            </CardContent>
        </Card>
    )
}
