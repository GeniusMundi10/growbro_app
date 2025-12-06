"use client";

import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link2, FileText, Trash2, Copy, Check, ChevronDown, ChevronUp, Loader2, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";

interface CrawlAnalyticsCardProps {
  totalPagesCrawled: number;
  filesIndexed: number;
  urlsCrawled: string[];
  loading: boolean;
  aiId: string;
  urlToAiMap?: Record<string, string>;
  onUrlsRemoved?: () => void;
}

const MetricCard = ({
  icon: Icon,
  label,
  value,
  loading,
  color,
}: {
  icon: any;
  label: string;
  value: number;
  loading: boolean;
  color: string;
}) => (
  <div className={cn("flex items-center gap-4 p-5 rounded-xl border transition-all", color)}>
    <div className="p-3 bg-white dark:bg-gray-800 rounded-lg shadow-sm">
      <Icon className="w-6 h-6 text-gray-700 dark:text-gray-300" />
    </div>
    <div>
      <p className="text-3xl font-bold text-gray-900 dark:text-white">
        {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : value.toLocaleString()}
      </p>
      <p className="text-sm text-gray-500 dark:text-gray-400 font-medium mt-0.5">{label}</p>
    </div>
  </div>
);

const CrawlAnalyticsCard: React.FC<CrawlAnalyticsCardProps> = ({
  totalPagesCrawled,
  filesIndexed,
  urlsCrawled,
  loading,
  aiId,
  urlToAiMap = {},
  onUrlsRemoved,
}) => {
  const [showAll, setShowAll] = useState(false);
  const [selectedUrls, setSelectedUrls] = useState<string[]>([]);
  const [removing, setRemoving] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  const visibleUrls = showAll ? urlsCrawled : urlsCrawled.slice(0, 5);

  const handleCheckboxChange = (url: string) => {
    setSelectedUrls((prev) =>
      prev.includes(url) ? prev.filter((u) => u !== url) : [...prev, url]
    );
  };

  const handleCopy = async (url: string) => {
    await navigator.clipboard.writeText(url);
    setCopiedUrl(url);
    setTimeout(() => setCopiedUrl(null), 2000);
  };

  const handleRemove = async () => {
    if (selectedUrls.length === 0) return;
    setRemoving(true);

    try {
      const { deleteAIWebsiteByUrl } = await import("@/lib/supabase");

      const urlsByAi: Record<string, string[]> = {};
      for (const url of selectedUrls) {
        const targetAiId = urlToAiMap[url] || aiId;
        if (!urlsByAi[targetAiId]) urlsByAi[targetAiId] = [];
        urlsByAi[targetAiId].push(url);

        try {
          await deleteAIWebsiteByUrl(targetAiId, url);
        } catch (err) {
          console.warn(`Failed to remove URL from ai_website table: ${err}`);
        }
      }

      const promises = Object.entries(urlsByAi).map(([id, urls]) =>
        fetch("https://growbro-vectorstore-worker.fly.dev/remove-urls", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ai_id: id, urls_to_remove: urls }),
        }).then((res) => res.json())
      );

      await Promise.all(promises);
      setSelectedUrls([]);
      if (typeof onUrlsRemoved === "function") onUrlsRemoved();
    } catch (e) {
      console.error("Failed to remove URLs:", e);
      alert("Failed to remove URLs. Please try again.");
    } finally {
      setRemoving(false);
    }
  };

  // Helper to get page title from URL
  const getPageInfo = (url: string) => {
    try {
      const urlObj = new URL(url);
      const domain = urlObj.hostname.replace("www.", "");
      const path = urlObj.pathname;

      // Try to create a readable title from the path
      let title = path
        .split("/")
        .filter(Boolean)
        .pop() || "Home";

      // Clean up the title
      title = title
        .replace(/[-_]/g, " ")
        .replace(/\.[^.]+$/, "") // Remove file extension
        .replace(/\b\w/g, (c) => c.toUpperCase()); // Title case

      if (title === "Home" || title === "") {
        title = "Homepage";
      }

      return { domain, path, title };
    } catch {
      return { domain: url, path: "", title: "Page" };
    }
  };

  return (
    <Card className="border-gray-100 dark:border-gray-800 shadow-sm bg-white dark:bg-gray-900">
      <CardHeader className="pb-4">
        <CardTitle className="text-lg font-bold text-gray-900 dark:text-white">Knowledge Base</CardTitle>
        <CardDescription className="dark:text-gray-400">Crawled pages and indexed files powering your AI</CardDescription>
      </CardHeader>
      <CardContent>
        {/* Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
          <MetricCard
            icon={Link2}
            label="Links Crawled"
            value={urlsCrawled?.length ?? 0}
            loading={loading}
            color="bg-blue-50 dark:bg-blue-900/20 border-blue-100 dark:border-blue-800"
          />
          <MetricCard
            icon={FileText}
            label="Files Indexed"
            value={filesIndexed ?? 0}
            loading={loading}
            color="bg-green-50 dark:bg-green-900/20 border-green-100 dark:border-green-800"
          />
        </div>

        {/* URL List */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h4 className="text-sm font-bold text-gray-900 dark:text-white">Crawled URLs</h4>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Select URLs to remove from your AI&apos;s knowledge base</p>
            </div>
            {selectedUrls.length > 0 && (
              <Button
                variant="destructive"
                size="sm"
                disabled={removing}
                onClick={handleRemove}
              >
                {removing ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                ) : (
                  <Trash2 className="w-4 h-4 mr-2" />
                )}
                Remove {selectedUrls.length} Selected
              </Button>
            )}
          </div>

          {loading ? (
            <div className="space-y-3">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-16 bg-gray-100 dark:bg-gray-800 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : urlsCrawled.length === 0 ? (
            <div className="text-center py-12 text-gray-400 dark:text-gray-500 text-sm bg-gray-50 dark:bg-gray-800/50 rounded-xl border border-dashed border-gray-200 dark:border-gray-700">
              <Link2 className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p>No URLs crawled yet</p>
              <p className="text-xs mt-1">Add websites in the Manage AI section</p>
            </div>
          ) : (
            <div className="space-y-2">
              {visibleUrls.map((url, idx) => {
                const { domain, path, title } = getPageInfo(url);
                const isSelected = selectedUrls.includes(url);

                return (
                  <div
                    key={idx}
                    className={cn(
                      "flex items-start gap-4 p-4 rounded-xl border transition-all",
                      isSelected
                        ? "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800 ring-1 ring-red-200 dark:ring-red-800"
                        : "bg-white dark:bg-gray-800/50 border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 hover:border-gray-200 dark:hover:border-gray-600"
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => handleCheckboxChange(url)}
                      className="mt-1 rounded border-gray-300 dark:border-gray-600 text-red-600 focus:ring-red-500 dark:bg-gray-700"
                    />

                    <img
                      src={`https://www.google.com/s2/favicons?domain=${domain}&sz=32`}
                      alt=""
                      className="w-8 h-8 rounded-lg mt-0.5 bg-gray-100 dark:bg-gray-700"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 24 24' fill='none' stroke='%239ca3af' stroke-width='2'%3E%3Cpath d='M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71'/%3E%3Cpath d='M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71'/%3E%3C/svg%3E";
                      }}
                    />

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-gray-900 dark:text-white truncate">{title}</span>
                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-gray-400 dark:text-gray-500 hover:text-green-600 dark:hover:text-green-400 transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                      <p className="text-sm text-gray-500 dark:text-gray-400 truncate mt-0.5">
                        <span className="font-medium text-green-600 dark:text-green-400">{domain}</span>
                        <span className="text-gray-400 dark:text-gray-500">{path}</span>
                      </p>
                      <p className="text-xs text-gray-400 dark:text-gray-500 mt-1 truncate">{url}</p>
                    </div>

                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0 shrink-0"
                      onClick={() => handleCopy(url)}
                    >
                      {copiedUrl === url ? (
                        <Check className="w-4 h-4 text-green-600 dark:text-green-400" />
                      ) : (
                        <Copy className="w-4 h-4 text-gray-400 dark:text-gray-500" />
                      )}
                    </Button>
                  </div>
                );
              })}

              {urlsCrawled.length > 5 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full text-gray-500 dark:text-gray-400 mt-2"
                  onClick={() => setShowAll(!showAll)}
                >
                  {showAll ? (
                    <>
                      <ChevronUp className="w-4 h-4 mr-2" /> Show Less
                    </>
                  ) : (
                    <>
                      <ChevronDown className="w-4 h-4 mr-2" /> Show All {urlsCrawled.length} URLs
                    </>
                  )}
                </Button>
              )}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default CrawlAnalyticsCard;
