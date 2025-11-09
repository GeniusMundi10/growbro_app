"use client";

import { useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";

function CallbackHandler() {
  const searchParams = useSearchParams();

  useEffect(() => {
    const status = searchParams.get("status");
    const error = searchParams.get("error");

    if (window.opener) {
      if (status === "gsheets_connected") {
        window.opener.postMessage({ status: "gsheets_connected" }, window.location.origin);
      } else if (error) {
        window.opener.postMessage({ status: "gsheets_error", error }, window.location.origin);
      }
      window.close();
    } else {
      if (status === "gsheets_connected") {
        window.location.href = "/integrations?status=gsheets_connected";
      } else {
        window.location.href = "/integrations?error=" + (error || "gsheets_unknown");
      }
    }
  }, [searchParams]);

  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900 mx-auto" />
        <p className="mt-4 text-gray-600">Completing connection...</p>
      </div>
    </div>
  );
}

export default function GoogleSheetsCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900 mx-auto" />
            <p className="mt-4 text-gray-600">Loading...</p>
          </div>
        </div>
      }
    >
      <CallbackHandler />
    </Suspense>
  );
}
