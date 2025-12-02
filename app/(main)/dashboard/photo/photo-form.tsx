"use client";

import { useState, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { useUser } from "@/context/UserContext";
import {
  getAIPhotos,
  upsertAIPhoto,
  deleteAIPhoto,
  uploadAIPhotoToStorage,
  selectAIPhoto,
  AIPhoto
} from "@/lib/supabase";
import { toast } from "sonner";
import HelpButton from "@/components/help-button";
import { Upload, Trash2, Image as ImageIcon, Check, Loader2, MessageSquare } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import ActionButtons from "@/components/action-buttons";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";

export default function PhotoForm() {
  const searchParams = useSearchParams();
  const aiId = searchParams.get("aiId");
  const { user } = useUser();
  const [photos, setPhotos] = useState<AIPhoto[]>([]);
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (aiId) {
      loadPhotos();
    }
    // eslint-disable-next-line
  }, [aiId]);

  const loadPhotos = async () => {
    setLoading(true);
    const data = await getAIPhotos(aiId!);
    setPhotos(data);
    const selected = data.find(p => p.selected);
    setSelectedPhotoId(selected ? selected.id : null);
    setLoading(false);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !aiId || !user?.id) return;
    setUploading(true);
    const uploadResult = await uploadAIPhotoToStorage(aiId, file);
    if (!uploadResult) {
      toast.error("Failed to upload photo.");
      setUploading(false);
      return;
    }
    const dbResult = await upsertAIPhoto(aiId, user.id, uploadResult.url, uploadResult.file_path);
    if (!dbResult) {
      toast.error("Failed to save photo info.");
    } else {
      toast.success("Photo uploaded!");
      await loadPhotos();
    }
    setUploading(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file && fileInputRef.current) {
      fileInputRef.current.files = e.dataTransfer.files;
      handleFileChange({ target: fileInputRef.current } as any);
    }
  };

  const handleDelete = async (photoId: string) => {
    setUploading(true);
    const ok = await deleteAIPhoto(photoId);
    if (ok) {
      toast.success("Photo deleted.");
      await loadPhotos();
    } else {
      toast.error("Failed to delete photo.");
    }
    setUploading(false);
  };

  const handleSelect = async (photoId: string) => {
    if (!aiId || photoId === selectedPhotoId) return;
    const ok = await selectAIPhoto(photoId, aiId);
    if (ok) {
      setSelectedPhotoId(photoId);
      toast.success("Active photo updated.");
      await loadPhotos();
    } else {
      toast.error("Failed to select photo.");
    }
  };

  const selectedPhotoUrl = photos.find(p => p.id === selectedPhotoId)?.url;

  if (loading) {
    return (
      <div className="rounded-2xl border border-white/50 bg-white/40 backdrop-blur-xl p-12 text-center shadow-xl shadow-emerald-900/5">
        <div className="flex flex-col items-center justify-center space-y-4">
          <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-emerald-600"></div>
          <p className="text-slate-600 font-medium">Loading photos...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="rounded-2xl bg-gradient-to-r from-emerald-900 to-green-800 p-8 text-white shadow-xl shadow-emerald-900/20 relative overflow-hidden">
        <div className="absolute top-0 right-0 p-12 opacity-10">
          <ImageIcon className="w-64 h-64 transform -rotate-12 translate-x-12 -translate-y-12" />
        </div>
        <div className="relative z-10">
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <ImageIcon className="h-8 w-8 text-emerald-400" />
            AI Vision
          </h1>
          <p className="mt-2 text-emerald-100 text-lg max-w-2xl">
            Give your AI a face. Upload photos and choose the one that best represents your assistant.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-6">
          {/* Upload Zone */}
          <div
            className={cn(
              "relative group border-2 border-dashed rounded-2xl p-8 text-center transition-all duration-300 cursor-pointer overflow-hidden flex flex-col items-center justify-center min-h-[200px]",
              uploading
                ? "border-emerald-500 bg-emerald-50/50"
                : "border-slate-300 hover:border-emerald-500 hover:bg-emerald-50/30 bg-white/50"
            )}
            onDrop={handleDrop}
            onDragOver={e => e.preventDefault()}
            onClick={() => !uploading && fileInputRef.current?.click()}
          >
            <div className="relative z-10 flex flex-col items-center justify-center space-y-4">
              <div className={cn(
                "p-4 rounded-full transition-all duration-300",
                uploading ? "bg-emerald-100 animate-pulse" : "bg-emerald-50 group-hover:bg-emerald-100"
              )}>
                {uploading ? (
                  <Loader2 className="h-8 w-8 text-emerald-600 animate-spin" />
                ) : (
                  <Upload className="h-8 w-8 text-emerald-600" />
                )}
              </div>
              <div>
                <h3 className="text-lg font-semibold text-slate-700">
                  {uploading ? "Uploading photo..." : "Upload New Photo"}
                </h3>
                <p className="text-sm text-slate-500 mt-1">
                  Drag & drop or click to select
                </p>
              </div>
            </div>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              ref={fileInputRef}
              onChange={handleFileChange}
              disabled={uploading}
            />
          </div>

          {/* Photo Grid */}
          {photos.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              <AnimatePresence>
                {photos.map(photo => (
                  <motion.div
                    key={photo.id}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    className={cn(
                      "group relative aspect-square rounded-2xl overflow-hidden cursor-pointer border-2 transition-all duration-300",
                      photo.selected
                        ? "border-emerald-500 shadow-lg shadow-emerald-500/20 ring-4 ring-emerald-500/10"
                        : "border-transparent hover:border-emerald-200 shadow-sm"
                    )}
                    onClick={() => handleSelect(photo.id)}
                  >
                    <img
                      src={photo.url}
                      alt="AI Avatar"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                    />

                    {/* Selected Indicator */}
                    {photo.selected && (
                      <div className="absolute inset-0 bg-emerald-500/20 flex items-center justify-center backdrop-blur-[2px]">
                        <div className="bg-white rounded-full p-2 shadow-lg">
                          <Check className="h-6 w-6 text-emerald-600" />
                        </div>
                      </div>
                    )}

                    {/* Hover Actions */}
                    <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex justify-end">
                      <button
                        onClick={(e) => { e.stopPropagation(); handleDelete(photo.id); }}
                        disabled={uploading}
                        className="bg-white/90 hover:bg-red-50 text-slate-600 hover:text-red-600 p-2 rounded-full shadow-sm transition-colors"
                        title="Delete"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 space-y-6">
          {/* Avatar Context Preview */}
          <div className="rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
            <div className="bg-slate-100 p-3 border-b border-slate-200 flex items-center gap-2">
              <span className="text-xs font-medium text-slate-500">Live Preview</span>
            </div>
            <div className="p-6 bg-slate-50 flex flex-col items-center justify-center min-h-[200px]">
              {selectedPhotoUrl ? (
                <div className="flex gap-4 w-full max-w-[280px]">
                  <div className="relative">
                    <div className="h-12 w-12 rounded-full overflow-hidden border-2 border-white shadow-md flex-shrink-0">
                      <img src={selectedPhotoUrl} alt="Avatar" className="w-full h-full object-cover" />
                    </div>
                    <div className="absolute bottom-0 right-0 h-3 w-3 bg-green-500 border-2 border-white rounded-full"></div>
                  </div>
                  <div className="space-y-1 flex-1">
                    <div className="bg-white p-3 rounded-2xl rounded-tl-none shadow-sm border border-slate-100 text-sm text-slate-600">
                      Hello! I'm your new AI assistant. I look great, don't I?
                    </div>
                    <span className="text-xs text-slate-400 ml-1">Just now</span>
                  </div>
                </div>
              ) : (
                <div className="text-center text-slate-400">
                  <div className="h-16 w-16 bg-slate-200 rounded-full mx-auto mb-3 flex items-center justify-center">
                    <ImageIcon className="h-8 w-8 text-slate-300" />
                  </div>
                  <p className="text-sm">Select a photo to see preview</p>
                </div>
              )}
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm">
            <h3 className="font-semibold text-slate-800 mb-4">Why it matters</h3>
            <p className="text-sm text-slate-600 leading-relaxed mb-4">
              A friendly face builds trust. Choose a photo that represents your brand's personality—whether that's professional, casual, or creative.
            </p>
            <div className="bg-emerald-50 rounded-xl p-4">
              <p className="text-xs font-medium text-emerald-800 uppercase tracking-wider mb-2">Recommendation</p>
              <p className="text-sm text-emerald-700">
                Use a high-quality headshot or a clear logo on a simple background for the best results in chat windows.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex justify-end pt-4">
        <ActionButtons
          showSave={false}
          showCustomize={true}
          showTest={true}
          onCustomize={() => {
            if (aiId) window.location.href = `/customize?aiId=${aiId}`;
          }}
        />
      </div>
    </div>
  );
}
