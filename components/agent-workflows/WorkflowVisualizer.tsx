import React from 'react';
import { motion } from 'framer-motion';
import { User, Calendar, ClipboardList, CheckCircle2 } from 'lucide-react';
import { BookingConfig } from '@/app/(main)/settings/booking/types';

interface WorkflowVisualizerProps {
    config?: BookingConfig;
}

export const WorkflowVisualizer = ({ config }: WorkflowVisualizerProps) => {
    const serviceCount = config?.services?.length || 0;
    const formCount = config?.forms?.length || 0;

    // Determine texts based on config
    const steps = [
        {
            icon: User,
            label: "Customer",
            description: "Starts interaction",
            color: "bg-gray-100 text-gray-600",
            lineColor: "bg-gray-800"
        },
        {
            icon: Calendar,
            label: "Select Service",
            description: serviceCount > 0 ? `Chooses from ${serviceCount} services` : "Chooses a service",
            color: "bg-blue-100 text-blue-600",
            lineColor: "bg-blue-900"
        },
        {
            icon: ClipboardList,
            label: "Intake Form",
            description: formCount > 0 ? `Answers ${formCount} questions` : "Provides basic details",
            color: "bg-indigo-100 text-indigo-600",
            lineColor: "bg-indigo-900"
        },
        {
            icon: CheckCircle2,
            label: "Confirmation",
            description: "Booking is secured",
            color: "bg-green-100 text-green-600",
            lineColor: "bg-green-900"
        }
    ];

    return (
        <div className="w-full flex justify-center py-4">
            <div className="relative space-y-8 max-w-[200px]">
                {steps.map((step, index) => (
                    <div key={index} className="relative z-10 flex items-center gap-4">
                        {/* Icon */}
                        <motion.div
                            initial={{ scale: 0.8, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            transition={{ delay: index * 0.15, duration: 0.4 }}
                            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${step.color} shadow-lg ring-2 ring-gray-900 z-20`}
                        >
                            <step.icon className="w-5 h-5" />
                        </motion.div>

                        {/* Text */}
                        <motion.div
                            initial={{ x: -10, opacity: 0 }}
                            animate={{ x: 0, opacity: 1 }}
                            transition={{ delay: index * 0.15 + 0.1, duration: 0.4 }}
                            className="flex-1"
                        >
                            <p className="font-bold text-sm text-gray-200 leading-none">{step.label}</p>
                            <p className="text-[11px] text-gray-400 mt-1 leading-tight">{step.description}</p>
                        </motion.div>

                        {/* Vertical Connecting Line */}
                        {index < steps.length - 1 && (
                            <div className="absolute left-5 top-10 w-0.5 h-8 bg-gray-800 -ml-[1px] -z-10" />
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
};
