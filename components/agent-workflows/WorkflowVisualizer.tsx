import React from 'react';
import { motion } from 'framer-motion';
import { User, Calendar, ClipboardList, CheckCircle2, ArrowRight } from 'lucide-react';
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
            color: "bg-gray-100 text-gray-600"
        },
        {
            icon: Calendar,
            label: "Select Service",
            description: serviceCount > 0 ? `Chooses from ${serviceCount} services` : "Chooses service",
            color: "bg-blue-100 text-blue-600"
        },
        {
            icon: ClipboardList,
            label: "Intake Form",
            description: formCount > 0 ? `Answers ${formCount} questions` : "Provides details",
            color: "bg-indigo-100 text-indigo-600"
        },
        {
            icon: CheckCircle2,
            label: "Confirmation",
            description: "Booking is secured",
            color: "bg-green-100 text-green-600"
        }
    ];

    return (
        <div className="w-full p-6 bg-transparent">
            {/* Removed internal header since parent card has it */}

            <div className="relative flex flex-col md:flex-row items-center justify-between gap-4 md:gap-0 mt-4">
                {/* Connecting Line (Desktop) */}
                <div className="hidden md:block absolute top-[24px] left-0 w-full h-0.5 bg-gray-800 -z-10" />

                {steps.map((step, index) => (
                    <div key={index} className="flex flex-col items-center relative z-10 w-full">
                        <motion.div
                            initial={{ scale: 0.8, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            transition={{ delay: index * 0.2, duration: 0.5 }}
                            className={`w-12 h-12 rounded-full flex items-center justify-center mb-3 ${step.color} shadow-lg ring-4 ring-gray-900`}
                        >
                            <step.icon className="w-6 h-6" />
                        </motion.div>
                        <div className="text-center">
                            <p className="font-bold text-sm text-gray-200">{step.label}</p>
                            <p className="text-xs text-gray-400 mt-1">{step.description}</p>
                        </div>

                        {index < steps.length - 1 && (
                            <div className="md:hidden my-2 rotate-90">
                                <ArrowRight className="w-4 h-4 text-gray-600" />
                            </div>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
};
