"use client"

import type React from "react"

import { useState, useEffect, useRef } from "react"
import { useSearchParams } from "next/navigation"
import { useUser } from "@/context/UserContext"
import { getResourceLinkCSV, uploadResourceLinkCSVToStorage, upsertResourceLinkCSV, deleteResourceLinkCSV, AIResourceLinkCSV } from "@/lib/supabase"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Upload, Trash2, Link2, FileSpreadsheet, Download, CheckCircle2, Loader2, ExternalLink, MessageSquare, Bot, User } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import HelpButton from "@/components/help-button"
import ActionButtons from "@/components/action-buttons"
import { cn } from "@/lib/utils"

export default function ResourceLinksForm() {
  const searchParams = useSearchParams();
  const aiId = searchParams.get("aiId");
  const { user } = useUser();
  const [isDragging, setIsDragging] = useState(false);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [currentCSV, setCurrentCSV] = useState<AIResourceLinkCSV | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (aiId && user?.id) {
      loadCurrentCSV();
    }
    // eslint-disable-next-line
  }, [aiId, user?.id]);

  async function loadCurrentCSV() {
    setLoading(true);
    const data = await getResourceLinkCSV(aiId!, user!.id);
    setCurrentCSV(data);
    setLoading(false);
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (!aiId || !user?.id) return;
    const file = e.dataTransfer.files?.[0];
    if (file && file.name.endsWith(".csv")) {
      await handleUpload(file);
    } else {
      toast.error("Please upload a .csv file");
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.name.endsWith(".csv")) {
      await handleUpload(file);
    } else {
      toast.error("Please upload a .csv file");
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleUpload = async (file: File) => {
    if (!aiId || !user?.id) return;
    setUploading(true);
    // Remove previous CSV if exists
    if (currentCSV) {
      await deleteResourceLinkCSV(currentCSV.id, currentCSV.file_path);
    }
    const uploadResult = await uploadResourceLinkCSVToStorage(aiId, user.id, file);
    if (!uploadResult) {
      toast.error("Failed to upload CSV file");
      setUploading(false);
      return;
    }
    const dbResult = await upsertResourceLinkCSV(aiId, user.id, {
      url: uploadResult.url,
      file_path: uploadResult.file_path,
      file_name: file.name,
      file_type: file.type,
      file_size: file.size,
    });
    if (!dbResult) {
      toast.error("Failed to save CSV info");
    } else {
      toast.success("CSV uploaded and saved");
      setCurrentCSV(dbResult);
    }
    setUploading(false);
  };

  const handleDelete = async () => {
    if (!currentCSV) return;
    setUploading(true);
    const ok = await deleteResourceLinkCSV(currentCSV.id, currentCSV.file_path);
    if (ok) {
      toast.success("CSV deleted");
      setCurrentCSV(null);
    } else {
      toast.error("Failed to delete CSV");
    }
    setUploading(false);
  };

  // Download sample CSV from public-assets bucket
  const sampleCSVUrl = "https://ksoldxvgeqtkatezdwnv.supabase.co/storage/v1/object/public/public-assets//sample-csv-file-format.csv";

  if (loading) {
    return (
      <div className="rounded-2xl border border-white/50 bg-white/40 backdrop-blur-xl p-12 text-center shadow-xl shadow-emerald-900/5">
        <div className="flex flex-col items-center justify-center space-y-4">
          <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-emerald-600"></div>
          <p className="text-slate-600 font-medium">Loading resources...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="rounded-2xl bg-gradient-to-r from-emerald-900 to-green-800 p-8 text-white shadow-xl shadow-emerald-900/20 relative overflow-hidden">
        <div className="absolute top-0 right-0 p-12 opacity-10">
          <Link2 className="w-64 h-64 transform rotate-12 translate-x-12 -translate-y-12" />
        </div>
        <div className="relative z-10">
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <Link2 className="h-8 w-8 text-emerald-400" />
            Resource Links
          </h1>
          <p className="mt-2 text-emerald-100 text-lg max-w-2xl">
            Upload a CSV of helpful links. Your AI will share these with visitors when they ask for specific resources.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-6">
          <div
            className={cn(
              "relative group border-2 border-dashed rounded-2xl p-12 text-center transition-all duration-300 cursor-pointer overflow-hidden",
              isDragging || uploading
                ? "border-emerald-500 bg-emerald-50/50"
                : "border-slate-300 hover:border-emerald-500 hover:bg-emerald-50/30 bg-white/50"
            )}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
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
                  {uploading ? "Uploading CSV..." : "Upload Resource CSV"}
                </h3>
                <p className="text-sm text-slate-500 mt-1">
                  Drag & drop or click to select
                </p>
              </div>
            </div>
            <input ref={fileInputRef} id="csv-upload" type="file" accept=".csv" className="hidden" onChange={handleFileChange} />
          </div>

          {currentCSV && (
            <div className="flex items-center justify-between p-4 bg-white rounded-xl border border-slate-200 shadow-sm">
              <div className="flex items-center gap-4">
                <div className="p-2 bg-emerald-50 rounded-lg">
                  <FileSpreadsheet className="h-6 w-6 text-emerald-600" />
                </div>
                <div>
                  <a href={currentCSV.url} target="_blank" rel="noopener noreferrer" className="font-medium text-slate-700 hover:text-emerald-600 transition-colors">
                    {currentCSV.file_name}
                  </a>
                  <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                    <span>{(currentCSV.file_size ? (currentCSV.file_size / 1024).toFixed(1) : '?')} KB</span>
                    <span>•</span>
                    <span className="flex items-center gap-1 text-emerald-600">
                      <CheckCircle2 className="h-3 w-3" /> Active
                    </span>
                  </div>
                </div>
              </div>

              <Button
                size="sm"
                variant="ghost"
                onClick={handleDelete}
                disabled={uploading}
                className="text-slate-400 hover:text-red-500 hover:bg-red-50"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 space-y-6">
          {/* Citation Preview Card */}
          <div className="rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden sticky top-6">
            <div className="bg-slate-100 p-3 border-b border-slate-200 flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-emerald-500" />
              <span className="text-xs font-medium text-slate-500">Citation Preview</span>
            </div>
            <div className="p-6 bg-slate-50 space-y-4">

              {/* User Message */}
              <div className="flex gap-3">
                <div className="h-8 w-8 rounded-full bg-slate-200 flex items-center justify-center flex-shrink-0">
                  <User className="h-4 w-4 text-slate-500" />
                </div>
                <div className="bg-white p-3 rounded-2xl rounded-tl-none shadow-sm border border-slate-100 text-sm text-slate-600">
                  Do you have a price list I can see?
                </div>
              </div>

              {/* AI Response */}
              <div className="flex gap-3 flex-row-reverse">
                <div className="h-8 w-8 rounded-full bg-emerald-100 flex items-center justify-center flex-shrink-0">
                  <Bot className="h-4 w-4 text-emerald-600" />
                </div>
                <div className="bg-white p-3 rounded-2xl rounded-tr-none shadow-sm border border-slate-100 text-sm text-slate-600 w-full">
                  <p className="mb-2">Yes, here is the pricing information you requested:</p>

                  {/* Citation Card */}
                  <div className="flex items-center gap-3 p-3 rounded-xl bg-emerald-50 border border-emerald-100 hover:bg-emerald-100/50 transition-colors cursor-pointer group">
                    <div className="h-8 w-8 rounded-lg bg-white flex items-center justify-center shadow-sm text-emerald-600">
                      <FileSpreadsheet className="h-4 w-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-emerald-900 truncate">Pricing Sheet 2024</p>
                      <p className="text-xs text-emerald-700/70 truncate">Source: {currentCSV?.file_name || "resources.csv"}</p>
                    </div>
                    <ExternalLink className="h-4 w-4 text-emerald-400 group-hover:text-emerald-600" />
                  </div>
                </div>
              </div>

              <p className="text-xs text-center text-slate-400 pt-2">
                How your AI shares links from this CSV
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm">
            <h3 className="font-semibold text-slate-800 mb-4">Need a template?</h3>
            <p className="text-sm text-slate-600 mb-6">
              Download our sample CSV file to ensure your links are formatted correctly for the AI to understand.
            </p>
            <Button
              variant="outline"
              className="w-full border-emerald-200 text-emerald-700 hover:bg-emerald-50 hover:border-emerald-300"
              asChild
            >
              <a href={sampleCSVUrl} download target="_blank" rel="noopener noreferrer">
                <Download className="h-4 w-4 mr-2" />
                Download Sample CSV
              </a>
            </Button>
          </div>
        </div>
      </div>

      <div className="flex justify-end pt-4">
        <ActionButtons
          showCustomize={true}
          onCustomize={() => {
            if (aiId) window.location.href = `/customize?aiId=${aiId}`;
          }}
          showSave={false} saving={uploading}
        />
      </div>
    </div>
  );
}
