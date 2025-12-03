import React from 'react';
import { motion } from 'framer-motion';
import { User, Calendar, ClipboardList, CheckCircle2, ArrowRight } from 'lucide-react';

export const WorkflowVisualizer = () => {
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
            description: "Chooses what they need",
            color: "bg-blue-100 text-blue-600"
        },
        {
            icon: ClipboardList,
            label: "Intake Form",
            description: "Answers your questions",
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
        <div className="w-full p-6 bg-white rounded-xl border border-slate-200 shadow-sm mb-6">
            <div className="mb-6">
                <h3 className="text-lg font-semibold text-slate-900">Workflow Preview</h3>
                <p className="text-sm text-slate-500">This is how your customers will experience the booking flow.</p>
            </div>

            <div className="relative flex flex-col md:flex-row items-center justify-between gap-4 md:gap-0">
                {/* Connecting Line (Desktop) */}
                <div className="hidden md:block absolute top-1/2 left-0 w-full h-0.5 bg-slate-100 -z-10 -translate-y-1/2" />

                {steps.map((step, index) => (
                    <div key={index} className="flex flex-col items-center relative z-10">
                        <motion.div
                            initial={{ scale: 0.8, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            transition={{ delay: index * 0.2, duration: 0.5 }}
                            className={`w-12 h-12 rounded-full flex items-center justify-center mb-3 ${step.color} shadow-sm border-2 border-white`}
                        >
                            <step.icon className="w-6 h-6" />
                        </motion.div>
                        <div className="text-center">
                            <p className="font-medium text-sm text-slate-900">{step.label}</p>
                            <p className="text-xs text-slate-500">{step.description}</p>
                        </div>

                        {index < steps.length - 1 && (
                            <div className="md:hidden my-2">
                                <ArrowRight className="w-4 h-4 text-slate-300" />
                            </div>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
};
