"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useUser } from "@/context/UserContext";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  Trash2,
  ExternalLink,
  Settings,
  Calendar,
  FileSpreadsheet,
  Loader2,
  Sheet,
  ListChecks,
  Sparkles,
  ArrowRight,
  Zap,
  Info,
  Link2,
} from "lucide-react";
import { siHubspot, siWhatsapp } from "simple-icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { toast } from "sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Shimmer } from "@/components/ui/shimmer";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Label as ShadLabel } from "@/components/ui/label";
import { cn } from "@/lib/utils";

declare global {
  interface Window {
    gapi?: any;
    google?: any;
  }
}

// WhatsApp OAuth redirect URI - MUST be a public, non-redirecting URL
// This avoids auth or slash normalization during Meta's code binding step
const WA_REDIRECT_URI = "https://crm.growbro.ai/wa-es-redirect";
const GOOGLE_PICKER_API_KEY = process.env.NEXT_PUBLIC_GOOGLE_PICKER_API_KEY;

export default function IntegrationsForm() {
  const { user } = useUser();
  const router = useRouter();
  const [hubspotConnected, setHubspotConnected] = useState<boolean>(false);
  const [hubspotInfo, setHubspotInfo] = useState<any>(null);
  const [hubspotList, setHubspotList] = useState<Array<any>>([]);
  const [whatsappConnected, setWhatsappConnected] = useState<boolean>(false);
  const [whatsappInfo, setWhatsappInfo] = useState<any>(null);
  const [waList, setWaList] = useState<Array<any>>([]);
  const [selectedAiId, setSelectedAiId] = useState<string | null>(null);
  const [hubspotAiId, setHubspotAiId] = useState<string | null>(null);
  const [googleCalendarConnected, setGoogleCalendarConnected] = useState<boolean>(false);
  const [googleCalendarInfo, setGoogleCalendarInfo] = useState<any>(null);
  const [googleCalendarAiId, setGoogleCalendarAiId] = useState<string | null>(null);
  const [googleSheetsConnected, setGoogleSheetsConnected] = useState<boolean>(false);
  const [googleSheetsInfo, setGoogleSheetsInfo] = useState<any>(null);
  const [googleSheetsAiId, setGoogleSheetsAiId] = useState<string | null>(null);
  const [googleSheetsConnecting, setGoogleSheetsConnecting] = useState<boolean>(false);
  const [googleSheetsSelectionOpen, setGoogleSheetsSelectionOpen] = useState(false);
  const [googleSheetsLoadingOptions, setGoogleSheetsLoadingOptions] = useState(false);
  const [worksheetOptions, setWorksheetOptions] = useState<Array<{ id: string; title: string; index: number }>>([]);
  const [selectedSpreadsheetId, setSelectedSpreadsheetId] = useState<string | null>(null);
  const [selectedSpreadsheetName, setSelectedSpreadsheetName] = useState<string | null>(null);
  const [selectedSpreadsheetUrl, setSelectedSpreadsheetUrl] = useState<string | null>(null);
  const [selectedWorksheetId, setSelectedWorksheetId] = useState<string | null>(null);
  const [selectionSubmitting, setSelectionSubmitting] = useState(false);
  const [selectionError, setSelectionError] = useState<string | null>(null);
  const [createNewSheet, setCreateNewSheet] = useState(false);
  const [pickerScriptsReady, setPickerScriptsReady] = useState(false);
  const [pickerLaunching, setPickerLaunching] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerError, setPickerError] = useState<string | null>(null);
  const [aiList, setAiList] = useState<Array<any>>([]);
  const [loading, setLoading] = useState(true);
  const [testTo, setTestTo] = useState("");
  const [testMsg, setTestMsg] = useState("Hello from GrowBro test");
  const [testSending, setTestSending] = useState(false);
  const [whatsappConnecting, setWhatsappConnecting] = useState(false);
  const fbReadyRef = useRef(false);
  const waSessionDataRef = useRef<{ waba_id?: string; phone_number_id?: string } | null>(null);
  const processingCodeRef = useRef(false);

  // Official brand icons using simple-icons
  const BrandIcon = ({ icon, className = "h-5 w-5" }: { icon: { path: string; hex: string; title: string }, className?: string }) => (
    <svg className={className} viewBox="0 0 24 24" role="img" aria-label={icon.title} xmlns="http://www.w3.org/2000/svg">
      <title>{icon.title}</title>
      <path d={icon.path} fill={`#${icon.hex}`} />
    </svg>
  );

  // Load connection status from backend
  useEffect(() => {
    const checkStatus = async () => {
      setLoading(true);
      try {
        // We will refresh once more below after we compute defaultAi
        const res = await fetch("/api/hubspot/status");
        const data = await res.json();
        setHubspotConnected(!!data.connected);
        setHubspotInfo(data.info || null);
        // Fetch list of all HubSpot integrations
        const listRes = await fetch("/api/hubspot/list");
        const listData = await listRes.json();
        const hubspotItems = Array.isArray(listData?.items) ? listData.items : [];
        setHubspotList(hubspotItems);
      } catch {
        setHubspotConnected(false);
        setHubspotInfo(null);
        setHubspotList([]);
      }
      try {
        // Check Google Calendar status
        const gcalRes = await fetch("/api/google-calendar/status");
        const gcalData = await gcalRes.json();
        setGoogleCalendarConnected(!!gcalData.connected);
        setGoogleCalendarInfo(gcalData.info || null);
      } catch {
        setGoogleCalendarConnected(false);
        setGoogleCalendarInfo(null);
      }
      try {
        const gsheetsRes = await fetch("/api/google-sheets/status");
        const gsheetsData = await gsheetsRes.json();
        setGoogleSheetsConnected(!!gsheetsData.connected);
        setGoogleSheetsInfo(gsheetsData.info || null);
      } catch {
        setGoogleSheetsConnected(false);
        setGoogleSheetsInfo(null);
      }
      try {
        const res = await fetch("/api/whatsapp/status");
        const data = await res.json();
        setWhatsappConnected(!!data.connected);
        setWhatsappInfo(data.info || null);
        // Fetch list of all WhatsApp integrations
        const listRes = await fetch("/api/whatsapp/list");
        const listData = await listRes.json();
        const items = Array.isArray(listData?.items) ? listData.items : [];
        setWaList(items);
        // Fetch AI list for pre-connect selection
        const aiRes = await fetch("/api/ai/list");
        const aiData = await aiRes.json();
        const ais = Array.isArray(aiData?.items) ? aiData.items : [];
        setAiList(ais);
        // Default selection: if connected use that ai_id; else first AI in list
        const defaultAi = (data?.info?.ai_id as string | undefined)
          || (items[0]?.ai_id as string | undefined)
          || (ais[0]?.ai_id as string | undefined)
          || null;
        setSelectedAiId(defaultAi);
        setHubspotAiId(defaultAi);
        setGoogleCalendarAiId(defaultAi);
        setGoogleSheetsAiId(defaultAi);
        // Now that we know the default AI, refresh HubSpot status for it if available
        try {
          const st = await fetch(`/api/hubspot/status${defaultAi ? `?ai_id=${encodeURIComponent(defaultAi)}` : ""}`).then(r => r.json());
          setHubspotConnected(!!st.connected);
          setHubspotInfo(st.info || null);
        } catch { }
        // Refresh Google Calendar status for default AI
        try {
          const gcalSt = await fetch(`/api/google-calendar/status${defaultAi ? `?ai_id=${encodeURIComponent(defaultAi)}` : ""}`).then(r => r.json());
          setGoogleCalendarConnected(!!gcalSt.connected);
          setGoogleCalendarInfo(gcalSt.info || null);
        } catch { }
        try {
          const gsheetsSt = await fetch(`/api/google-sheets/status${defaultAi ? `?ai_id=${encodeURIComponent(defaultAi)}` : ""}`).then(r => r.json());
          setGoogleSheetsConnected(!!gsheetsSt.connected);
          setGoogleSheetsInfo(gsheetsSt.info || null);
        } catch { }
      } catch {
        setWhatsappConnected(false);
        setWhatsappInfo(null);
        setWaList([]);
        setAiList([]);
        setSelectedAiId(null);
        setHubspotAiId(null);
        setGoogleCalendarAiId(null);
        setGoogleSheetsAiId(null);
      }
      setLoading(false);
    };
    checkStatus();

    // Show toast if redirected after connect
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("status") === "connected") {
        toast.success("HubSpot connected!");
        window.history.replaceState({}, document.title, window.location.pathname);
      } else if (params.get("status") === "gcal_connected") {
        toast.success("Google Calendar connected!");
        window.history.replaceState({}, document.title, window.location.pathname);
      } else if (params.get("status") === "gsheets_connected") {
        toast.success("Google Sheets connected!");
        window.history.replaceState({}, document.title, window.location.pathname);
        setGoogleSheetsSelectionOpen(true);
      } else if (params.get("error")?.startsWith("gcal_")) {
        toast.error("Failed to connect Google Calendar");
        window.history.replaceState({}, document.title, window.location.pathname);
      } else if (params.get("error")?.startsWith("gsheets_")) {
        toast.error("Failed to connect Google Sheets");
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    }
  }, []);

  // Re-check HubSpot connection when the HubSpot AI selection changes
  useEffect(() => {
    (async () => {
      try {
        const st = await fetch(`/api/hubspot/status${hubspotAiId ? `?ai_id=${encodeURIComponent(hubspotAiId)}` : ""}`).then(r => r.json());
        setHubspotConnected(!!st.connected);
        setHubspotInfo(st.info || null);
      } catch { }
    })();
  }, [hubspotAiId]);

  // Re-check Google Calendar connection when AI selection changes
  useEffect(() => {
    (async () => {
      try {
        const st = await fetch(`/api/google-calendar/status${googleCalendarAiId ? `?ai_id=${encodeURIComponent(googleCalendarAiId)}` : ""}`).then(r => r.json());
        setGoogleCalendarConnected(!!st.connected);
        setGoogleCalendarInfo(st.info || null);
      } catch { }
    })();
  }, [googleCalendarAiId]);

  // Re-check Google Sheets connection when AI selection changes
  useEffect(() => {
    (async () => {
      try {
        const st = await fetch(`/api/google-sheets/status${googleSheetsAiId ? `?ai_id=${encodeURIComponent(googleSheetsAiId)}` : ""}`).then(r => r.json());
        setGoogleSheetsConnected(!!st.connected);
        setGoogleSheetsInfo(st.info || null);
      } catch { }
    })();
  }, [googleSheetsAiId]);

  // Re-check WhatsApp connection when AI selection changes
  useEffect(() => {
    (async () => {
      try {
        const st = await fetch(`/api/whatsapp/status${selectedAiId ? `?ai_id=${encodeURIComponent(selectedAiId)}` : ""}`).then(r => r.json());
        setWhatsappConnected(!!st.connected);
        setWhatsappInfo(st.info || null);
      } catch { }
    })();
  }, [selectedAiId]);

  const handleConnectHubspot = async () => {
    try {
      const qs = hubspotAiId ? `?ai_id=${encodeURIComponent(hubspotAiId)}` : "";
      const popup = window.open(
        `/api/hubspot/oauth-url${qs}`,
        "hubspot-oauth",
        "width=600,height=700"
      );
      if (!popup) {
        toast.error("Popup blocked. Please allow popups and try again.");
        return;
      }
      // Listen for postMessage from popup
      const listener = async (event: MessageEvent) => {
        if (event.origin !== window.location.origin) return;
        if (event.data.status === "connected") {
          setHubspotConnected(true);
          toast.success("HubSpot connected!");
          window.removeEventListener("message", listener);
          // Refresh status and list for this AI specifically
          try {
            const st = await fetch(`/api/hubspot/status${hubspotAiId ? `?ai_id=${encodeURIComponent(hubspotAiId)}` : ""}`).then(r => r.json());
            setHubspotConnected(!!st.connected);
            setHubspotInfo(st.info || null);
            const listRes = await fetch("/api/hubspot/list");
            const listData = await listRes.json();
            setHubspotList(Array.isArray(listData?.items) ? listData.items : []);
          } catch { }
        }
      };
      window.addEventListener("message", listener);
    } catch (e) {
      console.error(e);
      toast.error("Unable to initiate HubSpot connection");
    }
  };


  const handleDisconnectHubspot = async () => {
    try {
      const res = await fetch("/api/hubspot/disconnect", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ai_id: hubspotAiId || null }) });
      const data = await res.json();
      if (data.success) {
        setHubspotConnected(false);
        setHubspotInfo(null);
        toast.success("HubSpot disconnected");
        // Refresh list
        const listRes = await fetch("/api/hubspot/list");
        const listData = await listRes.json();
        const items = Array.isArray(listData?.items) ? listData.items : [];
        setHubspotList(items);
        // Select next available AI
        setHubspotAiId(items[0]?.ai_id || aiList[0]?.ai_id || null);
      } else {
        toast.error(data.error || "Failed to disconnect HubSpot");
      }
    } catch (e) {
      toast.error("Failed to disconnect HubSpot");
    }
  };

  const handleConnectGoogleCalendar = async () => {
    try {
      const qs = googleCalendarAiId ? `?ai_id=${encodeURIComponent(googleCalendarAiId)}` : "";
      const popup = window.open(
        `/api/google-calendar/oauth-url${qs}`,
        "google-calendar-oauth",
        "width=600,height=700"
      );
      if (!popup) {
        toast.error("Popup blocked. Please allow popups and try again.");
        return;
      }
      // Listen for postMessage from popup
      const listener = async (event: MessageEvent) => {
        if (event.origin !== window.location.origin) return;
        if (event.data.status === "gcal_connected") {
          setGoogleCalendarConnected(true);
          toast.success("Google Calendar connected!");
          window.removeEventListener("message", listener);
          // Refresh status for this AI specifically
          try {
            const st = await fetch(`/api/google-calendar/status${googleCalendarAiId ? `?ai_id=${encodeURIComponent(googleCalendarAiId)}` : ""}`).then(r => r.json());
            setGoogleCalendarConnected(!!st.connected);
            setGoogleCalendarInfo(st.info || null);
          } catch { }
        }
      };
      window.addEventListener("message", listener);
    } catch (e) {
      console.error(e);
      toast.error("Unable to initiate Google Calendar connection");
    }
  };

  const handleDisconnectGoogleCalendar = async () => {
    try {
      const res = await fetch("/api/google-calendar/disconnect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ai_id: googleCalendarAiId || null })
      });
      const data = await res.json();
      if (data.success) {
        setGoogleCalendarConnected(false);
        setGoogleCalendarInfo(null);
        toast.success("Google Calendar disconnected");
      } else {
        toast.error(data.error || "Failed to disconnect Google Calendar");
      }
    } catch (e) {
      toast.error("Failed to disconnect Google Calendar");
    }
  };

  const handleConnectGoogleSheets = async () => {
    try {
      if (!googleSheetsAiId) {
        toast.error("Select an AI to connect Google Sheets");
        return;
      }
      setGoogleSheetsConnecting(true);

      const popup = window.open(
        `/api/google-sheets/oauth-url?ai_id=${encodeURIComponent(googleSheetsAiId)}`,
        "google-sheets-oauth",
        "width=600,height=700"
      );

      if (!popup) {
        setGoogleSheetsConnecting(false);
        toast.error("Popup blocked. Please allow popups and try again.");
        return;
      }

      const listener = async (event: MessageEvent) => {
        if (event.origin !== window.location.origin) return;

        if (event.data.status === "gsheets_connected") {
          window.removeEventListener("message", listener);
          setGoogleSheetsConnecting(false);
          toast.success("Google Sheets connected!");
          try {
            const st = await fetch(`/api/google-sheets/status${googleSheetsAiId ? `?ai_id=${encodeURIComponent(googleSheetsAiId)}` : ""}`).then(r => r.json());
            setGoogleSheetsConnected(!!st.connected);
            setGoogleSheetsInfo(st.info || null);
          } catch { }
        } else if (event.data.status === "gsheets_error") {
          window.removeEventListener("message", listener);
          setGoogleSheetsConnecting(false);
          toast.error("Failed to connect Google Sheets");
        }
      };

      window.addEventListener("message", listener);
    } catch (e) {
      console.error(e);
      setGoogleSheetsConnecting(false);
      toast.error("Unable to initiate Google Sheets connection");
    }
  };

  const handleDisconnectGoogleSheets = async () => {
    try {
      if (!googleSheetsAiId) {
        toast.error("Select an AI to disconnect");
        return;
      }

      const res = await fetch("/api/google-sheets/disconnect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ai_id: googleSheetsAiId })
      });
      const data = await res.json();

      if (data.success) {
        setGoogleSheetsConnected(false);
        setGoogleSheetsInfo(null);
        toast.success("Google Sheets disconnected");
      } else {
        toast.error(data.error || "Failed to disconnect Google Sheets");
      }
    } catch (e) {
      toast.error("Failed to disconnect Google Sheets");
    }
  };

  const refreshGoogleSheetsStatus = async (aiId: string | null) => {
    if (!aiId) return;
    try {
      const st = await fetch(`/api/google-sheets/status?ai_id=${encodeURIComponent(aiId)}`).then((r) => r.json());
      setGoogleSheetsConnected(!!st.connected);
      setGoogleSheetsInfo(st.info || null);
    } catch {
      setGoogleSheetsConnected(false);
      setGoogleSheetsInfo(null);
    }
  };

  const loadWorksheetOptions = useCallback(async (aiId: string | null, spreadsheetId: string | null) => {
    if (!aiId || !spreadsheetId) {
      setWorksheetOptions([]);
      return;
    }
    setGoogleSheetsLoadingOptions(true);
    setSelectionError(null);
    try {
      const res = await fetch(
        `/api/google-sheets/list-worksheets?ai_id=${encodeURIComponent(aiId)}&spreadsheet_id=${encodeURIComponent(spreadsheetId)}`
      );
      if (!res.ok) {
        throw new Error((await res.json())?.error || "Failed to load worksheets");
      }
      const data = await res.json();
      const items = Array.isArray(data?.items)
        ? data.items.map((item: any) => ({
          id: item.id,
          title: item.title,
          index: item.index,
        }))
        : [];
      setWorksheetOptions(items);
      return items;
    } catch (err: any) {
      console.error("Failed to load worksheets", err);
      setSelectionError(err?.message || "Unable to load worksheets");
      setWorksheetOptions([]);
    } finally {
      setGoogleSheetsLoadingOptions(false);
    }
  }, []);

  const loadPickerScripts = useCallback(() => {
    if (typeof window === "undefined" || pickerScriptsReady) return;
    const ensurePickerReady = () => {
      if (window.gapi) {
        window.gapi.load("picker", () => setPickerScriptsReady(true));
      }
    };

    if (window.gapi) {
      ensurePickerReady();
      return;
    }

    const existing = document.getElementById("google-api-script");
    if (existing) {
      existing.addEventListener("load", () => ensurePickerReady(), { once: true });
      return;
    }

    const script = document.createElement("script");
    script.id = "google-api-script";
    script.src = "https://apis.google.com/js/api.js";
    script.async = true;
    script.onload = () => ensurePickerReady();
    script.onerror = () => setPickerError("Failed to load Google Picker libraries");
    document.body.appendChild(script);
  }, [pickerScriptsReady]);

  useEffect(() => {
    loadPickerScripts();
  }, [loadPickerScripts]);

  const fetchPickerAccessToken = useCallback(async () => {
    if (!googleSheetsAiId) {
      throw new Error("Select an AI to connect Google Sheets");
    }
    const res = await fetch(`/api/google-sheets/picker-token?ai_id=${encodeURIComponent(googleSheetsAiId)}`);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body?.error || "Failed to fetch Google Picker token");
    }
    const data = await res.json();
    if (!data?.access_token) {
      throw new Error("Google Picker token missing from server");
    }
    return data.access_token as string;
  }, [googleSheetsAiId]);

  const handlePickerSelection = useCallback(
    (doc: any) => {
      console.log("=== handlePickerSelection called ===");
      console.log("Raw doc object:", JSON.stringify(doc, null, 2));

      if (!doc) {
        console.warn("No document provided to handlePickerSelection");
        return;
      }

      const googleObj = window.google;
      console.log("Google Picker constants available:", {
        hasGoogle: !!googleObj,
        hasPicker: !!googleObj?.picker,
        hasDocument: !!googleObj?.picker?.Document
      });

      // Try multiple methods to extract document data
      let docId = null;
      let docName = null;
      let docUrl = null;

      // Method 1: Using Google Picker constants
      if (googleObj?.picker?.Document) {
        docId = doc[googleObj.picker.Document.ID];
        docName = doc[googleObj.picker.Document.NAME];
        docUrl = doc[googleObj.picker.Document.URL];
        console.log("Method 1 (constants):", { docId, docName, docUrl });
      }

      // Method 2: Direct property access (fallback)
      if (!docId) docId = doc.id;
      if (!docName) docName = doc.name || doc.title;
      if (!docUrl) docUrl = doc.url;
      console.log("After fallback:", { docId, docName, docUrl });

      // Method 3: Construct URL from ID if not available
      if (!docUrl && docId) {
        docUrl = `https://docs.google.com/spreadsheets/d/${docId}`;
        console.log("Constructed URL from ID:", docUrl);
      }

      if (!docId) {
        console.error("Failed to extract document ID from picker response");
        toast.error("Failed to get spreadsheet information");
        return;
      }

      console.log("Final extracted data:", { docId, docName, docUrl });

      // Update state
      setCreateNewSheet(false);
      setSelectedSpreadsheetId(docId);
      setSelectedSpreadsheetName(docName || "Untitled spreadsheet");
      setSelectedSpreadsheetUrl(docUrl);
      setSelectedWorksheetId(null);
      setWorksheetOptions([]);

      console.log("State updated, loading worksheets...");
      toast.success(`Selected: ${docName || "Untitled spreadsheet"}`);

      if (googleSheetsAiId && docId) {
        loadWorksheetOptions(googleSheetsAiId, docId);
      }
    },
    [googleSheetsAiId, loadWorksheetOptions]
  );

  const launchPicker = useCallback(async () => {
    if (!googleSheetsAiId) {
      toast.error("Select an AI first");
      return;
    }
    if (!GOOGLE_PICKER_API_KEY) {
      toast.error("Missing Google Picker API key");
      return;
    }
    if (typeof window === "undefined") return;

    setPickerError(null);

    if (!pickerScriptsReady) {
      setPickerError("Google Picker is still loading. Please try again in a moment.");
      loadPickerScripts();
      return;
    }

    const googleObj = window.google;
    if (!googleObj?.picker) {
      setPickerError("Google Picker is not available yet. Please refresh and try again.");
      return;
    }

    setPickerLaunching(true);
    try {
      const accessToken = await fetchPickerAccessToken();
      const view = new googleObj.picker.DocsView(googleObj.picker.ViewId.SPREADSHEETS)
        .setIncludeFolders(true)
        .setSelectFolderEnabled(false);

      const picker = new googleObj.picker.PickerBuilder()
        .setDeveloperKey(GOOGLE_PICKER_API_KEY)
        .setOAuthToken(accessToken)
        .addView(view)
        .setOrigin(window.location.origin)
        .setCallback((data: any) => {
          try {
            console.log("Picker callback received:", data);
            const action = data?.[googleObj.picker.Response.ACTION];
            if (action === googleObj.picker.Action.PICKED) {
              const docs = data?.[googleObj.picker.Response.DOCUMENTS] || [];
              const doc = docs[0];
              setPickerOpen(false); // Picker is closing
              handlePickerSelection(doc);
            } else if (action === googleObj.picker.Action.CANCEL) {
              console.log("Picker cancelled");
              setPickerOpen(false); // Picker is closing
            }
          } catch (e) {
            console.error("Error in picker callback:", e);
            toast.error("Failed to process selection");
            setPickerOpen(false); // Picker is closing
          }
        })
        .build();

      setPickerOpen(true); // Picker is opening
      picker.setVisible(true);
    } catch (error) {
      console.error("Google Picker error", error);
      const message = error instanceof Error ? error.message : "Failed to launch Google Picker";
      setPickerError(message);
      toast.error(message);
      setPickerOpen(false);
    } finally {
      setPickerLaunching(false);
    }
  }, [fetchPickerAccessToken, googleSheetsAiId, handlePickerSelection, loadPickerScripts, pickerScriptsReady]);

  const openSheetsSelection = async () => {
    if (!googleSheetsAiId) {
      toast.error("Select an AI first");
      return;
    }

    setSelectionError(null);
    setPickerError(null);

    // Only reset state from googleSheetsInfo if dialog is opening fresh (no current selection)
    // This preserves user's picker selection when reopening the dialog
    const hasCurrentSelection = Boolean(selectedSpreadsheetId);
    const hasExisting = Boolean(googleSheetsInfo?.spreadsheet_id);

    if (!hasCurrentSelection) {
      // No pending selection, load from backend info
      setCreateNewSheet(!hasExisting);

      if (hasExisting) {
        const spreadsheetId = googleSheetsInfo?.spreadsheet_id ?? null;
        setSelectedSpreadsheetId(spreadsheetId);
        setSelectedSpreadsheetName(googleSheetsInfo?.spreadsheet_name ?? null);
        setSelectedSpreadsheetUrl(
          spreadsheetId ? `https://docs.google.com/spreadsheets/d/${spreadsheetId}` : null
        );
        setSelectedWorksheetId(googleSheetsInfo?.worksheet_id ?? null);
        if (spreadsheetId) {
          await loadWorksheetOptions(googleSheetsAiId, spreadsheetId);
        } else {
          setWorksheetOptions([]);
        }
      } else {
        setSelectedSpreadsheetId(null);
        setSelectedSpreadsheetName(null);
        setSelectedSpreadsheetUrl(null);
        setSelectedWorksheetId(null);
        setWorksheetOptions([]);
      }
    }
    // If hasCurrentSelection is true, we keep the existing state (user's picker selection)

    setGoogleSheetsSelectionOpen(true);
  };

  const handleSubmitSheetSelection = async () => {
    if (!googleSheetsAiId) {
      toast.error("Select an AI first");
      return;
    }

    if (!createNewSheet) {
      if (!selectedSpreadsheetId) {
        toast.error("Select a spreadsheet");
        return;
      }
      if (!selectedWorksheetId) {
        toast.error("Select a worksheet");
        return;
      }
    }

    setSelectionSubmitting(true);
    setSelectionError(null);
    try {
      const selectedSpreadsheet = selectedSpreadsheetId
        ? {
          id: selectedSpreadsheetId,
          name: selectedSpreadsheetName,
        }
        : null;
      const selectedWorksheet = worksheetOptions.find((w) => w.id === selectedWorksheetId) || null;

      const res = await fetch("/api/google-sheets/select-sheet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ai_id: googleSheetsAiId,
          create_new: createNewSheet,
          spreadsheet_id: selectedSpreadsheet?.id,
          spreadsheet_name: selectedSpreadsheet?.name,
          worksheet_id: selectedWorksheet?.id,
          worksheet_name: selectedWorksheet?.title,
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error || "Failed to save selection");
      }

      toast.success(createNewSheet ? "A new Google Sheet will be provisioned on next sync" : "Google Sheet selection saved");
      setGoogleSheetsSelectionOpen(false);
      await refreshGoogleSheetsStatus(googleSheetsAiId);
    } catch (err: any) {
      console.error("Failed to save sheet selection", err);
      setSelectionError(err?.message || "Unable to save selection");
    } finally {
      setSelectionSubmitting(false);
    }
  };

  // ---- WhatsApp Embedded Signup helpers ----
  const loadFacebookSdk = () => {
    if (typeof window === "undefined") return;
    const w = window as any;
    if (w.FB) {
      fbReadyRef.current = true;
      return;
    }
    // Initialize SDK when ready
    w.fbAsyncInit = function () {
      const appId = process.env.NEXT_PUBLIC_FB_APP_ID as string;
      if (!appId) {
        console.warn("NEXT_PUBLIC_FB_APP_ID is not set");
      }
      console.log('[WA_ES] Initializing FB SDK with appId', appId);
      w.FB?.init({
        appId: appId || "",
        autoLogAppEvents: true,
        xfbml: true,
        version: "v23.0",
      });
      fbReadyRef.current = true;
    };
    // Inject SDK script once
    const id = "facebook-jssdk";
    if (!document.getElementById(id)) {
      const js = document.createElement("script");
      js.id = id;
      js.async = true;
      js.defer = true;
      js.crossOrigin = "anonymous";
      js.src = "https://connect.facebook.net/en_US/sdk.js";
      document.body.appendChild(js);
    }
    // Session logging message event listener (only add once)
    if (!w.__wa_es_listener_added) {
      window.addEventListener("message", (event: MessageEvent) => {
        if (typeof event.origin !== "string" || !event.origin.endsWith("facebook.com")) return;
        let payload: any = null;
        try {
          const raw = (event as any).data;
          payload = typeof raw === 'string' ? JSON.parse(raw) : raw;
        } catch (e) {
          payload = null;
        }
        if (payload?.type === "WA_EMBEDDED_SIGNUP") {
          waSessionDataRef.current = {
            waba_id: payload?.data?.waba_id,
            phone_number_id: payload?.data?.phone_number_id,
          };
          console.debug("[WA_ES] Session data captured", waSessionDataRef.current);
        }
      });
      w.__wa_es_listener_added = true;
    }
  };

  // Load the Facebook SDK once on mount
  useEffect(() => {
    loadFacebookSdk();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleConnectWhatsApp = async () => {
    if (whatsappConnecting) {
      toast.error("WhatsApp connection already in progress...");
      return;
    }

    try {
      setWhatsappConnecting(true);
      const w = window as any;
      const FB = w.FB;
      if (!FB) {
        toast.error("Facebook SDK not loaded yet. Please try again in a moment.");
        return;
      }
      const configId = process.env.NEXT_PUBLIC_FB_EMBEDDED_SIGNUP_CONFIG_ID as string;
      if (!configId) {
        toast.error("Missing NEXT_PUBLIC_FB_EMBEDDED_SIGNUP_CONFIG_ID");
        return;
      }

      console.log('[WA_ES] Starting WhatsApp connection', {
        currentHref: window.location.href,
        configId,
        selectedAiId,
      });

      function fbLoginCallback(response: any) {
        if (response?.authResponse?.code) {
          // Prevent double processing of the same code
          if (processingCodeRef.current) {
            console.log('[WA_ES] Code already being processed, ignoring duplicate callback');
            return;
          }
          processingCodeRef.current = true;
          const code = response.authResponse.code as string;
          // Debug: print the exact code once to help diagnose exchange issues (short-lived, single-use)
          try {
            console.debug('[WA_ES] Received auth code from Meta', { code, length: code?.length });
          } catch { }
          // Use the SAME redirect URI as used in FB.login() for consistency
          const redirectUri = WA_REDIRECT_URI;
          console.log('[WA_ES] About to POST embedded-callback', {
            redirectUri,
            currentHref: window.location.href,
            configId,
            selectedAiId,
            hasCode: !!code,
            codePreview: code?.slice(0, 8),
            codeLen: code?.length,
          });
          const body = {
            code,
            waba_id: waSessionDataRef.current?.waba_id,
            phone_number_id: waSessionDataRef.current?.phone_number_id,
            redirect_uri: redirectUri,
            ai_id: selectedAiId || undefined,
          };
          fetch("/api/whatsapp/embedded-callback", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          })
            .then(async (resp) => {
              const data = await resp.json().catch(() => ({}));
              console.debug('[WA_ES] embedded-callback response', { ok: resp.ok, status: resp.status, data });
              if (!resp.ok || !(data as any)?.success) {
                toast.error((data as any)?.error || "WhatsApp onboarding failed");
                return;
              }
              setWhatsappConnected(true);
              toast.success("WhatsApp connected!");
              // Refresh status + integrations list so UI updates immediately
              try {
                const s = await fetch("/api/whatsapp/status").then(r => r.json());
                setWhatsappConnected(!!s.connected);
                setWhatsappInfo(s.info || null);
                const l = await fetch("/api/whatsapp/list").then(r => r.json());
                const items = Array.isArray(l?.items) ? l.items : [];
                setWaList(items);
                setSelectedAiId((s?.info?.ai_id as string | undefined) || items[0]?.ai_id || null);
              } catch { }
            })
            .catch((e) => {
              console.error(e);
              toast.error("Backend error during WhatsApp onboarding");
            })
            .finally(() => {
              processingCodeRef.current = false;
              setWhatsappConnecting(false);
            });
        } else {
          toast.error("WhatsApp signup was cancelled or failed.");
          processingCodeRef.current = false;
          setWhatsappConnecting(false);
        }
      }

      FB.login(fbLoginCallback, {
        config_id: configId,
        response_type: "code",
        override_default_response_type: true,
        redirect_uri: WA_REDIRECT_URI,
        extras: { setup: {}, sessionInfoVersion: "3" },
      });
    } catch (e) {
      console.error(e);
      toast.error("Unable to initiate WhatsApp connection");
      setWhatsappConnecting(false);
    }
  };

  const handleDisconnectWhatsApp = async () => {
    try {
      const res = await fetch("/api/whatsapp/disconnect", { method: "POST" });
      const data = await res.json();
      if (data.success) {
        setWhatsappConnected(false);
        setWhatsappInfo(null);
        toast.success("WhatsApp disconnected");
      } else {
        toast.error(data.error || "Failed to disconnect WhatsApp");
      }
    } catch (e) {
      toast.error("Failed to disconnect WhatsApp");
    }
  };

  const handleTestSend = async () => {
    if (!testTo || !testMsg) {
      toast.error("Enter recipient number and message");
      return;
    }
    if (!selectedAiId) {
      toast.error("No AI selected or found for this WhatsApp integration");
      return;
    }
    try {
      setTestSending(true);
      const resp = await fetch("/api/whatsapp/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to_number: testTo, message: testMsg, ai_id: selectedAiId })
      });
      const data = await resp.json();
      if (!resp.ok || !data?.success) {
        toast.error(data?.error || "Test send failed");
        return;
      }
      toast.success("Test message sent");
    } catch (e) {
      toast.error("Failed to send test message");
    } finally {
      setTestSending(false);
    }
  };

  if (loading) {
    return (
      <section className="w-full max-w-4xl">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i} className="max-w-md w-full shadow-sm border">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Shimmer className="h-5 w-5 rounded" />
                    <Shimmer className="h-5 w-28" />
                  </div>
                  <Shimmer className="h-5 w-16 rounded-full" />
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {Array.from({ length: 4 }).map((__, j) => (
                  <Shimmer key={j} className="h-4 w-[80%]" />
                ))}
                <div className="grid grid-cols-2 gap-2 pt-2">
                  <Shimmer className="h-9 w-full rounded-md" />
                  <Shimmer className="h-9 w-full rounded-md" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="w-full max-w-7xl">
      <motion.div
        className="grid gap-6 md:grid-cols-2 xl:grid-cols-2"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.4, staggerChildren: 0.1 }}
      >
        {/* HubSpot Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
        >
          <Card className="group hover:shadow-xl transition-all duration-300 border border-gray-200/60 dark:border-gray-700/60 bg-white dark:bg-gray-900 backdrop-blur-sm flex flex-col h-full overflow-hidden">
            <CardHeader className="space-y-0 pb-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-gradient-to-br from-orange-50 to-orange-100 dark:from-orange-900/30 dark:to-orange-800/30 ring-1 ring-orange-200/50 dark:ring-orange-700/50">
                    <BrandIcon icon={siHubspot} className="h-6 w-6" />
                  </div>
                  <div>
                    <CardTitle className="text-xl font-semibold text-gray-900 dark:text-white">HubSpot</CardTitle>
                    <p className="text-xs text-muted-foreground mt-0.5">CRM Integration</p>
                  </div>
                </div>
                <Badge
                  variant={hubspotConnected ? "default" : "secondary"}
                  className={hubspotConnected ? "bg-emerald-500 hover:bg-emerald-600 text-white shadow-sm" : "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400"}
                >
                  {hubspotConnected && <CheckCircle2 className="h-3 w-3 mr-1" />}
                  {hubspotConnected ? "Connected" : "Not connected"}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4 flex-1">
              <p className="text-sm text-muted-foreground leading-relaxed">
                {hubspotConnected
                  ? `Connected${hubspotInfo?.portal_id ? ` to portal ${hubspotInfo.portal_id}` : ""}.`
                  : "Sync leads you capture in GrowBro directly into your HubSpot CRM."}
              </p>
              <div className="space-y-4">
                {/* AI Selection Dropdown - Always show to allow connecting multiple AIs */}
                {aiList.length > 0 && (
                  <div className="space-y-2">
                    <Label className="text-gray-700 dark:text-gray-300">{hubspotConnected ? 'Select AI / HubSpot Portal' : 'Select AI to connect'}</Label>
                    <Select value={hubspotAiId ?? undefined} onValueChange={(v) => setHubspotAiId(v)}>
                      <SelectTrigger className="dark:bg-gray-800 dark:border-gray-700">
                        <SelectValue placeholder="Choose an AI" />
                      </SelectTrigger>
                      <SelectContent>
                        {aiList.map((ai) => {
                          const isConnected = hubspotList.some(item => item.ai_id === ai.ai_id);
                          const connectedItem = hubspotList.find(item => item.ai_id === ai.ai_id);
                          return (
                            <SelectItem key={ai.ai_id} value={ai.ai_id}>
                              {ai.ai_name || 'AI'}{isConnected ? ` — Portal ${connectedItem?.portal_id || 'Connected'}` : ''}
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {/* Show connection details if current AI is connected */}
                {hubspotConnected && hubspotInfo && (
                  <div className="rounded-lg bg-gradient-to-br from-slate-50 to-gray-50 dark:from-gray-800 dark:to-gray-800/80 border border-gray-200/60 dark:border-gray-700/60 p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Status</span>
                      <span className="text-sm font-semibold text-gray-900 dark:text-white">Connected</span>
                    </div>
                    {hubspotInfo?.portal_id && (
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Portal ID</span>
                        <span className="text-sm font-mono font-semibold text-gray-900 dark:text-white">{hubspotInfo.portal_id}</span>
                      </div>
                    )}
                    {hubspotInfo?.ai_name && (
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">AI Name</span>
                        <span className="text-sm font-semibold text-gray-900">{hubspotInfo.ai_name}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Action buttons */}
                {aiList.length > 0 ? (
                  <div className="flex gap-2">
                    {hubspotConnected ? (
                      <>
                        <Button variant="destructive" onClick={handleDisconnectHubspot} size="sm" className="flex-1">
                          Disconnect
                        </Button>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="outline"
                              size="sm"
                              className="flex-1"
                              onClick={() => window.open('https://app.hubspot.com', '_blank')}
                            >
                              <ExternalLink className="h-4 w-4 mr-1.5" />
                              Open HubSpot
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>View your HubSpot portal</TooltipContent>
                        </Tooltip>
                      </>
                    ) : (
                      <Button onClick={handleConnectHubspot} size="sm" disabled={!hubspotAiId} className="flex-1">
                        Connect
                      </Button>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-slate-600">No AIs found. Please create an AI first in your dashboard, then return to connect HubSpot.</p>
                )}

                {/* Info note */}
                {hubspotConnected && (
                  <div className="rounded-md bg-blue-50/50 dark:bg-blue-900/20 border border-blue-200/50 dark:border-blue-700/50 p-3">
                    <p className="text-xs text-blue-700 dark:text-blue-300 leading-relaxed">
                      <span className="font-medium">Note:</span> Leads captured in your AI conversations will automatically sync to HubSpot.
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* WhatsApp Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.2 }}
        >
          <Card className="group hover:shadow-xl transition-all duration-300 border border-gray-200/60 dark:border-gray-700/60 bg-white dark:bg-gray-900 backdrop-blur-sm flex flex-col h-full overflow-hidden">
            <CardHeader className="space-y-0 pb-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-gradient-to-br from-green-50 to-emerald-100 dark:from-green-900/30 dark:to-emerald-800/30 ring-1 ring-green-200/50 dark:ring-green-700/50">
                    <BrandIcon icon={siWhatsapp} className="h-6 w-6" />
                  </div>
                  <div>
                    <CardTitle className="text-xl font-semibold text-gray-900 dark:text-white">WhatsApp</CardTitle>
                    <p className="text-xs text-muted-foreground mt-0.5">Business Messaging</p>
                  </div>
                </div>
                <Badge
                  variant={whatsappConnected ? "default" : "secondary"}
                  className={whatsappConnected ? "bg-emerald-500 hover:bg-emerald-600 text-white shadow-sm" : "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400"}
                >
                  {whatsappConnected && <CheckCircle2 className="h-3 w-3 mr-1" />}
                  {whatsappConnected ? "Connected" : "Not connected"}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4 flex-1">
              <p className="text-sm text-muted-foreground leading-relaxed">
                {whatsappConnected
                  ? `Connected${whatsappInfo?.phone_number ? ` to +${whatsappInfo.phone_number}` : ""}.`
                  : "Connect your WhatsApp Business number via Meta Embedded Signup."}
              </p>
              <div className="space-y-4">
                {/* AI Selection Dropdown - Always show to allow connecting multiple AIs */}
                {aiList.length > 0 && (
                  <div className="space-y-2">
                    <Label className="text-gray-700 dark:text-gray-300">{whatsappConnected ? 'Select AI / WhatsApp number' : 'Select AI to connect'}</Label>
                    <Select value={selectedAiId ?? undefined} onValueChange={(v) => setSelectedAiId(v)}>
                      <SelectTrigger className="dark:bg-gray-800 dark:border-gray-700">
                        <SelectValue placeholder="Choose an AI" />
                      </SelectTrigger>
                      <SelectContent>
                        {aiList.map((ai) => {
                          const isConnected = waList.some(item => item.ai_id === ai.ai_id);
                          const connectedItem = waList.find(item => item.ai_id === ai.ai_id);
                          return (
                            <SelectItem key={ai.ai_id} value={ai.ai_id}>
                              {ai.ai_name || 'AI'}{isConnected ? ` — +${connectedItem?.phone_number || 'Connected'}` : ''}
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {/* Show connection details if current AI is connected */}
                {whatsappConnected && whatsappInfo && (
                  <div className="rounded-lg bg-gradient-to-br from-slate-50 to-gray-50 border border-gray-200/60 p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Status</span>
                      <span className="text-sm font-semibold text-gray-900">{whatsappInfo?.status || "connected"}</span>
                    </div>
                    {whatsappInfo?.phone_number && (
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Phone</span>
                        <span className="text-sm font-mono font-semibold text-gray-900">+{whatsappInfo.phone_number}</span>
                      </div>
                    )}
                    {whatsappInfo?.phone_number_id && (
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Phone ID</span>
                        <span className="text-xs font-mono text-gray-600">{whatsappInfo.phone_number_id}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Test messaging and action buttons */}
                {aiList.length > 0 ? (
                  <>
                    {whatsappConnected && (
                      <>
                        <div className="space-y-2">
                          <Label htmlFor="to">Test send to (E.164)</Label>
                          <Input id="to" placeholder="+15551234567" value={testTo} onChange={(e) => setTestTo(e.target.value)} />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="msg">Message</Label>
                          <Input id="msg" placeholder="Hello from GrowBro" value={testMsg} onChange={(e) => setTestMsg(e.target.value)} />
                        </div>
                      </>
                    )}
                    <div className="flex flex-wrap gap-2">
                      {whatsappConnected ? (
                        <>
                          <Button onClick={handleTestSend} size="sm" disabled={testSending} className="flex-1 min-w-[100px]">
                            Send Test
                          </Button>
                          <Button
                            variant="outline"
                            onClick={() => router.push(`/integrations/whatsapp-settings?ai_id=${encodeURIComponent(selectedAiId || whatsappInfo?.ai_id || '')}`)}
                            size="sm"
                            disabled={!selectedAiId && !whatsappInfo?.ai_id}
                            className="flex-1 min-w-[100px]"
                          >
                            <Settings className="h-4 w-4 mr-1.5" />
                            Settings
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            className="flex-1 min-w-[100px]"
                            onClick={async () => {
                              try {
                                const resp = await fetch("/api/whatsapp/disconnect", {
                                  method: "POST",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({ ai_id: selectedAiId || whatsappInfo?.ai_id })
                                });
                                const data = await resp.json();
                                if (!resp.ok || !data?.success) {
                                  toast.error(data?.error || "Failed to disconnect WhatsApp");
                                  return;
                                }
                                toast.success("WhatsApp disconnected");
                                // Refresh status/list
                                const s = await fetch("/api/whatsapp/status").then(r => r.json());
                                setWhatsappConnected(!!s.connected);
                                setWhatsappInfo(s.info || null);
                                const l = await fetch("/api/whatsapp/list").then(r => r.json());
                                const items = Array.isArray(l?.items) ? l.items : [];
                                setWaList(items);
                                setSelectedAiId(items[0]?.ai_id || null);
                              } catch (e) {
                                toast.error("Failed to disconnect WhatsApp");
                              }
                            }}
                          >
                            Disconnect
                          </Button>
                        </>
                      ) : (
                        <Button onClick={handleConnectWhatsApp} size="sm" disabled={!selectedAiId || whatsappConnecting} className="flex-1">
                          {whatsappConnecting ? "Connecting..." : "Connect"}
                        </Button>
                      )}
                    </div>
                    {whatsappConnected && (
                      <div className="rounded-md bg-blue-50/50 border border-blue-200/50 p-3">
                        <p className="text-xs text-blue-700 leading-relaxed">
                          <span className="font-medium">Note:</span> Customers must message your number first to start a session unless you use approved templates.
                        </p>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-sm text-slate-600">No AIs found. Please create an AI first in your dashboard, then return to connect WhatsApp.</p>
                )}
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Google Sheets Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.3 }}
        >
          <Card className="group hover:shadow-xl transition-all duration-300 border border-gray-200/60 dark:border-gray-700/60 bg-white dark:bg-gray-900 backdrop-blur-sm flex flex-col h-full overflow-hidden">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-gradient-to-br from-green-50 to-emerald-100 dark:from-green-900/30 dark:to-emerald-800/30 ring-1 ring-green-200/50 dark:ring-green-700/50">
                    <FileSpreadsheet className="h-6 w-6 text-green-600 dark:text-green-400" />
                  </div>
                  <div>
                    <CardTitle className="text-lg">Google Sheets</CardTitle>
                    <p className="text-xs text-muted-foreground mt-0.5">Sales Lead Tracking</p>
                  </div>
                </div>
                <Badge
                  variant={googleSheetsConnected ? "default" : "secondary"}
                  className={googleSheetsConnected ? "bg-emerald-500 hover:bg-emerald-600 text-white shadow-sm" : "bg-gray-100 text-gray-600"}
                >
                  {googleSheetsConnected && <CheckCircle2 className="h-3 w-3 mr-1" />}
                  {googleSheetsConnected ? "Connected" : "Not connected"}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4 flex-1">
              <p className="text-sm text-muted-foreground leading-relaxed">
                {googleSheetsConnected
                  ? selectedSpreadsheetName && selectedSpreadsheetName !== googleSheetsInfo?.spreadsheet_name
                    ? `Pending: ${selectedSpreadsheetName}. Click "Manage Sheets" to save your selection.`
                    : `Connected to ${googleSheetsInfo?.spreadsheet_name || "your spreadsheet"}. Leads will automatically sync.`
                  : "Connect your Google Sheets to automatically sync leads as spreadsheet rows."}
              </p>
              <div className="space-y-4">
                {/* AI Selection Dropdown - Always show to allow connecting multiple AIs */}
                {aiList.length > 0 && (
                  <div className="space-y-2">
                    <Label>{googleSheetsConnected ? 'Select AI / Google Sheets' : 'Select AI to connect'}</Label>
                    <Select value={googleSheetsAiId ?? undefined} onValueChange={(v) => setGoogleSheetsAiId(v)}>
                      <SelectTrigger>
                        <SelectValue placeholder="Choose an AI" />
                      </SelectTrigger>
                      <SelectContent>
                        {aiList.map((ai) => (
                          <SelectItem key={ai.ai_id} value={ai.ai_id}>
                            {ai.ai_name || 'AI'}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {/* Show connection details if current AI is connected */}
                {googleSheetsConnected && (
                  <div className="space-y-3">
                    <div className="rounded-lg bg-gradient-to-br from-slate-50 to-gray-50 border border-gray-200/60 p-4 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Spreadsheet</span>
                        <span className="text-sm font-semibold text-gray-900 text-right flex-1 ml-4 truncate">
                          {selectedSpreadsheetName || googleSheetsInfo?.spreadsheet_name || "Auto-create new sheet"}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Worksheet</span>
                        <span className="text-sm font-semibold text-gray-900 text-right flex-1 ml-4 truncate">
                          {worksheetOptions.find(w => w.id === selectedWorksheetId)?.title || googleSheetsInfo?.worksheet_name || "Leads"}
                        </span>
                      </div>
                      {selectedSpreadsheetName && selectedSpreadsheetName !== googleSheetsInfo?.spreadsheet_name && (
                        <div className="pt-2 border-t border-gray-200">
                          <p className="text-xs text-amber-700 bg-amber-50 px-2 py-1 rounded">
                            ⚠️ Pending changes - click "Save selection" to apply
                          </p>
                        </div>
                      )}
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-2"
                      onClick={openSheetsSelection}
                      disabled={!googleSheetsConnected || !googleSheetsAiId}
                    >
                      <ListChecks className="h-4 w-4" />
                      {googleSheetsInfo?.spreadsheet_id ? "Change spreadsheet" : "Select spreadsheet"}
                    </Button>
                  </div>
                )}

                {/* Action buttons */}
                {aiList.length > 0 ? (
                  <div className="flex gap-2">
                    {googleSheetsConnected ? (
                      <Button
                        variant="destructive"
                        size="sm"
                        className="flex-1"
                        onClick={handleDisconnectGoogleSheets}
                      >
                        Disconnect
                      </Button>
                    ) : (
                      <Button
                        onClick={handleConnectGoogleSheets}
                        size="sm"
                        disabled={!googleSheetsAiId || googleSheetsConnecting}
                        className="flex-1 flex items-center justify-center gap-2"
                      >
                        {googleSheetsConnecting && <Loader2 className="h-4 w-4 animate-spin" />}
                        Connect
                      </Button>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-slate-600">No AIs found. Please create an AI first in your dashboard, then return to connect Google Sheets.</p>
                )}

                {googleSheetsConnected && (
                  <div className="rounded-md bg-blue-50/50 border border-blue-200/50 p-3">
                    <p className="text-xs text-blue-700 leading-relaxed">
                      <span className="font-medium">Note:</span> A GrowBro Sales Leads spreadsheet will be provisioned automatically on first sync if you haven't selected one yet.
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Dialog
            open={googleSheetsSelectionOpen}
            onOpenChange={setGoogleSheetsSelectionOpen}
            modal={!pickerOpen}
          >
            <DialogContent
              className="max-w-2xl"
              onInteractOutside={(e) => {
                // Always prevent closing on outside click to keep dialog open during the flow
                e.preventDefault();
              }}
              onEscapeKeyDown={(e) => {
                // Always prevent closing on ESC to avoid accidental closes
                e.preventDefault();
              }}
            >
              <DialogHeader className="space-y-1">
                <DialogTitle>Select Google Sheet</DialogTitle>
                <DialogDescription>
                  Choose an existing spreadsheet and worksheet, or allow GrowBro to create a new sheet on the next sync.
                </DialogDescription>
              </DialogHeader>

              {selectionError && (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {selectionError}
                </div>
              )}

              <div className="space-y-5">
                <RadioGroup
                  value={createNewSheet ? "create" : "select"}
                  onValueChange={(value) => {
                    const shouldCreate = value === "create";
                    setCreateNewSheet(shouldCreate);
                    if (shouldCreate) {
                      setSelectedSpreadsheetId(null);
                      setSelectedWorksheetId(null);
                    }
                  }}
                  className="grid gap-4 sm:grid-cols-2"
                >
                  <div
                    className={cn(
                      "rounded-lg border p-4 transition-all",
                      createNewSheet ? "border-emerald-500 bg-emerald-50/60" : "border-gray-200"
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <RadioGroupItem value="create" id="create-new-sheet" />
                      <label htmlFor="create-new-sheet" className="font-medium flex items-center gap-2">
                        <Sheet className="h-4 w-4" />
                        Create new spreadsheet
                      </label>
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      We will provision a fresh spreadsheet named “GrowBro Sales Leads” with the correct headers on next sync.
                    </p>
                  </div>

                  <div
                    className={cn(
                      "rounded-lg border p-4 transition-all",
                      !createNewSheet ? "border-emerald-500 bg-emerald-50/60" : "border-gray-200"
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <RadioGroupItem value="select" id="select-existing-sheet" />
                      <label htmlFor="select-existing-sheet" className="font-medium flex items-center gap-2">
                        <ListChecks className="h-4 w-4" />
                        Select existing spreadsheet
                      </label>
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Choose from your Google Drive spreadsheets and specify the worksheet to sync leads into.
                    </p>
                  </div>
                </RadioGroup>

                {!createNewSheet && (
                  <div className="space-y-5">
                    {pickerError && (
                      <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                        {pickerError}
                      </div>
                    )}

                    <div className="rounded-lg border border-gray-200">
                      <div className="border-b border-gray-200 px-3 py-2 flex items-center justify-between">
                        <div>
                          <ShadLabel className="text-xs uppercase tracking-wide text-muted-foreground">
                            Selected spreadsheet
                          </ShadLabel>
                          <p className="text-sm font-medium text-gray-900">
                            {selectedSpreadsheetName || "No spreadsheet selected"}
                          </p>
                          {selectedSpreadsheetUrl && (
                            <a
                              href={selectedSpreadsheetUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-xs text-blue-600 hover:underline"
                            >
                              Open in Google Sheets
                            </a>
                          )}
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="gap-2"
                          onClick={launchPicker}
                          disabled={pickerLaunching}
                        >
                          {pickerLaunching && <Loader2 className="h-4 w-4 animate-spin" />}
                          Choose spreadsheet
                        </Button>
                      </div>
                      {!selectedSpreadsheetId && (
                        <div className="px-3 py-2 text-sm text-muted-foreground">
                          Use Google Picker to grant GrowBro access only to the file you choose. We no longer list your Drive.
                        </div>
                      )}
                      {selectedSpreadsheetId && (
                        <div className="px-3 py-2 text-xs text-muted-foreground border-t border-gray-100">
                          Spreadsheet ID: <span className="font-mono">{selectedSpreadsheetId}</span>
                        </div>
                      )}
                    </div>

                    <div className="rounded-lg border border-gray-200">
                      <div className="flex items-center justify-between border-b border-gray-200 px-3 py-2">
                        <ShadLabel className="text-xs uppercase tracking-wide text-muted-foreground">
                          Worksheets
                        </ShadLabel>
                        {selectedSpreadsheetId && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-7 px-2 text-xs"
                            onClick={() => loadWorksheetOptions(googleSheetsAiId, selectedSpreadsheetId)}
                            disabled={googleSheetsLoadingOptions}
                          >
                            {googleSheetsLoadingOptions && <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />}
                            Refresh
                          </Button>
                        )}
                      </div>
                      <ScrollArea className="h-64">
                        <div className="divide-y">
                          {worksheetOptions.map((sheet) => (
                            <button
                              type="button"
                              key={sheet.id}
                              onClick={() => setSelectedWorksheetId(sheet.id)}
                              className={cn(
                                "w-full text-left px-4 py-3 transition-colors",
                                selectedWorksheetId === sheet.id
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "hover:bg-slate-50"
                              )}
                            >
                              <div className="font-medium">{sheet.title}</div>
                              <div className="text-xs text-muted-foreground">Position: {sheet.index + 1}</div>
                            </button>
                          ))}

                          {!googleSheetsLoadingOptions && selectedSpreadsheetId && worksheetOptions.length === 0 && (
                            <div className="px-4 py-6 text-center text-sm text-muted-foreground">
                              No worksheets found. Create one in Google Sheets, then refresh.
                            </div>
                          )}

                          {!selectedSpreadsheetId && (
                            <div className="px-4 py-6 text-center text-sm text-muted-foreground">
                              Pick a spreadsheet above to load its worksheets.
                            </div>
                          )}

                          {googleSheetsLoadingOptions && (
                            <div className="flex items-center justify-center gap-2 px-4 py-6 text-sm text-muted-foreground">
                              <Loader2 className="h-4 w-4 animate-spin" />
                              Loading worksheets…
                            </div>
                          )}
                        </div>
                      </ScrollArea>
                    </div>
                  </div>
                )}
              </div>

              <DialogFooter className="mt-6">
                <Button variant="outline" onClick={() => setGoogleSheetsSelectionOpen(false)} disabled={selectionSubmitting}>
                  Cancel
                </Button>
                <Button onClick={handleSubmitSheetSelection} disabled={selectionSubmitting || googleSheetsLoadingOptions}>
                  {selectionSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Save selection
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </motion.div>

        {/* Google Calendar Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.4 }}
        >
          <Card className="group hover:shadow-xl transition-all duration-300 border border-gray-200/60 dark:border-gray-700/60 bg-white dark:bg-gray-900 backdrop-blur-sm flex flex-col h-full overflow-hidden">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-900/30 dark:to-blue-800/30 ring-1 ring-blue-200/50 dark:ring-blue-700/50">
                    <Calendar className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                  </div>
                  <div>
                    <CardTitle className="text-lg font-semibold text-gray-900 dark:text-white">Google Calendar</CardTitle>
                    <p className="text-xs text-muted-foreground mt-0.5">Booking Sync</p>
                  </div>
                </div>
                <Badge
                  variant={googleCalendarConnected ? "default" : "secondary"}
                  className={googleCalendarConnected ? "bg-green-500 hover:bg-green-600" : ""}
                >
                  {googleCalendarConnected && <CheckCircle2 className="h-3 w-3 mr-1" />}
                  {googleCalendarConnected ? "Connected" : "Not connected"}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4 flex-1">
              <p className="text-sm text-muted-foreground leading-relaxed">
                {googleCalendarConnected
                  ? `Connected to ${googleCalendarInfo?.calendar_name || "your calendar"}. Bookings will automatically sync.`
                  : "Connect your Google Calendar to automatically sync confirmed bookings as calendar events."}
              </p>
              <div className="space-y-4">
                {/* AI Selection Dropdown - Always show to allow connecting multiple AIs */}
                {aiList.length > 0 && (
                  <div className="space-y-2">
                    <Label>{googleCalendarConnected ? 'Select AI / Google Calendar' : 'Select AI to connect'}</Label>
                    <Select value={googleCalendarAiId ?? undefined} onValueChange={(v) => setGoogleCalendarAiId(v)}>
                      <SelectTrigger>
                        <SelectValue placeholder="Choose an AI" />
                      </SelectTrigger>
                      <SelectContent>
                        {aiList.map((ai) => (
                          <SelectItem key={ai.ai_id} value={ai.ai_id}>
                            {ai.ai_name || 'AI'}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {/* Show connection details if current AI is connected */}
                {googleCalendarConnected && googleCalendarInfo && (
                  <div className="rounded-lg bg-gradient-to-br from-slate-50 to-gray-50 border border-gray-200/60 p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Calendar</span>
                      <span className="text-sm font-semibold text-gray-900">{googleCalendarInfo?.calendar_name || "Primary"}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Timezone</span>
                      <span className="text-sm font-semibold text-gray-900">{googleCalendarInfo?.timezone || "UTC"}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Auto-Sync</span>
                      <span className="text-sm font-semibold text-green-600">{googleCalendarInfo?.sync_enabled ? "Enabled" : "Disabled"}</span>
                    </div>
                  </div>
                )}

                {/* Action buttons */}
                {aiList.length > 0 ? (
                  <div className="flex gap-2">
                    {googleCalendarConnected ? (
                      <Button
                        variant="destructive"
                        size="sm"
                        className="flex-1"
                        onClick={handleDisconnectGoogleCalendar}
                      >
                        Disconnect
                      </Button>
                    ) : (
                      <Button onClick={handleConnectGoogleCalendar} size="sm" disabled={!googleCalendarAiId} className="flex-1">
                        Connect
                      </Button>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-slate-600">No AIs found. Please create an AI first in your dashboard, then return to connect Google Calendar.</p>
                )}

                {/* Info note */}
                {googleCalendarConnected && (
                  <div className="rounded-md bg-blue-50/50 border border-blue-200/50 p-3">
                    <p className="text-xs text-blue-700 leading-relaxed">
                      <span className="font-medium">Note:</span> Only confirmed bookings with date and time will be synced to your calendar.
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </motion.div>
    </section>
  );
}
