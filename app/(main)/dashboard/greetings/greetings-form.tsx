"use client"

import { useState, useEffect, useRef } from "react"
import { useSearchParams } from "next/navigation"
import { useUser } from "@/context/UserContext"
import { getAIGreetings, upsertAIGreetings, deleteAIGreetingByLabel, AIGreeting } from "@/lib/supabase"
import { toast } from "sonner"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Plus, Trash2, MessageSquareHeart, Sparkles, MessageCircle, Bot } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import HelpButton from "@/components/help-button"
import ActionButtons from "@/components/action-buttons"
import { cn } from "@/lib/utils"
import { motion, AnimatePresence } from "framer-motion"

const DEFAULT_LABELS = [
  "First Greeting",
  "Second Greeting",
  "Third Greeting",
  "Fourth Greeting",
  "Fifth Greeting"
];

interface GreetingSlot {
  id: string;
  label: string;
  message: string;
  isCustom?: boolean;
}

export default function GreetingsForm() {
  const searchParams = useSearchParams();
  const aiId = searchParams.get("aiId");
  const { user } = useUser();
  const [greetings, setGreetings] = useState<GreetingSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const firstRenderRef = useRef(true);

  // Preview State
  const [previewIndex, setPreviewIndex] = useState(0);
  const [isTyping, setIsTyping] = useState(false);
  const [showGreeting, setShowGreeting] = useState(false);

  useEffect(() => {
    if (aiId && user?.id) {
      loadGreetings();
    }
    // eslint-disable-next-line
  }, [aiId, user?.id]);

  // Preview Loop
  useEffect(() => {
    if (loading || greetings.length === 0) return;

    const runPreviewCycle = () => {
      setIsTyping(true);
      setShowGreeting(false);

      // Typing for 1.5s
      setTimeout(() => {
        setIsTyping(false);
        setShowGreeting(true);

        // Show message for 3s then switch
        setTimeout(() => {
          setPreviewIndex((prev) => (prev + 1) % greetings.length);
          // Small pause before next cycle
          setTimeout(runPreviewCycle, 1000);
        }, 4000);
      }, 1500);
    };

    const timer = setTimeout(runPreviewCycle, 1000);
    return () => clearTimeout(timer);
  }, [loading, greetings.length]); // Re-run if greetings list changes length (not content to avoid jitter)

  async function loadGreetings() {
    setLoading(true);
    const data = await getAIGreetings(aiId!);
    let merged: GreetingSlot[] = DEFAULT_LABELS.map((label, i) => {
      const found = data?.find(g => g.label === label);
      return found
        ? { id: found.id || (i + 1).toString(), label, message: found.message, isCustom: false }
        : { id: (i + 1).toString(), label, message: '', isCustom: false };
    });
    if (data) {
      let customId = 6;
      for (const g of data) {
        if (!DEFAULT_LABELS.includes(g.label)) {
          merged.push({ id: g.id || String(customId++), label: g.label, message: g.message, isCustom: true });
        }
      }
    }
    setGreetings(merged);
    setLoading(false);
  }

  const handleGreetingChange = (id: string, value: string) => {
    const idx = greetings.findIndex(g => g.id === id);
    if (idx === -1) return;
    const updated = greetings.map((g, i) => i === idx ? { ...g, message: value } : g);
    setGreetings(updated);
  };

  const handleSave = async () => {
    if (!aiId || !user?.id) return;
    setSaving(true);
    const toSave = greetings.filter(g => g.message.trim() !== "").map(g => ({ label: g.label, message: g.message }));
    const toDelete = greetings.filter(g => g.message.trim() === "");
    let deleteSuccess = true;
    for (const g of toDelete) {
      const ok = await deleteAIGreetingByLabel(user.id, aiId, g.label);
      if (!ok) deleteSuccess = false;
    }
    if (toSave.length > 0) {
      const ok = await upsertAIGreetings(aiId, user.id, toSave);
      if (ok) {
        toast.success("Greetings saved!");
      } else {
        toast.error("Failed to save greetings");
      }
    } else if (deleteSuccess) {
      toast.success("Greetings updated!");
    }
    setSaving(false);
    await loadGreetings();
    firstRenderRef.current = true;
  };

  const handleAddGreeting = () => {
    const customCount = greetings.filter(g => g.label.startsWith("Custom Greeting")).length + 1;
    const newId = (Math.max(0, ...greetings.map(g => Number(g.id)).filter(n => !isNaN(n))) + 1).toString();
    setGreetings([
      ...greetings,
      { id: newId, label: `Custom Greeting ${customCount}`, message: '', isCustom: true }
    ]);
  };

  const handleRemoveGreeting = async (idx: number) => {
    const g = greetings[idx];
    if (!g) return;
    if (aiId && user?.id) {
      const deleted = await deleteAIGreetingByLabel(user.id, aiId, g.label);
      if (deleted) {
        setGreetings(greetings.filter((_, i) => i !== idx));
        toast.success("Greeting deleted");
      } else {
        toast.error("Failed to delete greeting");
      }
    } else {
      setGreetings(greetings.filter((_, i) => i !== idx));
    }
  };

  useEffect(() => {
    if (loading || saving) return;
    if (firstRenderRef.current) {
      firstRenderRef.current = false;
      return;
    }
    const t = setTimeout(() => {
      handleSave();
    }, 1500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [greetings]);

  if (loading) {
    return (
      <div className="rounded-2xl border border-white/50 bg-white/40 backdrop-blur-xl p-12 text-center shadow-xl shadow-emerald-900/5">
        <div className="flex flex-col items-center justify-center space-y-4">
          <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-emerald-600"></div>
          <p className="text-slate-600 font-medium">Loading greetings...</p>
        </div>
      </div>
    );
  }

  const currentPreviewGreeting = greetings[previewIndex] || greetings[0];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="rounded-2xl bg-gradient-to-r from-emerald-900 to-green-800 p-8 text-white shadow-xl shadow-emerald-900/20 relative overflow-hidden">
        <div className="absolute top-0 right-0 p-12 opacity-10">
          <MessageSquareHeart className="w-64 h-64 transform -rotate-12 translate-x-12 -translate-y-12" />
        </div>
        <div className="relative z-10">
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <MessageSquareHeart className="h-8 w-8 text-emerald-400" />
            Conversation Starters
          </h1>
          <p className="mt-2 text-emerald-100 text-lg max-w-2xl">
            Define friendly greetings your AI uses to start conversations. We'll rotate through these to keep things fresh.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Greeting List */}
        <div className="lg:col-span-8 space-y-4">
          <AnimatePresence>
            {greetings.map((greeting, index) => (
              <motion.div
                key={greeting.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.2, delay: index * 0.05 }}
                className="group relative"
              >
                <div className="absolute -left-3 top-1/2 -translate-y-1/2 w-1 h-0 bg-emerald-500 transition-all duration-300 group-focus-within:h-12 rounded-full" />

                <div className="rounded-2xl bg-white/60 backdrop-blur-xl border border-white/50 p-4 shadow-sm hover:shadow-md transition-all duration-300">
                  <div className="flex items-start gap-4">
                    <div className="mt-2 h-8 w-8 rounded-full bg-emerald-100 flex items-center justify-center flex-shrink-0">
                      <MessageCircle className="h-4 w-4 text-emerald-600" />
                    </div>

                    <div className="flex-1 space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold text-emerald-700 uppercase tracking-wider">
                          {greeting.label}
                        </label>
                        {greeting.isCustom && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-6 w-6 p-0 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-full"
                            onClick={() => handleRemoveGreeting(index)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>

                      <Input
                        value={greeting.message}
                        onChange={(e) => handleGreetingChange(greeting.id, e.target.value)}
                        placeholder="Enter a friendly greeting..."
                        className="border-none bg-transparent px-0 text-base shadow-none focus-visible:ring-0 placeholder:text-slate-400"
                      />
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="pt-4 flex justify-center"
          >
            <Button
              variant="outline"
              onClick={handleAddGreeting}
              className="rounded-xl border-dashed border-2 border-emerald-200 bg-emerald-50/50 text-emerald-700 hover:bg-emerald-100 hover:border-emerald-300 h-12 px-6"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Another Variation
            </Button>
          </motion.div>
        </div>

        {/* Right Column: Preview/Tips */}
        <div className="lg:col-span-4 space-y-6">
          {/* Chat Preview Card */}
          <div className="rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
            <div className="bg-slate-100 p-3 border-b border-slate-200 flex items-center gap-2">
              <div className="h-3 w-3 rounded-full bg-red-400" />
              <div className="h-3 w-3 rounded-full bg-amber-400" />
              <div className="h-3 w-3 rounded-full bg-green-400" />
              <span className="ml-2 text-xs font-medium text-slate-500">Live Preview</span>
            </div>
            <div className="p-4 bg-slate-50 min-h-[200px] flex flex-col justify-end">
              <div className="flex gap-3">
                <div className="h-8 w-8 rounded-full bg-emerald-600 flex items-center justify-center flex-shrink-0 shadow-sm">
                  <Bot className="h-4 w-4 text-white" />
                </div>
                <div className="space-y-1 max-w-[85%]">
                  <p className="text-xs text-slate-400 ml-1">AI Assistant</p>

                  <AnimatePresence mode="wait">
                    {isTyping ? (
                      <motion.div
                        key="typing"
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        className="bg-white p-3 rounded-2xl rounded-tl-none shadow-sm border border-slate-100 w-16"
                      >
                        <div className="flex gap-1">
                          <motion.div
                            className="h-2 w-2 bg-slate-400 rounded-full"
                            animate={{ y: [0, -5, 0] }}
                            transition={{ duration: 0.6, repeat: Infinity, delay: 0 }}
                          />
                          <motion.div
                            className="h-2 w-2 bg-slate-400 rounded-full"
                            animate={{ y: [0, -5, 0] }}
                            transition={{ duration: 0.6, repeat: Infinity, delay: 0.2 }}
                          />
                          <motion.div
                            className="h-2 w-2 bg-slate-400 rounded-full"
                            animate={{ y: [0, -5, 0] }}
                            transition={{ duration: 0.6, repeat: Infinity, delay: 0.4 }}
                          />
                        </div>
                      </motion.div>
                    ) : showGreeting ? (
                      <motion.div
                        key="message"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="bg-white p-3 rounded-2xl rounded-tl-none shadow-sm border border-slate-100 text-sm text-slate-700"
                      >
                        {currentPreviewGreeting?.message || "Hello! How can I help you?"}
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 p-6 text-white shadow-xl">
            <div className="flex items-center gap-2 mb-4">
              <Sparkles className="h-5 w-5 text-amber-400" />
              <h3 className="font-semibold">Pro Tips</h3>
            </div>
            <ul className="space-y-4 text-sm text-slate-300">
              <li className="flex gap-3">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 mt-2 flex-shrink-0" />
                <span>Keep greetings short and welcoming.</span>
              </li>
              <li className="flex gap-3">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 mt-2 flex-shrink-0" />
                <span>End with a question to encourage a response.</span>
              </li>
              <li className="flex gap-3">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 mt-2 flex-shrink-0" />
                <span>Vary the tone (casual vs professional) to see what works best.</span>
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
          showSave={false} saving={saving}
        />
      </div>
    </div>
  );
}
