"use client";

import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link2, FileText, Trash2, Copy, Check, ChevronDown, ChevronUp, Loader2 } from "lucide-react";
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
  <div className={cn("flex items-center gap-4 p-4 rounded-xl border transition-all", color)}>
    <div className="p-3 bg-white rounded-lg shadow-sm">
      <Icon className="w-6 h-6 text-gray-700" />
    </div>
    <div>
      <p className="text-2xl font-bold text-gray-900">
        {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : value.toLocaleString()}
      </p>
      <p className="text-xs text-gray-500 uppercase tracking-wider">{label}</p>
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

  return (
    <Card className="border-gray-100 shadow-sm">
      <CardHeader className="pb-4">
        <CardTitle className="text-lg font-bold text-gray-900">Knowledge Base</CardTitle>
        <CardDescription>Crawled pages and indexed files powering your AI</CardDescription>
      </CardHeader>
      <CardContent>
        {/* Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
          <MetricCard
            icon={Link2}
            label="Links Crawled"
            value={urlsCrawled?.length ?? 0}
            loading={loading}
            color="bg-blue-50 border-blue-100"
          />
          <MetricCard
            icon={FileText}
            label="Files Indexed"
            value={filesIndexed ?? 0}
            loading={loading}
            color="bg-green-50 border-green-100"
          />
        </div>

        {/* URL List */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-sm font-semibold text-gray-700">Crawled URLs</h4>
            {selectedUrls.length > 0 && (
              <Button
                variant="destructive"
                size="sm"
                disabled={removing}
                onClick={handleRemove}
                className="h-8"
              >
                {removing ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-1" />
                ) : (
                  <Trash2 className="w-4 h-4 mr-1" />
                )}
                Remove ({selectedUrls.length})
              </Button>
            )}
          </div>

          {loading ? (
            <div className="space-y-2">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-10 bg-gray-100 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : urlsCrawled.length === 0 ? (
            <div className="text-center py-8 text-gray-400 text-sm">
              No URLs crawled yet
            </div>
          ) : (
            <div className="space-y-2">
              {visibleUrls.map((url, idx) => {
                let domain = "";
                try {
                  domain = new URL(url).hostname.replace("www.", "");
                } catch {
                  domain = url;
                }

                const isSelected = selectedUrls.includes(url);

                return (
                  <div
                    key={idx}
                    className={cn(
                      "flex items-center gap-3 p-3 rounded-lg border transition-all",
                      isSelected
                        ? "bg-red-50 border-red-200"
                        : "bg-gray-50 border-gray-100 hover:bg-gray-100"
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => handleCheckboxChange(url)}
                      className="rounded border-gray-300"
                    />
                    <img
                      src={`https://www.google.com/s2/favicons?domain=${domain}&sz=32`}
                      alt=""
                      className="w-5 h-5 rounded"
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.display = "none";
                      }}
                    />
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 text-sm text-gray-700 hover:text-indigo-600 truncate"
                    >
                      <span className="font-medium">{domain}</span>
                      <span className="text-gray-400 ml-1">
                        {url.length > 60 ? "..." + url.slice(-40) : ""}
                      </span>
                    </a>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0"
                      onClick={() => handleCopy(url)}
                    >
                      {copiedUrl === url ? (
                        <Check className="w-4 h-4 text-green-600" />
                      ) : (
                        <Copy className="w-4 h-4 text-gray-400" />
                      )}
                    </Button>
                  </div>
                );
              })}

              {urlsCrawled.length > 5 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full text-gray-500"
                  onClick={() => setShowAll(!showAll)}
                >
                  {showAll ? (
                    <>
                      <ChevronUp className="w-4 h-4 mr-1" /> Show Less
                    </>
                  ) : (
                    <>
                      <ChevronDown className="w-4 h-4 mr-1" /> Show All ({urlsCrawled.length})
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
