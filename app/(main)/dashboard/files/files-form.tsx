"use client";

import { useState, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { useUser } from "@/context/UserContext";
import { getAIFiles, uploadAIFileToStorage, upsertAIFile, deleteAIFile, AIFile, supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Files as FilesIcon, Upload, Trash2, FileText, FileSpreadsheet, FileCode, File, CheckCircle2, AlertCircle, Loader2, BrainCircuit, ScanLine } from "lucide-react";
import HelpButton from "@/components/help-button";
import ActionButtons from "@/components/action-buttons";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";

const WORKER_API_URL = process.env.NEXT_PUBLIC_WORKER_API_URL || "https://growbro-vectorstore-worker.fly.dev";

export default function FilesForm() {
  const searchParams = useSearchParams();
  const aiId = searchParams.get("aiId");
  const { user } = useUser();
  const [files, setFiles] = useState<AIFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [processingFile, setProcessingFile] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (aiId) {
      loadFiles();
    }
    // eslint-disable-next-line
  }, [aiId]);

  async function loadFiles() {
    setLoading(true);
    const data = await getAIFiles(aiId!);
    setFiles(data);
    setLoading(false);
  }

  const getFileIcon = (fileName: string) => {
    const ext = fileName.split('.').pop()?.toLowerCase();
    if (['doc', 'docx', 'txt', 'rtf', 'pdf'].includes(ext || '')) return <FileText className="h-6 w-6 text-blue-500" />;
    if (['xls', 'xlsx', 'csv'].includes(ext || '')) return <FileSpreadsheet className="h-6 w-6 text-green-500" />;
    if (['json', 'xml', 'js', 'ts', 'py'].includes(ext || '')) return <FileCode className="h-6 w-6 text-amber-500" />;
    return <File className="h-6 w-6 text-slate-400" />;
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const filesList = e.target.files;
    if (!filesList || !aiId || !user?.id) return;
    setUploading(true);

    const uploadedFiles = [];

    for (let i = 0; i < filesList.length; i++) {
      const file = filesList[i];
      setProcessingFile(file.name); // Start animation

      const uploadResult = await uploadAIFileToStorage(aiId, file);
      if (!uploadResult) {
        toast.error(`Failed to upload file: ${file.name}`);
        continue;
      }

      uploadedFiles.push({
        file,
        uploadResult,
        fileInfo: {
          url: uploadResult.url,
          file_path: uploadResult.file_path,
          file_name: file.name,
          file_type: file.type,
          file_size: file.size,
        }
      });

      toast.success(`Uploaded to storage: ${file.name}`);
    }

    if (aiId && uploadedFiles.length > 0) {
      try {
        const processingToast = toast.loading("Processing files for your AI knowledge base...");
        const uploadedFileUrls = uploadedFiles.map(f => f.uploadResult.url);

        const response = await fetch(`${WORKER_API_URL}/add-files`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ai_id: aiId, file_urls: uploadedFileUrls })
        });

        const result = await response.json();
        toast.dismiss(processingToast);

        if (response.ok) {
          let successCount = 0;
          for (const uploadedFile of uploadedFiles) {
            const dbResult = await upsertAIFile(aiId, user.id, uploadedFile.fileInfo);
            if (dbResult) successCount++;
            else toast.error(`Failed to save file info for: ${uploadedFile.file.name}`);
          }
          toast.success(`Successfully processed ${result.analytics?.successfully_processed || 0} files`);
          loadFiles();
        } else {
          toast.error(`Error processing files: ${result.message || 'Unknown error'}`);
        }
      } catch (error) {
        console.error('Error calling /add-files API:', error);
        toast.error('Failed to process files for AI knowledge base');
      }
    }

    if (fileInputRef.current) fileInputRef.current.value = '';
    setUploading(false);
    setProcessingFile(null); // Stop animation
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!aiId || !user?.id) return;
    const filesList = e.dataTransfer.files;
    setUploading(true);

    const uploadedFileUrls = [];

    for (let i = 0; i < filesList.length; i++) {
      const file = filesList[i];
      setProcessingFile(file.name); // Start animation

      const uploadResult = await uploadAIFileToStorage(aiId, file);
      if (!uploadResult) {
        toast.error(`Failed to upload file: ${file.name}`);
        continue;
      }
      const dbResult = await upsertAIFile(aiId, user.id, {
        url: uploadResult.url,
        file_path: uploadResult.file_path,
        file_name: file.name,
        file_type: file.type,
        file_size: file.size,
      });
      if (!dbResult) {
        toast.error(`Failed to save file info: ${file.name}`);
      } else {
        toast.success(`Uploaded: ${file.name}`);
        uploadedFileUrls.push(uploadResult.url);
      }
    }

    if (aiId && uploadedFileUrls.length > 0) {
      try {
        const processingToast = toast.loading("Processing files for your AI knowledge base...");
        const response = await fetch(`${WORKER_API_URL}/add-files`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ai_id: aiId, file_urls: uploadedFileUrls })
        });
        const result = await response.json();
        toast.dismiss(processingToast);

        if (result.status === "success") {
          toast.success(`Added ${result.added_count} file(s) to your knowledge base`);
        } else {
          toast.error(`Failed to process files: ${result.message || "Unknown error"}`);
        }
      } catch (error) {
        console.error("Error adding files to vectorstore:", error);
        toast.error("Failed to process files. Please try again later.");
      }
    }

    await loadFiles();
    setUploading(false);
    setProcessingFile(null); // Stop animation
  };

  const handleDelete = async (file: AIFile) => {
    setUploading(true);
    const ok = await deleteAIFile(file.id, file.file_path);
    if (!ok) {
      toast.error("Failed to delete file from storage.");
      setUploading(false);
      return;
    }

    try {
      const response = await fetch(`${WORKER_API_URL}/remove-files`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ai_id: aiId, file_urls: [file.url] })
      });
      const result = await response.json();

      if (response.ok && result.status === 'success') {
        toast.success(`File deleted and removed from AI knowledge base.`);
      } else {
        toast.error("File deleted from storage but may still appear in AI responses.");
      }
      await loadFiles();
    } catch (error) {
      toast.error("File deleted from storage but may still appear in AI responses.");
      await loadFiles();
    }
    setUploading(false);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="rounded-2xl bg-gradient-to-r from-emerald-900 to-green-800 p-8 text-white shadow-xl shadow-emerald-900/20 relative overflow-hidden">
        <div className="absolute top-0 right-0 p-12 opacity-10">
          <FilesIcon className="w-64 h-64 transform rotate-12 translate-x-12 -translate-y-12" />
        </div>
        <div className="relative z-10">
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <FilesIcon className="h-8 w-8 text-emerald-400" />
            Knowledge Base
          </h1>
          <p className="mt-2 text-emerald-100 text-lg max-w-2xl">
            Upload documents to train your AI. It will read and understand these files to answer customer questions accurately.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Upload Area */}
        <div className="lg:col-span-8 space-y-6">
          <div
            className={cn(
              "relative group border-2 border-dashed rounded-2xl p-12 text-center transition-all duration-300 cursor-pointer overflow-hidden",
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
                uploading ? "bg-emerald-100" : "bg-emerald-50 group-hover:bg-emerald-100"
              )}>
                {uploading ? (
                  <div className="relative">
                    <BrainCircuit className="h-8 w-8 text-emerald-600 animate-pulse" />
                    <motion.div
                      className="absolute inset-0 border-2 border-emerald-400 rounded-full"
                      animate={{ scale: [1, 1.5, 1], opacity: [1, 0, 1] }}
                      transition={{ duration: 2, repeat: Infinity }}
                    />
                  </div>
                ) : (
                  <Upload className="h-8 w-8 text-emerald-600" />
                )}
              </div>
              <div>
                <h3 className="text-lg font-semibold text-slate-700">
                  {uploading ? (
                    <span className="flex items-center gap-2">
                      Processing {processingFile && <span className="text-emerald-600 italic">"{processingFile}"</span>}
                      <span className="flex gap-1">
                        <motion.span animate={{ opacity: [0, 1, 0] }} transition={{ duration: 1.5, repeat: Infinity, delay: 0 }}>.</motion.span>
                        <motion.span animate={{ opacity: [0, 1, 0] }} transition={{ duration: 1.5, repeat: Infinity, delay: 0.5 }}>.</motion.span>
                        <motion.span animate={{ opacity: [0, 1, 0] }} transition={{ duration: 1.5, repeat: Infinity, delay: 1 }}>.</motion.span>
                      </span>
                    </span>
                  ) : (
                    "Click or drag files to upload"
                  )}
                </h3>
                <p className="text-sm text-slate-500 mt-1">
                  Supports PDF, DOC, TXT, CSV, XLS (Max 10MB)
                </p>
              </div>
            </div>

            {/* Scanning Effect Overlay */}
            {uploading && (
              <motion.div
                className="absolute inset-0 bg-gradient-to-b from-transparent via-emerald-500/10 to-transparent h-1/2 w-full pointer-events-none"
                animate={{ top: ["-50%", "150%"] }}
                transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
              />
            )}

            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={handleFileChange}
              accept=".doc,.docx,.txt,.xls,.xlsx,.pdf,.csv,.md,.rtf,.ppt,.pptx,.json,.xml"
              disabled={uploading}
            />
          </div>

          {/* File List */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
              Uploaded Documents
              <span className="text-sm font-normal text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                {files.length}
              </span>
            </h3>

            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map(i => (
                  <div key={i} className="h-16 bg-slate-100 rounded-xl animate-pulse" />
                ))}
              </div>
            ) : files.length === 0 ? (
              <div className="text-center py-12 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                <FilesIcon className="h-12 w-12 text-slate-300 mx-auto mb-3" />
                <p className="text-slate-500">No documents uploaded yet.</p>
              </div>
            ) : (
              <div className="grid gap-3">
                <AnimatePresence>
                  {files.map((file) => (
                    <motion.div
                      key={file.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      className="group flex items-center justify-between p-4 bg-white rounded-xl border border-slate-200 shadow-sm hover:shadow-md hover:border-emerald-200 transition-all"
                    >
                      <div className="flex items-center gap-4 overflow-hidden">
                        <div className="p-2 bg-slate-50 rounded-lg group-hover:bg-emerald-50 transition-colors">
                          {getFileIcon(file.file_name)}
                        </div>
                        <div className="min-w-0">
                          <a
                            href={file.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-medium text-slate-700 hover:text-emerald-600 truncate block transition-colors"
                          >
                            {file.file_name}
                          </a>
                          <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                            <span>{(file.file_size ? (file.file_size / 1024).toFixed(1) : '?')} KB</span>
                            <span>•</span>
                            <span className="flex items-center gap-1 text-emerald-600">
                              <CheckCircle2 className="h-3 w-3" /> Processed
                            </span>
                          </div>
                        </div>
                      </div>

                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDelete(file)}
                        disabled={uploading}
                        className="text-slate-400 hover:text-red-500 hover:bg-red-50 opacity-0 group-hover:opacity-100 transition-all"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </div>
        </div>

        {/* Sidebar Info */}
        <div className="lg:col-span-4 space-y-6">
          <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm">
            <h3 className="font-semibold text-slate-800 mb-4 flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-emerald-500" />
              Best Practices
            </h3>
            <ul className="space-y-4 text-sm text-slate-600">
              <li className="flex gap-3">
                <span className="h-6 w-6 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0 text-xs font-bold">1</span>
                <span>Upload clear, text-based documents (PDFs with selectable text are best).</span>
              </li>
              <li className="flex gap-3">
                <span className="h-6 w-6 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0 text-xs font-bold">2</span>
                <span>Include pricing lists, FAQs, and service descriptions.</span>
              </li>
              <li className="flex gap-3">
                <span className="h-6 w-6 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0 text-xs font-bold">3</span>
                <span>Avoid scanned images or handwritten notes as the AI cannot read them.</span>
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
          showSave={false} saving={uploading}
        />
      </div>
    </div>
  );
}
