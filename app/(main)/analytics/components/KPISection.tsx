"use client";

import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { MessageSquare, Users, User, Clock, ThumbsUp, ArrowUp, ArrowDown, Minus, TrendingUp, Zap, Target } from "lucide-react";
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

  let colorClass = "text-gray-400";
  let bgClass = "bg-gray-100";
  let Icon = Minus;

  if (!isZero) {
    if (inverse) {
      colorClass = isPositive ? "text-red-600" : "text-green-600";
      bgClass = isPositive ? "bg-red-50" : "bg-green-50";
    } else {
      colorClass = isPositive ? "text-green-600" : "text-red-600";
      bgClass = isPositive ? "bg-green-50" : "bg-red-50";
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

// Mini KPI Card for the secondary grid
const MiniKPICard = ({
  title,
  value,
  icon: Icon,
  trend,
  inverseTrend = false,
  iconColor = "text-indigo-600",
  iconBg = "bg-indigo-50"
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
    <Card className="bg-white border border-gray-100 shadow-sm hover:shadow-md transition-all duration-200 overflow-hidden group">
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-2">
              {title}
            </p>
            <div className="flex items-baseline gap-3">
              <span className="text-2xl font-bold text-gray-900 tracking-tight">{value}</span>
              <TrendIndicator value={trend} inverse={inverseTrend} />
            </div>
          </div>
          <div className={cn("p-2.5 rounded-xl transition-transform group-hover:scale-110", iconBg)}>
            <Icon className={cn("h-5 w-5", iconColor)} />
          </div>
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
    <div className="space-y-6 mb-8">
      {/* Hero KPI Banner */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-600 via-purple-600 to-indigo-700 text-white shadow-xl"
      >
        <div className="absolute top-0 right-0 -mr-20 -mt-20 h-64 w-64 rounded-full bg-white/10 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 -ml-20 -mb-20 h-64 w-64 rounded-full bg-purple-500/20 blur-3xl pointer-events-none" />

        <div className="relative z-10 p-8 flex flex-col lg:flex-row items-center justify-between gap-8">
          {/* Main KPI: Leads */}
          <div className="text-center lg:text-left">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium backdrop-blur-md border border-white/20 text-indigo-100 mb-4">
              <Target className="h-3 w-3" />
              <span>Primary Metric • {period}</span>
            </div>
            <div className="flex items-baseline gap-4">
              <span className="text-6xl lg:text-7xl font-black tracking-tight">{totalLeads}</span>
              {trendLeads !== undefined && trendLeads !== 0 && (
                <div className={cn(
                  "flex items-center gap-1 px-3 py-1.5 rounded-full text-sm font-bold",
                  trendLeads > 0 ? "bg-green-400/20 text-green-100" : "bg-red-400/20 text-red-100"
                )}>
                  {trendLeads > 0 ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />}
                  {Math.abs(trendLeads)}% vs prev
                </div>
              )}
            </div>
            <p className="text-xl text-indigo-100 mt-2 font-medium">Total Leads Generated</p>
          </div>

          {/* Secondary Hero Stats */}
          <div className="grid grid-cols-2 gap-4 lg:gap-6">
            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/10 text-center min-w-[120px]">
              <div className="flex items-center justify-center gap-2 mb-2">
                <Zap className="h-4 w-4 text-yellow-300" />
                <span className="text-xs font-medium text-indigo-200 uppercase tracking-wider">Conversion</span>
              </div>
              <span className="text-3xl font-bold">{conversionRate.toFixed(1)}%</span>
            </div>
            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/10 text-center min-w-[120px]">
              <div className="flex items-center justify-center gap-2 mb-2">
                <ThumbsUp className="h-4 w-4 text-green-300" />
                <span className="text-xs font-medium text-indigo-200 uppercase tracking-wider">Positive</span>
              </div>
              <span className="text-3xl font-bold">{goodChats}</span>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Secondary KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <MiniKPICard
          title="Messages"
          value={totalMessages.toLocaleString()}
          icon={MessageSquare}
          trend={trendMessages}
          iconColor="text-blue-600"
          iconBg="bg-blue-50"
        />
        <MiniKPICard
          title="Conversations"
          value={totalConversations.toLocaleString()}
          icon={Users}
          trend={trendConversations}
          iconColor="text-green-600"
          iconBg="bg-green-50"
        />
        <MiniKPICard
          title="Avg Duration"
          value={formatDuration(avgConversationDuration)}
          icon={Clock}
          trend={trendDuration}
          iconColor="text-amber-600"
          iconBg="bg-amber-50"
        />
        <MiniKPICard
          title="Response Time"
          value={`${avgResponseTime.toFixed(1)}s`}
          icon={Zap}
          trend={trendResponseTime}
          inverseTrend
          iconColor="text-purple-600"
          iconBg="bg-purple-50"
        />
        <MiniKPICard
          title="Msgs/Convo"
          value={msgsPerConvo.toFixed(1)}
          icon={TrendingUp}
          trend={trendMsgsPerConvo}
          iconColor="text-cyan-600"
          iconBg="bg-cyan-50"
        />
        <MiniKPICard
          title="Conversion"
          value={`${conversionRate.toFixed(1)}%`}
          icon={Target}
          trend={trendConversion}
          iconColor="text-rose-600"
          iconBg="bg-rose-50"
        />
      </div>
    </div>
  );
};

export default KPISection;
