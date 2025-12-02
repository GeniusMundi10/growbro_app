"use client"

import { useState, useEffect, useRef } from "react"
import { useSearchParams } from "next/navigation"
import { useUser } from "@/context/UserContext"
import { getAIWebsites, upsertAIWebsites, deleteAIWebsiteByLabel, AIWebsite, supabase } from "@/lib/supabase"
import { toast } from "sonner"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Plus, Globe, Trash2, ExternalLink, Sparkles, Pencil, Network, Share2 } from "lucide-react"
import HelpButton from "@/components/help-button"
import ActionButtons from "@/components/action-buttons"
import { motion, AnimatePresence } from "framer-motion"
import { cn } from "@/lib/utils"

// Define the worker API endpoint for vectorstore updates
const WORKER_API_URL = process.env.NEXT_PUBLIC_WORKER_API_URL || "https://growbro-vectorstore-worker.fly.dev"

interface WebsiteEntry {
  id: string;
  label: string;
  url: string;
  isCustom?: boolean;
}

export default function WebsitesForm() {
  const searchParams = useSearchParams();
  const aiId = searchParams.get("aiId");
  const { user } = useUser();
  const DEFAULT_SLOTS: Omit<WebsiteEntry, 'id'>[] = [
    { label: "A sales meeting transcript", url: "" },
    { label: "Your company FAQ", url: "" },
    { label: "A podcast transcript", url: "" },
    { label: "Your Blog", url: "" },
    { label: "A news article about you", url: "" },
  ];
  const DEFAULT_SLOT_IDS = ["1", "2", "3", "4", "5"]; // for consistency
  const [websites, setWebsites] = useState<WebsiteEntry[]>([]);
  const [editingLabelIdx, setEditingLabelIdx] = useState<number | null>(null);
  const [editingLabelValue, setEditingLabelValue] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (aiId) {
      loadWebsites();
    }
    // eslint-disable-next-line
  }, [aiId]);

  const loadWebsites = async () => {
    setLoading(true);
    const data = await getAIWebsites(aiId!);
    // Merge backend data into defaults by label
    let merged = DEFAULT_SLOTS.map((slot, i) => {
      const found = data?.find(w => w.label === slot.label);
      return found
        ? { id: found.id || DEFAULT_SLOT_IDS[i], label: slot.label, url: found.url, isCustom: false }
        : { id: DEFAULT_SLOT_IDS[i], label: slot.label, url: '', isCustom: false };
    });
    // Add any custom slots (not in defaults)
    if (data) {
      let customId = 6;
      for (const w of data) {
        if (!DEFAULT_SLOTS.some(slot => slot.label === w.label)) {
          merged.push({ id: w.id || String(customId++), label: w.label, url: w.url, isCustom: true });
        }
      }
    }
    setWebsites(merged);
    setLoading(false);
  };

  const handleUrlChange = async (id: string, value: string) => {
    const target = websites.find((website) => website.id === id);
    if (!target) return;
    // If value is cleared, delete from backend
    if (value.trim() === "" && aiId && user?.id) {
      const deleted = await deleteAIWebsiteByLabel(user.id, aiId, target.label);
      if (deleted) {
        // For custom slots, remove from state; for default, just clear url
        if (target.isCustom) {
          setWebsites(websites.filter((website) => website.id !== id));
        } else {
          setWebsites(websites.map((website) => website.id === id ? { ...website, url: "" } : website));
        }
        toast.success("Website entry deleted");
      } else {
        toast.error("Failed to delete website entry");
      }
    } else {
      setWebsites(websites.map((website) => (website.id === id ? { ...website, url: value } : website)));
    }
  };

  const handleAddWebsite = () => {
    // Add a new custom slot with a unique label and incremented string id
    const ids = websites.map(w => Number(w.id)).filter(n => !isNaN(n));
    const newId = ids.length > 0 ? (Math.max(...ids) + 1).toString() : "6";
    const customCount = websites.filter(w => w.label.startsWith("Custom Website")).length + 1;
    setWebsites([
      ...websites,
      { id: newId, label: `Custom Website ${customCount}`, url: '', isCustom: true }
    ]);
  };

  // Save all website slots (default and custom) for the current user/ai_id
  const handleSave = async () => {
    if (!aiId || !user?.id) {
      toast.error("AI or user not identified");
      return;
    }
    setSaving(true);
    try {
      // Step 1: Save to Supabase ai_website table
      await upsertAIWebsites(aiId, user.id, websites);

      // Step 2: Extract non-empty URLs to add to vectorstore
      const validUrls = websites
        .filter(w => w.url?.trim())
        .map(w => w.url.trim());

      if (validUrls.length > 0) {
        // Step 3: Call our new API endpoint to incrementally add links to vectorstore
        try {
          // Import the new addLinksToVectorstore function at the top of the file
          const { addLinksToVectorstore } = await import("@/lib/supabase");
          const result = await addLinksToVectorstore(aiId, validUrls);

          if (result.success) {
            toast.success("Websites saved and added to AI knowledge!");
          } else {
            // If adding to vectorstore fails, inform the user but don't trigger a rebuild
            console.error("Error adding links to vectorstore:", result.message);
            toast.success("Websites saved! Changes will be available soon.");
          }
        } catch (e) {
          console.error("Error with incremental update:", e);
          toast.success("Websites saved! Changes will be available soon.");
        }
      } else {
        toast.success("Websites saved!");
      }
    } catch (error) {
      console.error("Failed to save websites:", error);
      toast.error("Failed to save websites");
    }
    setSaving(false);
  };

  // Autosave websites when list changes (debounced 1000ms)
  const firstRenderRef = useRef(true);
  useEffect(() => {
    if (loading) return;
    if (firstRenderRef.current) {
      firstRenderRef.current = false;
      return;
    }
    const timer = setTimeout(() => {
      handleSave();
    }, 1000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [websites]);

  const handleLabelEdit = (idx: number, value: string) => {
    setEditingLabelIdx(idx);
    setEditingLabelValue(value);
  };

  const handleLabelChange = (idx: number, value: string) => {
    setEditingLabelValue(value);
    setWebsites(websites.map((w, i) => i === idx ? { ...w, label: value } : w));
  };

  const handleLabelEditDone = () => {
    setEditingLabelIdx(null);
    setEditingLabelValue("");
  };

  const handleRemoveWebsite = async (idx: number) => {
    const website = websites[idx];
    if (!website) return;
    setSaving(true); // Show loading state

    if (aiId && user?.id) {
      // First delete the website from the database
      const deleted = await deleteAIWebsiteByLabel(user.id, aiId, website.label);
      if (!deleted) {
        toast.error("Failed to delete website entry");
        setSaving(false);
        return;
      }

      // URL must not be empty to call /remove-urls
      if (website.url && website.url.trim()) {
        try {
          // Then call /remove-urls to update the vectorstore
          const response = await fetch(`${WORKER_API_URL}/remove-urls`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              ai_id: aiId,
              urls_to_remove: [website.url] // Send the URL to remove from vectorstore
            })
          });

          const result = await response.json();

          if (response.ok && result.status === 'success') {
            toast.success(`Website deleted and removed from AI knowledge base. ${result.deleted_count || 0} vectors removed.`);
          } else {
            console.error("Error removing website from vectorstore:", result);
            toast.error("Website deleted from settings but may still appear in AI responses.");
          }
        } catch (error) {
          console.error("Error calling /remove-urls endpoint:", error);
          toast.error("Website deleted from settings but may still appear in AI responses.");
        }
      } else {
        // If URL was empty, just show a simple success message
        toast.success("Website entry deleted");
      }

      // Update the UI
      setWebsites(websites.filter((_, i) => i !== idx));
    } else {
      // If no aiId or userId, just update UI
      setWebsites(websites.filter((_, i) => i !== idx));
      toast.success("Website entry deleted");
    }

    setSaving(false);
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-white/50 bg-white/40 backdrop-blur-xl p-12 text-center shadow-xl shadow-emerald-900/5">
        <div className="flex flex-col items-center justify-center space-y-4">
          <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-emerald-600"></div>
          <p className="text-slate-600 font-medium">Loading websites...</p>
        </div>
      </div>
    );
  }

  const activeWebsitesCount = websites.filter(w => w.url && w.url.trim()).length;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="rounded-2xl bg-gradient-to-r from-emerald-900 to-green-800 p-8 text-white shadow-xl shadow-emerald-900/20 relative overflow-hidden">
        <div className="absolute top-0 right-0 p-12 opacity-10">
          <Globe className="w-64 h-64 transform rotate-12 translate-x-12 -translate-y-12" />
        </div>
        <div className="relative z-10">
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <Globe className="h-8 w-8 text-emerald-400" />
            Website Training
          </h1>
          <p className="mt-2 text-emerald-100 text-lg max-w-2xl">
            Add links your AI should learn from. We'll extract text and update its knowledge automatically.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Main List */}
        <div className="lg:col-span-8 space-y-6">
          <div className="space-y-4">
            <AnimatePresence>
              {websites.map((website, idx) => (
                <motion.div
                  key={website.id || idx}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="group relative"
                >
                  <div className="rounded-xl bg-white/60 backdrop-blur-xl border border-white/50 p-4 shadow-sm hover:shadow-md transition-all duration-300">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                      <div className="sm:w-1/3 flex items-center gap-2">
                        {website.isCustom && editingLabelIdx === idx ? (
                          <Input
                            value={editingLabelValue}
                            onChange={e => handleLabelChange(idx, e.target.value)}
                            onBlur={handleLabelEditDone}
                            onKeyDown={e => { if (e.key === 'Enter') handleLabelEditDone(); }}
                            autoFocus
                            className="h-8 text-sm"
                          />
                        ) : (
                          <div className="flex items-center gap-2 group/label">
                            <span className="text-sm font-medium text-slate-700 truncate">
                              {website.label}
                            </span>
                            {website.isCustom && (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-6 w-6 p-0 opacity-0 group-hover/label:opacity-100 transition-opacity"
                                onClick={() => handleLabelEdit(idx, website.label)}
                              >
                                <Pencil className="h-3 w-3 text-slate-400" />
                              </Button>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex-1 relative">
                        <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                          <Globe className="h-4 w-4" />
                        </div>
                        <Input
                          value={website.url}
                          onChange={async (e) => await handleUrlChange(website.id, e.target.value)}
                          placeholder="https://example.com"
                          className="pl-9 border-slate-200 bg-white/50 focus:bg-white transition-all"
                        />
                      </div>

                      {website.isCustom && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-9 w-9 p-0 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-full"
                          onClick={async () => await handleRemoveWebsite(idx)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex justify-center pt-4"
          >
            <Button
              variant="outline"
              onClick={handleAddWebsite}
              className="rounded-xl border-dashed border-2 border-emerald-200 bg-emerald-50/50 text-emerald-700 hover:bg-emerald-100 hover:border-emerald-300 h-12 px-6"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Another URL
            </Button>
          </motion.div>
        </div>

        {/* Sidebar Info */}
        <div className="lg:col-span-4 space-y-6">
          {/* Network Visualization Card */}
          <div className="rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
            <div className="bg-slate-100 p-3 border-b border-slate-200 flex items-center gap-2">
              <Network className="h-4 w-4 text-emerald-500" />
              <span className="text-xs font-medium text-slate-500">Knowledge Network</span>
            </div>
            <div className="p-6 bg-slate-900 relative min-h-[200px] flex items-center justify-center overflow-hidden">
              {/* Central Node */}
              <div className="relative z-10">
                <div className="h-12 w-12 rounded-full bg-emerald-500 flex items-center justify-center shadow-lg shadow-emerald-500/50">
                  <Sparkles className="h-6 w-6 text-white" />
                </div>
                <div className="absolute -inset-4 bg-emerald-500/20 rounded-full animate-pulse"></div>
              </div>

              {/* Connected Nodes */}
              {activeWebsitesCount > 0 ? (
                <>
                  {[...Array(Math.min(activeWebsitesCount, 5))].map((_, i) => (
                    <motion.div
                      key={i}
                      className="absolute"
                      initial={{ opacity: 0, scale: 0 }}
                      animate={{
                        opacity: 1,
                        scale: 1,
                        x: Math.cos(i * (360 / Math.min(activeWebsitesCount, 5)) * (Math.PI / 180)) * 60,
                        y: Math.sin(i * (360 / Math.min(activeWebsitesCount, 5)) * (Math.PI / 180)) * 60
                      }}
                      transition={{ delay: i * 0.1, duration: 0.5 }}
                    >
                      <div className="h-3 w-3 rounded-full bg-blue-400 shadow-lg shadow-blue-400/50" />
                      <motion.div
                        className="absolute top-1/2 left-1/2 h-[1px] bg-blue-400/30 origin-left"
                        style={{
                          width: '60px',
                          transform: `rotate(${180 + (i * (360 / Math.min(activeWebsitesCount, 5)))}deg) translateX(0px)`
                        }}
                      />
                    </motion.div>
                  ))}
                  <div className="absolute bottom-4 text-xs text-slate-400 font-medium">
                    {activeWebsitesCount} Active Source{activeWebsitesCount !== 1 ? 's' : ''}
                  </div>
                </>
              ) : (
                <div className="absolute text-center">
                  <p className="text-xs text-slate-500 mt-16">Add URLs to build the network</p>
                </div>
              )}

              {/* Background Grid */}
              <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.05)_1px,transparent_1px)] bg-[size:20px_20px]"></div>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm">
            <div className="flex items-center gap-2 mb-4">
              <Share2 className="h-5 w-5 text-emerald-500" />
              <h3 className="font-semibold text-slate-800">What to Add?</h3>
            </div>
            <p className="text-sm text-slate-600 mb-4">
              Our system extracts text from these links to train your AI. Best results come from:
            </p>
            <ul className="space-y-3 text-sm text-slate-600">
              <li className="flex gap-3">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 mt-2 flex-shrink-0" />
                <span>Product or Service pages</span>
              </li>
              <li className="flex gap-3">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 mt-2 flex-shrink-0" />
                <span>FAQ or Help Center articles</span>
              </li>
              <li className="flex gap-3">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 mt-2 flex-shrink-0" />
                <span>Blog posts about your business</span>
              </li>
              <li className="flex gap-3">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 mt-2 flex-shrink-0" />
                <span>News articles or press releases</span>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className="flex justify-end pt-4">
        <ActionButtons
          showCustomize={true}
          onCustomize={() => {
            if (aiId) window.location.href = `/customize?aiId=${aiId}`;
          }}
          showSave={false} onSave={handleSave} saving={saving}
        />
      </div>
    </div>
  );
}