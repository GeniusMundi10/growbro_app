"use client"

import { useState, useEffect } from "react"
import { useSearchParams } from "next/navigation"
import { useUser } from "@/context/UserContext"
import { getAIVoice, upsertAIVoice, AIVoice } from "@/lib/supabase"
import { toast } from "sonner"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import HelpButton from "@/components/help-button"
import ActionButtons from "@/components/action-buttons"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Mic, Volume2, Globe, User, Check, Play, Pause } from "lucide-react"
import { cn } from "@/lib/utils"
import { motion } from "framer-motion"

export default function VoiceSettingsForm() {
  const searchParams = useSearchParams();
  const aiId = searchParams.get("aiId");
  const { user } = useUser();
  const [voiceSettings, setVoiceSettings] = useState({
    voice_gender: "male",
    language: "english",
    enabled: false,
  });
  const [voiceId, setVoiceId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    if (aiId) {
      loadVoiceSettings();
    }
    // eslint-disable-next-line
  }, [aiId]);

  const loadVoiceSettings = async () => {
    setLoading(true);
    const data = await getAIVoice(aiId!);
    if (data) {
      setVoiceId(data.id);
      setVoiceSettings({
        voice_gender: data.voice_gender,
        language: data.language,
        enabled: data.enabled,
      });
    } else {
      setVoiceId(null);
      setVoiceSettings({ voice_gender: "male", language: "english", enabled: false });
    }
    setLoading(false);
  };

  const handleGenderChange = (value: string) => {
    setVoiceSettings((prev) => ({ ...prev, voice_gender: value }));
  };

  const handleLanguageChange = (value: string) => {
    setVoiceSettings((prev) => ({ ...prev, language: value }));
  };

  const handleEnabledChange = (checked: boolean) => {
    // Check if user is on free plan and trying to enable voice
    if (checked && user?.plan === 'free') {
      toast.error("Voice features are available on paid plans only");
      window.location.href = '/billing/pricing-plans';
      return;
    }
    setVoiceSettings((prev) => ({ ...prev, enabled: checked }));
  };

  const handleSave = async () => {
    if (!aiId || !user?.id) {
      toast.error("AI or user not identified");
      return;
    }
    setSaving(true);
    const data = await upsertAIVoice(
      aiId,
      user.id,
      voiceSettings.voice_gender,
      voiceSettings.language,
      voiceSettings.enabled
    );
    if (data) {
      setVoiceId(data.id);
      toast.success("Voice settings saved successfully");
    } else {
      toast.error("Failed to save voice settings");
    }
    setSaving(false);
  };

  const togglePreview = () => {
    setIsPlaying(!isPlaying);
    if (!isPlaying) {
      setTimeout(() => setIsPlaying(false), 4000); // Stop after 4s
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-white/50 bg-white/40 backdrop-blur-xl p-12 text-center shadow-xl shadow-emerald-900/5">
        <div className="flex flex-col items-center justify-center space-y-4">
          <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-emerald-600"></div>
          <p className="text-slate-600 font-medium">Loading voice settings...</p>
        </div>
      </div>
    );
  }

  const SelectionCard = ({
    active,
    onClick,
    icon: Icon,
    label,
    sublabel
  }: {
    active: boolean,
    onClick: () => void,
    icon: any,
    label: string,
    sublabel?: string
  }) => (
    <div
      onClick={onClick}
      className={cn(
        "relative p-4 rounded-xl border-2 cursor-pointer transition-all duration-200 flex items-center gap-4",
        active
          ? "border-emerald-500 bg-emerald-50/50 shadow-md shadow-emerald-500/10"
          : "border-slate-200 bg-white hover:border-emerald-200 hover:bg-slate-50"
      )}
    >
      <div className={cn(
        "p-3 rounded-full transition-colors",
        active ? "bg-emerald-100 text-emerald-600" : "bg-slate-100 text-slate-400"
      )}>
        <Icon className="h-5 w-5" />
      </div>
      <div className="flex-1">
        <h3 className={cn("font-medium", active ? "text-emerald-900" : "text-slate-700")}>{label}</h3>
        {sublabel && <p className="text-xs text-slate-500">{sublabel}</p>}
      </div>
      {active && (
        <div className="absolute top-3 right-3">
          <div className="bg-emerald-500 rounded-full p-1">
            <Check className="h-3 w-3 text-white" />
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="rounded-2xl bg-gradient-to-r from-emerald-900 to-green-800 p-8 text-white shadow-xl shadow-emerald-900/20 relative overflow-hidden">
        <div className="absolute top-0 right-0 p-12 opacity-10">
          <Mic className="w-64 h-64 transform rotate-12 translate-x-12 -translate-y-12" />
        </div>
        <div className="relative z-10">
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <Mic className="h-8 w-8 text-emerald-400" />
            Voice Settings
          </h1>
          <p className="mt-2 text-emerald-100 text-lg max-w-2xl">
            Give your AI a voice. Choose a gender and language for audio responses.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-8">
          {/* Enable Toggle */}
          <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className={cn(
                "p-3 rounded-full transition-colors",
                voiceSettings.enabled ? "bg-emerald-100 text-emerald-600" : "bg-slate-100 text-slate-400"
              )}>
                <Volume2 className="h-6 w-6" />
              </div>
              <div>
                <h3 className="font-semibold text-lg text-slate-800">Enable Voice Responses</h3>
                <p className="text-slate-500 text-sm">Allow your AI to speak its responses to visitors.</p>
              </div>
            </div>
            <Switch
              checked={voiceSettings.enabled}
              onCheckedChange={handleEnabledChange}
              className="data-[state=checked]:bg-emerald-500 scale-125"
            />
          </div>

          {/* Gender Selection */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
              <User className="h-5 w-5 text-emerald-500" />
              Voice Gender
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <SelectionCard
                active={voiceSettings.voice_gender === "male"}
                onClick={() => handleGenderChange("male")}
                icon={User}
                label="Male"
                sublabel="Deep & Authoritative"
              />
              <SelectionCard
                active={voiceSettings.voice_gender === "female"}
                onClick={() => handleGenderChange("female")}
                icon={User}
                label="Female"
                sublabel="Warm & Welcoming"
              />
              <SelectionCard
                active={voiceSettings.voice_gender === "neutral"}
                onClick={() => handleGenderChange("neutral")}
                icon={User}
                label="Neutral"
                sublabel="Balanced & Modern"
              />
            </div>
          </div>

          {/* Language Selection */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
              <Globe className="h-5 w-5 text-emerald-500" />
              Language
            </h3>
            <div className="rounded-xl border border-slate-200 bg-white p-1">
              <Select value={voiceSettings.language} onValueChange={handleLanguageChange}>
                <SelectTrigger className="w-full border-none shadow-none focus:ring-0 h-12 text-base">
                  <SelectValue placeholder="Select language" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="english">English (US)</SelectItem>
                  <SelectItem value="spanish">Spanish</SelectItem>
                  <SelectItem value="french">French</SelectItem>
                  <SelectItem value="german">German</SelectItem>
                  <SelectItem value="italian">Italian</SelectItem>
                  <SelectItem value="portuguese">Portuguese</SelectItem>
                  <SelectItem value="dutch">Dutch</SelectItem>
                  <SelectItem value="hindi">Hindi</SelectItem>
                  <SelectItem value="japanese">Japanese</SelectItem>
                  <SelectItem value="chinese">Chinese</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 space-y-6">
          <div className="rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 p-6 text-white shadow-xl">
            <div className="flex items-center gap-2 mb-4">
              <Play className="h-5 w-5 text-emerald-400" />
              <h3 className="font-semibold">Preview Voice</h3>
            </div>

            <div className="bg-white/10 rounded-xl p-4 backdrop-blur-sm mb-4">
              <div className="flex items-center gap-3 mb-3">
                <button
                  onClick={togglePreview}
                  className="h-10 w-10 rounded-full bg-emerald-500 hover:bg-emerald-400 flex items-center justify-center transition-colors"
                >
                  {isPlaying ? (
                    <Pause className="h-5 w-5 text-white" />
                  ) : (
                    <Play className="h-5 w-5 text-white ml-0.5" />
                  )}
                </button>

                {/* Waveform Animation */}
                <div className="flex-1 h-8 flex items-center gap-1">
                  {[...Array(12)].map((_, i) => (
                    <motion.div
                      key={i}
                      className="w-1 bg-emerald-400 rounded-full"
                      animate={{
                        height: isPlaying ? [8, 24, 12, 32, 16, 8] : 4,
                        opacity: isPlaying ? 1 : 0.3
                      }}
                      transition={{
                        duration: 0.8,
                        repeat: Infinity,
                        delay: i * 0.05,
                        ease: "easeInOut"
                      }}
                    />
                  ))}
                </div>
              </div>

              <p className="text-sm text-slate-300 italic">
                "Hello! How can I help you grow your business today?"
              </p>
            </div>

            <p className="text-xs text-slate-400 text-center">
              This is a sample preview. Actual voice may vary slightly based on browser support.
            </p>
          </div>
        </div>
      </div>

      <div className="flex justify-end pt-4">
        <ActionButtons
          showSave={true}
          onSave={handleSave}
          saving={saving}
          showCustomize={true}
          onCustomize={() => {
            if (aiId) window.location.href = `/customize?aiId=${aiId}`;
          }}
        />
      </div>
    </div>
  );
}
