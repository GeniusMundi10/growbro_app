import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { User, Calendar, ClipboardList, CheckCircle2 } from 'lucide-react';
import { BookingConfig } from '@/app/(main)/settings/booking/types';

interface WorkflowVisualizerProps {
    config?: BookingConfig;
}

export const WorkflowVisualizer = ({ config }: WorkflowVisualizerProps) => {
    const serviceCount = config?.services?.length || 0;
    const formCount = config?.forms?.length || 0;
    const [activeStep, setActiveStep] = useState(0);

    const steps = [
        {
            icon: User,
            label: "Customer",
            description: "Starts interaction",
            color: "bg-gray-800 text-gray-400",
            activeColor: "bg-blue-600 text-white"
        },
        {
            icon: Calendar,
            label: "Select Service",
            description: serviceCount > 0 ? `Chooses from ${serviceCount} services` : "Chooses a service",
            color: "bg-gray-800 text-gray-400",
            activeColor: "bg-purple-600 text-white"
        },
        {
            icon: ClipboardList,
            label: "Intake Form",
            description: formCount > 0 ? `Answers ${formCount} questions` : "Provides basic details",
            color: "bg-gray-800 text-gray-400",
            activeColor: "bg-indigo-600 text-white"
        },
        {
            icon: CheckCircle2,
            label: "Confirmation",
            description: "Booking is secured",
            color: "bg-gray-800 text-gray-400",
            activeColor: "bg-green-500 text-white"
        }
    ];

    useEffect(() => {
        const timer = setInterval(() => {
            setActiveStep((prev) => (prev + 1) % (steps.length + 1)); // +1 for a pause at the end
        }, 1200);
        return () => clearInterval(timer);
    }, [steps.length]);

    return (
        <div className="w-full flex justify-center py-6">
            <div className="relative space-y-8 max-w-[240px]">
                {/* Background Line */}
                <div className="absolute left-[19px] top-4 bottom-8 w-1 bg-gray-800 rounded-full -z-20" />

                {/* Progress Line */}
                <motion.div
                    className="absolute left-[19px] top-4 w-1 bg-gradient-to-b from-blue-500 via-purple-500 to-green-500 -z-10 rounded-full origin-top"
                    initial={{ height: "0%" }}
                    animate={{
                        height: `${Math.min(activeStep, steps.length - 1) * 33}%`
                    }}
                    transition={{ duration: 0.5, ease: "easeInOut" }}
                />

                {steps.map((step, index) => {
                    const isActive = index <= activeStep && activeStep < steps.length;
                    const isCurrent = index === activeStep;

                    return (
                        <div key={index} className="relative z-10 flex items-center gap-5">
                            {/* Icon Node */}
                            <div className="relative">
                                {/* Ripple Effect for Current Step */}
                                {isCurrent && (
                                    <motion.div
                                        className={`absolute inset-0 rounded-xl ${step.activeColor} opacity-50`}
                                        initial={{ scale: 1, opacity: 0.8 }}
                                        animate={{ scale: 1.8, opacity: 0 }}
                                        transition={{ duration: 1, repeat: Infinity }}
                                    />
                                )}

                                <motion.div
                                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-xl ring-4 ring-gray-950 z-20 transition-all duration-500 ${isActive ? step.activeColor : step.color}`}
                                    animate={{
                                        scale: isActive ? 1.1 : 1,
                                    }}
                                >
                                    <step.icon className="w-5 h-5" />
                                </motion.div>
                            </div>

                            {/* Text */}
                            <motion.div
                                className="flex-1"
                                animate={{ opacity: isActive ? 1 : 0.4 }}
                            >
                                <p className={`font-bold text-sm leading-none tracking-wide transition-colors duration-300 ${isActive ? "text-white" : "text-gray-500"}`}>
                                    {step.label}
                                </p>
                                <p className={`text-[11px] mt-1.5 font-medium leading-tight transition-colors duration-300 ${isActive ? "text-gray-300" : "text-gray-600"}`}>
                                    {step.description}
                                </p>
                            </motion.div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};
