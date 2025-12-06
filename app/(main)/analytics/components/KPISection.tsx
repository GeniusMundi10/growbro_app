"use client";

import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { MessageSquare, Users, Clock, Zap, TrendingUp, Target, ArrowUp, ArrowDown, Minus, ThumbsUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";

interface KPISectionProps {
  totalMessages: number;
  totalConversations: number;
  totalLeads: number;
  avgConversationDuration: number;
  avgResponseTime: number;
  conversionRate: number;
  msgsPerConvo: number;
  period: string;
  goodChats: number;
  badChats: number;
  trendMessages?: number;
  trendConversations?: number;
  trendLeads?: number;
  trendDuration?: number;
  trendResponseTime?: number;
  trendConversion?: number;
  trendMsgsPerConvo?: number;
}

const formatDuration = (min: number) => `${min.toFixed(1)} min`;

const TrendIndicator = ({ value, inverse = false }: { value?: number; inverse?: boolean }) => {
  if (value === undefined) return null;
  const isZero = value === 0;
  const isPositive = value > 0;

  let colorClass = "text-gray-400 dark:text-gray-500";
  let bgClass = "bg-gray-100 dark:bg-gray-800";
  let Icon = Minus;

  if (!isZero) {
    if (inverse) {
      colorClass = isPositive ? "text-red-600 dark:text-red-400" : "text-green-600 dark:text-green-400";
      bgClass = isPositive ? "bg-red-50 dark:bg-red-900/30" : "bg-green-50 dark:bg-green-900/30";
    } else {
      colorClass = isPositive ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400";
      bgClass = isPositive ? "bg-green-50 dark:bg-green-900/30" : "bg-red-50 dark:bg-red-900/30";
    }
    Icon = isPositive ? ArrowUp : ArrowDown;
  }

  return (
    <div className={cn("inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold", bgClass, colorClass)}>
      <Icon className="w-3 h-3" />
      {Math.abs(value)}%
    </div>
  );
};

// Spacious KPI Card with dark mode
const KPICard = ({
  title,
  value,
  icon: Icon,
  trend,
  inverseTrend = false,
  iconColor = "text-green-600 dark:text-green-400",
  iconBg = "bg-green-50 dark:bg-green-900/30"
}: {
  title: string;
  value: string | number;
  icon: any;
  trend?: number;
  inverseTrend?: boolean;
  iconColor?: string;
  iconBg?: string;
}) => (
  <motion.div
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.3 }}
  >
    <Card className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-sm hover:shadow-md dark:hover:shadow-gray-900/50 transition-all duration-200 overflow-hidden h-full">
      <CardContent className="p-6">
        <div className="flex items-center justify-between mb-4">
          <div className={cn("p-3 rounded-xl", iconBg)}>
            <Icon className={cn("h-5 w-5", iconColor)} />
          </div>
          <TrendIndicator value={trend} inverse={inverseTrend} />
        </div>
        <div>
          <span className="text-3xl font-bold text-gray-900 dark:text-white tracking-tight">{value}</span>
          <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mt-1">{title}</p>
        </div>
      </CardContent>
    </Card>
  </motion.div>
);

