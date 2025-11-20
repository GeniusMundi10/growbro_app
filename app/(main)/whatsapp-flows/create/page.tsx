"use client";

import React, { Suspense } from "react";
import { FlowBuilder } from "@/components/flow-builder/FlowBuilder";
import { Skeleton } from "@/components/ui/skeleton";

// Force dynamic rendering
export const dynamic = 'force-dynamic';

export default function CreateFlowPage() {
    return (
        <Suspense fallback={<div className="p-8"><Skeleton className="h-[600px] w-full" /></div>}>
            <FlowBuilder />
        </Suspense>
    );
}
