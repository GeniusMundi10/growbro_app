"use client";

import Sidebar from "@/components/sidebar";
import { Toaster } from "@/components/ui/sonner";
import { UserProvider, useUser } from "@/context/UserContext";
import { usePathname, useRouter } from "next/navigation";
import TrialExpiredLockScreen from "@/components/TrialExpiredLockScreen";
import { useEffect, useState } from "react";
import type React from "react";

function MainLayoutInner({ children }: { children: React.ReactNode }) {
  const { user, loading, isTrialExpired } = useUser();
  const pathname = usePathname();
  const router = useRouter();
  const locked = isTrialExpired(user);
  const [sidebarExpanded, setSidebarExpanded] = useState(
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );

  useEffect(() => {
    if (!loading && locked && pathname !== "/billing/pricing-plans") {
      router.replace("/billing/pricing-plans");
    }
  }, [loading, locked, pathname, router]);

  // Always render children on /billing/pricing-plans, even if locked
  return (
    <div className="flex min-h-screen flex-col">
      <div className="flex flex-1">
        <Sidebar locked={locked} onExpandedChange={setSidebarExpanded} />
        <main 
          className="flex-1 overflow-auto transition-all duration-300 bg-gray-50 dark:bg-black/40"
          style={{ 
            marginLeft: typeof window !== 'undefined' && window.innerWidth >= 768 
              ? (sidebarExpanded ? '280px' : '70px')
              : '70px'
          }}
        >
          {children}
        </main>
      </div>
      <footer 
        className="py-4 px-6 border-t border-gray-200 dark:border-gray-800 bg-white dark:bg-black/40 transition-all duration-300"
        style={{ 
          marginLeft: typeof window !== 'undefined' && window.innerWidth >= 768 
            ? (sidebarExpanded ? '280px' : '70px')
            : '70px'
        }}
      >
        <div className="flex items-center justify-center gap-4 text-sm text-gray-600 dark:text-gray-400">
          <a 
            href="https://www.growbro.ai/privacy-policy" 
            target="_blank" 
            rel="noopener noreferrer"
            className="hover:text-gray-900 dark:hover:text-gray-200 transition-colors"
          >
            Privacy Policy
          </a>
          <span>•</span>
          <a 
            href="https://www.growbro.ai/terms-of-service" 
            target="_blank" 
            rel="noopener noreferrer"
            className="hover:text-gray-900 dark:hover:text-gray-200 transition-colors"
          >
            Terms of Service
          </a>
        </div>
      </footer>
      <Toaster position="top-right" richColors expand closeButton />
    </div>
  );
}

export default function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <UserProvider>
      <div className="min-h-screen bg-background font-sans antialiased">
        <MainLayoutInner>{children}</MainLayoutInner>
      </div>
    </UserProvider>
  );
}
