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

    const steps = [
        {
            icon: User,
            label: "Customer",
            description: "Starts interaction",
            color: "bg-gray-100 text-gray-600",
            activeColor: "bg-gray-800 text-white"
        },
        {
            icon: Calendar,
            label: "Select Service",
            description: serviceCount > 0 ? `Chooses from ${serviceCount} services` : "Chooses a service",
            color: "bg-blue-50 text-blue-500",
            activeColor: "bg-blue-600 text-white"
        },
        {
            icon: ClipboardList,
            label: "Intake Form",
            description: formCount > 0 ? `Answers ${formCount} questions` : "Provides basic details",
            color: "bg-indigo-50 text-indigo-500",
            activeColor: "bg-indigo-600 text-white"
        },
        {
            icon: CheckCircle2,
            label: "Confirmation",
            description: "Booking is secured",
            color: "bg-green-50 text-green-500",
            activeColor: "bg-green-600 text-white"
        }
    ];

    return (
        <div className="w-full flex justify-center py-6">
            <div className="relative space-y-12 max-w-[200px]">
                {/* Continuous Connecting Line Background */}
                <div className="absolute left-[19px] top-4 bottom-4 w-0.5 bg-gray-800/10 -z-20" />

                {/* Moving Beam Line */}
                <motion.div
                    className="absolute left-[19px] top-4 w-0.5 bg-gradient-to-b from-indigo-500 via-purple-500 to-transparent -z-10"
                    initial={{ height: "0%", opacity: 0 }}
                    animate={{
                        height: ["0%", "100%", "0%"],
                        top: ["0%", "0%", "100%"],
                        opacity: [0, 1, 0]
                    }}
                    transition={{
                        duration: 3,
                        ease: "linear",
                        repeat: Infinity,
                        repeatDelay: 0.5
                    }}
                />

                {steps.map((step, index) => (
                    <motion.div
                        key={index}
                        className="relative z-10 flex items-center gap-5"
                        initial={{ x: -10, opacity: 0 }}
                        animate={{ x: 0, opacity: 1 }}
                        transition={{ delay: index * 0.2 }}
                    >
                        {/* Icon Node */}
                        <div className="relative">
                            {/* Pulse Effect */}
                            <motion.div
                                className={`absolute inset-0 rounded-xl ${step.activeColor} opacity-20`}
                                animate={{ scale: [1, 1.5, 1], opacity: [0.2, 0, 0.2] }}
                                transition={{
                                    duration: 2,
                                    repeat: Infinity,
                                    delay: index * 0.5
                                }}
                            />

                            <motion.div
                                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-lg ring-4 ring-gray-950 z-20 transition-colors duration-300 ${step.activeColor}`}
                                whileHover={{ scale: 1.1 }}
                            >
                                <step.icon className="w-5 h-5" />
                            </motion.div>
                        </div>

                        {/* Text */}
                        <div className="flex-1">
                            <p className="font-bold text-sm text-gray-200 leading-none tracking-wide">{step.label}</p>
                            <p className="text-[11px] text-gray-500 mt-1.5 font-medium leading-tight">{step.description}</p>
                        </div>
                    </motion.div>
                ))}
            </div>
        </div>
    );
};
