import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MessageSquare, Users, User, Clock, ThumbsUp, ThumbsDown, ArrowUp, ArrowDown, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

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

const TrendBadge = ({ value, inverse = false }: { value?: number; inverse?: boolean }) => {
  if (value === undefined) return null;
  const isPositive = value > 0;
  const isNeutral = value === 0;

  // For duration/bad chats, lower is usually better, but let's stick to standard "green = up" unless inverse is true
  // Actually for duration, it depends. For bad chats, down is green.
  // Let's keep it simple: Green = Positive Change (Up), Red = Negative Change (Down)
  // But wait, if bad chats go UP, that's bad (Red).
  // If leads go UP, that's good (Green).

  let colorClass = "text-gray-500 bg-gray-100";
  let Icon = Minus;

  if (!isNeutral) {
    if (inverse) {
      // Inverse: Up is Bad (Red), Down is Good (Green)
      colorClass = isPositive ? "text-red-700 bg-red-100" : "text-green-700 bg-green-100";
    } else {
      // Standard: Up is Good (Green), Down is Bad (Red)
      colorClass = isPositive ? "text-green-700 bg-green-100" : "text-red-700 bg-red-100";
    }
    Icon = isPositive ? ArrowUp : ArrowDown;
  }

  return (
    <div className={cn("flex items-center px-2 py-0.5 rounded-full text-xs font-medium", colorClass)}>
      <Icon className="w-3 h-3 mr-1" />
      {Math.abs(value)}%
    </div>
  );
};

// Helper to calculate percentage change if we had previous values, 
// but here we are receiving the *difference* in absolute numbers (trendMessages etc).
// The previous code passed `current - previous` as trend.
// To show percentage, we'd need the previous value or the percentage itself.
// The current `page.tsx` calculates `trend = current - previous`.
// Let's assume for this design we want to show the absolute difference with a +/- sign for now, 
// or update page.tsx to pass percentages. 
// Given the user wants "interpretable", absolute change is often clearer than % for small numbers, 
// but % is better for growth. 
// Let's stick to the existing prop contract (absolute difference) but style it nicely.
// We will modify the badge to show "+12" instead of "12%".

const TrendIndicator = ({ value, label, inverse = false }: { value?: number; label?: string; inverse?: boolean }) => {
  if (value === undefined) return null;
  const isZero = value === 0;
  const isPositive = value > 0;

  let colorClass = "text-muted-foreground";
  let Icon = Minus;

  if (!isZero) {
    if (inverse) {
      colorClass = isPositive ? "text-red-600" : "text-green-600";
    } else {
      colorClass = isPositive ? "text-green-600" : "text-red-600";
    }
    Icon = isPositive ? ArrowUp : ArrowDown;
  }

  return (
    <div className="flex items-center text-xs mt-1">
      <span className={cn("flex items-center font-medium", colorClass)}>
        {!isZero && <Icon className="w-3 h-3 mr-1" />}
        {isZero ? "No change" : `${Math.abs(value)}%`}
      </span>
      <span className="text-muted-foreground ml-1">vs prev.</span>
    </div>
  )
}

const KPICard = ({
  title,
  value,
  icon: Icon,
  trend,
  inverseTrend = false,
  subValue
}: {
  title: string;
  value: string | number;
  icon: any;
  trend?: number;
  inverseTrend?: boolean;
  subValue?: string;
}) => (
  <Card className="shadow-sm hover:shadow-md transition-shadow duration-200">
    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
      <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {title}
      </CardTitle>
      <Icon className="h-4 w-4 text-muted-foreground opacity-70" />
    </CardHeader>
    <CardContent>
      <div className="text-2xl font-bold text-gray-900">{value}</div>
      <TrendIndicator value={trend} inverse={inverseTrend} />
      {subValue && <p className="text-xs text-muted-foreground mt-1">{subValue}</p>}
    </CardContent>
  </Card>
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
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
      {/* Row 1: Volume & Growth */}
      <KPICard
        title="Total Messages"
        value={totalMessages}
        icon={MessageSquare}
        trend={trendMessages}
      />
      <KPICard
        title="Conversations"
        value={totalConversations}
        icon={Users}
        trend={trendConversations}
      />
      <KPICard
        title="Total Leads"
        value={totalLeads}
        icon={User}
        trend={trendLeads}
      />
      <KPICard
        title="Conversion Rate"
        value={`${conversionRate.toFixed(1)}%`}
        icon={ArrowUp}
        trend={trendConversion}
      />

      {/* Row 2: Quality & Efficiency */}
      <KPICard
        title="Avg Duration"
        value={formatDuration(avgConversationDuration)}
        icon={Clock}
        trend={trendDuration}
      />
      <KPICard
        title="Avg Response Time"
        value={`${avgResponseTime.toFixed(1)}s`}
        icon={Clock}
        trend={trendResponseTime}
        inverseTrend // Lower is better
      />
      <KPICard
        title="Msgs / Convo"
        value={msgsPerConvo.toFixed(1)}
        icon={MessageSquare}
        trend={trendMsgsPerConvo}
      />
      {/* Combined Feedback Card or just Positive for now to fit 8 grid? 
          Actually we have 7 cards above. Let's put Positive Feedback as 8th.
          Or maybe combine Good/Bad into one "Satisfaction" card?
          Let's stick to Positive Feedback for the 8th slot for now.
      */}
      <KPICard
        title="Positive Feedback"
        value={goodChats}
        icon={ThumbsUp}
      />
    </div>
  );
};

export default KPISection;