const KPISection: React.FC<KPISectionProps> = ({
  totalMessages,
  totalConversations,
  totalLeads,
  avgConversationDuration,
  avgResponseTime,
  conversionRate,
  msgsPerConvo,
  period,
  goodChats,
  badChats,
  trendMessages,
  trendConversations,
  trendLeads,
  trendDuration,
  trendResponseTime,
  trendConversion,
  trendMsgsPerConvo,
}) => {
  return (
    <div className="space-y-8 mb-10">
      {/* Hero KPI Banner - Brand Green */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-green-600 via-green-500 to-emerald-600 dark:from-green-700 dark:via-green-600 dark:to-emerald-700 text-white shadow-xl"
      >
        <div className="absolute top-0 right-0 -mr-20 -mt-20 h-64 w-64 rounded-full bg-white/10 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 -ml-20 -mb-20 h-64 w-64 rounded-full bg-green-400/20 blur-3xl pointer-events-none" />

        <div className="relative z-10 p-8 lg:p-10 flex flex-col lg:flex-row items-center justify-between gap-8">
          {/* Main KPI: Leads */}
          <div className="text-center lg:text-left">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-1.5 text-sm font-medium backdrop-blur-md border border-white/20 text-green-50 mb-4">
              <Target className="h-4 w-4" />
              <span>Primary Metric • {period}</span>
            </div>
            <div className="flex items-baseline gap-4 flex-wrap justify-center lg:justify-start">
              <span className="text-6xl lg:text-7xl font-black tracking-tight">{totalLeads}</span>
              {trendLeads !== undefined && trendLeads !== 0 && (
                <div className={cn(
                  "flex items-center gap-1 px-3 py-1.5 rounded-full text-sm font-bold",
                  trendLeads > 0 ? "bg-white/20 text-white" : "bg-red-400/30 text-red-100"
                )}>
                  {trendLeads > 0 ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />}
                  {Math.abs(trendLeads)}% vs prev
                </div>
              )}
            </div>
            <p className="text-xl text-green-100 mt-3 font-medium">Total Leads Generated</p>
          </div>

          {/* Secondary Hero Stats */}
          <div className="grid grid-cols-2 gap-6">
            <div className="bg-white/15 backdrop-blur-sm rounded-2xl p-5 border border-white/10 text-center min-w-[140px]">
              <div className="flex items-center justify-center gap-2 mb-3">
                <Zap className="h-5 w-5 text-yellow-300" />
              </div>
              <span className="text-4xl font-bold block">{conversionRate.toFixed(1)}%</span>
              <span className="text-sm font-medium text-green-100 mt-1 block">Conversion Rate</span>
            </div>
            <div className="bg-white/15 backdrop-blur-sm rounded-2xl p-5 border border-white/10 text-center min-w-[140px]">
              <div className="flex items-center justify-center gap-2 mb-3">
                <ThumbsUp className="h-5 w-5 text-green-200" />
              </div>
              <span className="text-4xl font-bold block">{goodChats}</span>
              <span className="text-sm font-medium text-green-100 mt-1 block">Positive Feedback</span>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Secondary KPI Grid - More Spacious with Dark Mode */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        <KPICard
          title="Total Messages"
          value={totalMessages.toLocaleString()}
          icon={MessageSquare}
          trend={trendMessages}
          iconColor="text-blue-600 dark:text-blue-400"
          iconBg="bg-blue-50 dark:bg-blue-900/30"
        />
        <KPICard
          title="Conversations"
          value={totalConversations.toLocaleString()}
          icon={Users}
          trend={trendConversations}
          iconColor="text-green-600 dark:text-green-400"
          iconBg="bg-green-50 dark:bg-green-900/30"
        />
        <KPICard
          title="Avg Duration"
          value={formatDuration(avgConversationDuration)}
          icon={Clock}
          trend={trendDuration}
          iconColor="text-amber-600 dark:text-amber-400"
          iconBg="bg-amber-50 dark:bg-amber-900/30"
        />
        <KPICard
          title="Response Time"
          value={`${avgResponseTime.toFixed(1)}s`}
          icon={Zap}
          trend={trendResponseTime}
          inverseTrend
          iconColor="text-purple-600 dark:text-purple-400"
          iconBg="bg-purple-50 dark:bg-purple-900/30"
        />
        <KPICard
          title="Msgs per Conversation"
          value={msgsPerConvo.toFixed(1)}
          icon={TrendingUp}
          trend={trendMsgsPerConvo}
          iconColor="text-cyan-600 dark:text-cyan-400"
          iconBg="bg-cyan-50 dark:bg-cyan-900/30"
        />
        <KPICard
          title="Conversion Rate"
          value={`${conversionRate.toFixed(1)}%`}
          icon={Target}
          trend={trendConversion}
          iconColor="text-rose-600 dark:text-rose-400"
          iconBg="bg-rose-50 dark:bg-rose-900/30"
        />
      </div>
    </div>
  );
};

export default KPISection;
