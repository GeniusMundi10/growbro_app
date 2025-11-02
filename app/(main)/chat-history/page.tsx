"use client"

import { useState, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { useUser } from "@/context/UserContext";
import Header from "@/components/header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Search, Download, Mail, MessageCircle, Clock, User, Phone, AtSign, Calendar, Bot, MoreVertical, ArrowLeft, UserCheck, Send, Tag, Plus } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { format, parseISO } from "date-fns";
import { siWhatsapp } from 'simple-icons';
import { useConversationPolling } from "@/hooks/useConversationPolling";
import { createClientComponentClient } from "@supabase/auth-helpers-nextjs";
import { toast } from "sonner";

const supabase = createClientComponentClient();

// Chat type definition
interface LeadTag {
  id: string;
  name: string;
  color?: string | null;
}

interface Chat {
  chat_id: string;
  name: string;
  email?: string;
  phone?: string;
  ai_name: string;
  ai_id?: string;
  aiId?: string;
  aiID?: string;
  date: string;
  messages_count: number;
  duration: string;
  intervention_enabled?: boolean;
  intervention_started_at?: string;
  last_intervention_activity?: string;
  intervened_by?: string;
  unread_count?: number;
  last_customer_message_at?: string;
  last_message?: string; // Last message preview
  last_message_at?: string; // Timestamp of last message
  channel?: "whatsapp" | "website";
  end_user_id?: string; // Link to end_users table for tagging
  tags?: LeadTag[]; // Tags assigned to this lead
  [key: string]: any; // Allow additional properties
}

// WhatsApp brand icon component
const WhatsAppIcon = ({ className = "h-4 w-4" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" role="img" xmlns="http://www.w3.org/2000/svg">
    <path d={siWhatsapp.path} fill="#25D366" />
  </svg>
);

const extractPlatformFromMetadata = (metadata: any): string | null => {
  if (!metadata) return null;
  let metaObj: any = metadata;
  if (typeof metadata === "string") {
    try {
      metaObj = JSON.parse(metadata);
    } catch {
      metaObj = null;
    }
  }
  if (!metaObj || typeof metaObj !== "object") return null;
  const platform = metaObj.platform || metaObj.source;
  return typeof platform === "string" ? platform.toLowerCase() : null;
};

const determineChannel = (chat: Chat | null, messages: any[] = []): "whatsapp" | "website" => {
  const existingChannel = chat?.channel?.toLowerCase();
  if (existingChannel === "whatsapp") {
    return "whatsapp";
  }

  if (messages.length > 0) {
    if (messages.some((m: any) => (m?.message_type || "").toLowerCase() === "whatsapp")) {
      return "whatsapp";
    }
    if (messages.some((m: any) => extractPlatformFromMetadata(m?.metadata) === "whatsapp")) {
      return "whatsapp";
    }
  }

  if (chat?.phone && chat.phone !== "Anonymous" && (!chat?.email || chat.email === "Anonymous")) {
    return "whatsapp";
  }

  return "website";
};

// Helper to check if conversation is from WhatsApp
const isWhatsAppConversation = (chat: Chat | null, messages: any[] = []) => {
  return determineChannel(chat, messages) === "whatsapp";
};

function ConversationViewer({ chat, onBack, onEmailSummary, sendingSummaryId, onInterventionToggle, allTags, tagPopoverOpen, setTagPopoverOpen, toggleChatTag }: { chat: Chat | null; onBack?: () => void; onEmailSummary?: (chat: Chat) => void; sendingSummaryId?: string | null; onInterventionToggle?: (chatId: string, enabled: boolean) => void; allTags: LeadTag[]; tagPopoverOpen: boolean; setTagPopoverOpen: (open: boolean) => void; toggleChatTag: (chat: Chat, tag: LeadTag) => void }) {
  const { user } = useUser();
  const [messages, setMessages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [interventionEnabled, setInterventionEnabled] = useState(false);
  const [togglingIntervention, setTogglingIntervention] = useState(false);
  const [messageInput, setMessageInput] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const previousScrollHeight = useRef<number>(0);
  const previousMessageCount = useRef<number>(0);
  const notificationAudio = useRef<HTMLAudioElement | null>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const fetchMessages = async (isInitialLoad = false) => {
    if (!chat?.chat_id) {
      setLoading(false);
      return;
    }
    
    console.log('[fetchMessages] Called with isInitialLoad:', isInitialLoad, 'chat_id:', chat.chat_id);
    
    const trimmedId = typeof chat.chat_id === 'string' ? chat.chat_id.trim() : chat.chat_id;
    
    const { data, error } = await (await import("@/lib/supabase")).supabase
      .from("messages")
      .select("*")
      .eq("conversation_id", trimmedId)
      .eq("client_id", user?.id)
      .order("timestamp", { ascending: true });
    
    if (!error && data) {
      setMessages(prevMessages => {
        console.log('[fetchMessages] Previous messages:', prevMessages.length, 'New data:', data.length);
        
        // Initial load - replace all messages
        if (isInitialLoad || prevMessages.length === 0) {
          console.log('[fetchMessages] Initial load - replacing all messages');
          return data;
        }
        
        // Find new messages by comparing IDs
        const existingIds = new Set(prevMessages.map(m => m.id));
        const newMessages = data.filter(m => !existingIds.has(m.id));
        
        console.log('[fetchMessages] New messages found:', newMessages.length);
        
        // If no new messages, return previous state (no re-render)
        if (newMessages.length === 0) {
          console.log('[fetchMessages] No new messages - returning previous state');
          return prevMessages;
        }
        
        // Check if new messages are from customer (during intervention)
        const customerMessages = newMessages.filter(m => m.sender === 'user' || m.sender === 'customer');
        if (customerMessages.length > 0 && interventionEnabled) {
          // Show browser notification
          if ('Notification' in window && Notification.permission === 'granted') {
            new Notification('New Customer Message', {
              body: customerMessages[0].content?.substring(0, 100) || 'New message received',
              icon: '/favicon.ico'
            });
          }
        }
        
        // Append only new messages (preserves existing DOM elements)
        console.log('[fetchMessages] Appending new messages');
        return [...prevMessages, ...newMessages];
      });
      
      // Only scroll on initial load
      if (isInitialLoad) {
        setTimeout(scrollToBottom, 100);
      }
    }
    setLoading(false);
  };

  // Request notification permission on mount
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  useEffect(() => {
    // Only show loading on initial load, not when switching chats
    const isInitialLoad = messages.length === 0;
    if (isInitialLoad) {
      setLoading(true);
    }
    
    fetchMessages(true); // Pass true for initial load to trigger scroll
    
    // Load intervention status
    setInterventionEnabled(chat?.intervention_enabled || false);
    
    // Mark conversation as read when opened
    if (chat?.chat_id && (chat?.unread_count ?? 0) > 0) {
      markAsRead();
    }
  }, [chat?.chat_id, user?.id]); // ← Changed from 'chat' to 'chat?.chat_id'

  // Update intervention status when chat object changes (without reloading messages)
  useEffect(() => {
    setInterventionEnabled(chat?.intervention_enabled || false);
  }, [chat?.intervention_enabled]);

  const markAsRead = async () => {
    if (!chat?.chat_id) return;
    
    try {
      const response = await fetch(`/api/conversations/${chat.chat_id}/mark-read`, {
        method: 'POST',
      });
      
      if (response.ok) {
        // Update parent to remove badge immediately
        if (onInterventionToggle) {
          // Reuse the callback to update unread_count
          onInterventionToggle(chat.chat_id, chat.intervention_enabled ?? false);
        }
      }
    } catch (error) {
      console.error('[Mark Read] Error:', error);
    }
  };

  // Auto-refresh messages every 10 seconds when conversation is open
  useEffect(() => {
    if (!chat?.chat_id) return;

    const interval = setInterval(() => {
      fetchMessages();
    }, 10000); // Refresh every 10 seconds

    return () => clearInterval(interval);
  }, [chat?.chat_id, user?.id]);

  const toggleIntervention = async () => {
    if (!chat?.chat_id) return;
    
    setTogglingIntervention(true);
    try {
      const action = interventionEnabled ? 'disable' : 'enable';
      const response = await fetch(`/api/conversations/${chat.chat_id}/intervention`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      
      if (response.ok) {
        const newState = !interventionEnabled;
        setInterventionEnabled(newState);
        // Update the chat list immediately
        if (onInterventionToggle) {
          onInterventionToggle(chat.chat_id, newState);
        }
      } else {
        alert('Failed to toggle intervention');
      }
    } catch (error) {
      console.error('Error toggling intervention:', error);
      alert('Error toggling intervention');
    } finally {
      setTogglingIntervention(false);
    }
  };

  const sendMessage = async () => {
    if (!messageInput.trim() || !chat?.chat_id) return;
    
    setSendingMessage(true);
    try {
      const platform = isWhatsAppConversation(chat, messages) ? 'whatsapp' : 'website';
      const response = await fetch(`/api/conversations/${chat.chat_id}/send-message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: messageInput,
          platform,
        }),
      });
      
      if (response.ok) {
        // Don't add message locally - let polling fetch it from DB
        // This prevents duplication (temp ID vs real DB ID)
        setMessageInput('');
        
        // Trigger immediate fetch to get the message with real ID
        setTimeout(() => {
          fetchMessages();
          scrollToBottom();
        }, 500);
      } else {
        alert('Failed to send message');
      }
    } catch (error) {
      console.error('Error sending message:', error);
      alert('Error sending message');
    } finally {
      setSendingMessage(false);
    }
  };

  if (!chat) {
    return (
      <div className="flex-1 flex items-center justify-center bg-gradient-to-br from-blue-50/30 via-white to-purple-50/30 rounded-tr-2xl">
        <div className="text-center max-w-md p-8">
          <div className="relative mb-8">
            <div className="w-24 h-24 bg-gradient-to-br from-blue-100 to-purple-100 rounded-3xl flex items-center justify-center mx-auto shadow-lg">
              <MessageCircle className="h-12 w-12 text-blue-500" />
            </div>
            <div className="absolute -top-2 -right-2 w-8 h-8 bg-gradient-to-r from-blue-500 to-purple-600 rounded-full flex items-center justify-center">
              <ArrowLeft className="h-4 w-4 text-white rotate-180" />
            </div>
          </div>
          <h3 className="text-2xl font-bold bg-gradient-to-r from-gray-900 to-gray-700 bg-clip-text text-transparent mb-3">
            Select a conversation
          </h3>
          <p className="text-gray-600 leading-relaxed">
            Choose a chat from the list to view the complete conversation history, 
            including all messages, timestamps, and customer details.
          </p>
          <div className="mt-6 flex items-center justify-center space-x-2 text-sm text-gray-500">
            <div className="w-2 h-2 bg-blue-400 rounded-full animate-pulse"></div>
            <span>Ready to view conversations</span>
          </div>
        </div>
      </div>
    );
  }

  const isWhatsApp = isWhatsAppConversation(chat, messages);

  return (
    <div className="flex-1 flex flex-col bg-white/95 backdrop-blur-sm rounded-tr-2xl shadow-xl border border-gray-200/50 overflow-hidden">
      {/* Mobile Conversation Header - Compact */}
      <div className={`lg:hidden border-b border-gray-100 p-4 sticky top-0 z-10 backdrop-blur-md ${isWhatsApp ? 'bg-gradient-to-r from-green-50/90 to-emerald-50/70' : 'bg-gradient-to-r from-white/90 to-blue-50/70'}`}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            {onBack && (
              <Button
                variant="ghost"
                size="sm"
                className="p-2.5 rounded-xl active:scale-95 transition-transform"
                onClick={onBack}
              >
                <ArrowLeft className="h-5 w-5" />
              </Button>
            )}
            <Avatar className="h-11 w-11 flex-shrink-0 shadow-lg ring-2 ring-white/50">
              <AvatarFallback className={`text-white font-semibold text-base ${isWhatsApp ? 'bg-gradient-to-r from-green-500 to-emerald-600' : 'bg-gradient-to-r from-blue-500 to-purple-600'}`}>
                {chat.name && chat.name !== "Anonymous" ? chat.name.charAt(0).toUpperCase() : <User className="h-5 w-5" />}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-bold text-base truncate">{chat.name || "Anonymous"}</h2>
                {isWhatsApp ? (
                  <Badge className="bg-green-500 text-white text-[11px] px-2 py-0.5 flex items-center gap-1">
                    <WhatsAppIcon className="h-3 w-3" />
                    WA
                  </Badge>
                ) : (
                  <Badge className="bg-blue-500 text-white text-[11px] px-2 py-0.5 flex items-center gap-1">
                    <MessageCircle className="h-3 w-3" />
                    Web
                  </Badge>
                )}
                {interventionEnabled && (
                  <Badge className="bg-orange-500 text-white text-[11px] px-2 py-0.5 animate-pulse">
                    You
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-2 text-xs text-gray-600 mt-1">
                <span className="flex items-center truncate">
                  <Bot className="h-3 w-3 mr-1" />
                  {chat.ai_name}
                </span>
                <span className="text-gray-400">•</span>
                <span>{chat.messages_count} msgs</span>
              </div>
            </div>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="h-10 w-10 p-0 rounded-xl active:scale-95 transition-transform">
                <MoreVertical className="h-5 w-5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem onClick={toggleIntervention} disabled={togglingIntervention}>
                {interventionEnabled ? (
                  <><UserCheck className="h-4 w-4 mr-2 text-orange-600" />Stop Intervening</>
                ) : (
                  <><Bot className="h-4 w-4 mr-2 text-blue-600" />Start Intervening</>
                )}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onEmailSummary && onEmailSummary(chat)} disabled={sendingSummaryId === chat.chat_id}>
                <Mail className="h-4 w-4 mr-2 text-emerald-600" />
                Email Summary
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Desktop Conversation Header - Full */}
      <div className={`hidden lg:block border-b-2 ${isWhatsApp ? 'border-green-200 bg-gradient-to-r from-green-50 to-emerald-50' : 'border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50'} p-6 shadow-sm overflow-x-auto`}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center space-x-2 sm:space-x-4">
            {/* Mobile back button */}
            {onBack && (
              <Button
                variant="ghost"
                size="sm"
                className={`lg:hidden p-2 rounded-xl transition-colors ${isWhatsApp ? 'hover:bg-green-100' : 'hover:bg-blue-100'}`}
                onClick={onBack}
              >
                <ArrowLeft className={`h-4 w-4 ${isWhatsApp ? 'text-green-600' : 'text-blue-600'}`} />
              </Button>
            )}
            <Avatar className={`h-14 w-14 shadow-xl ring-3 ${isWhatsApp ? 'ring-green-300' : 'ring-blue-300'}`}>
              <AvatarFallback className={`text-white font-bold text-xl ${isWhatsApp ? 'bg-gradient-to-br from-[#25D366] to-[#128C7E]' : 'bg-gradient-to-br from-blue-500 to-indigo-600'}`}>
                {chat.name && chat.name !== "Anonymous" ? chat.name.charAt(0).toUpperCase() : <User className="h-5 w-5 sm:h-6 sm:w-6" />}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-bold text-xl sm:text-2xl bg-gradient-to-r from-gray-900 to-gray-700 bg-clip-text text-transparent">
                  {chat.name || "Anonymous Visitor"}
                </h2>
                {isWhatsApp ? (
                  <Badge className="bg-gradient-to-r from-[#25D366] to-[#128C7E] text-white border-0 px-3 py-1.5 shadow-lg text-sm font-semibold">
                    <WhatsAppIcon className="h-4 w-4 mr-1.5" />
                    WhatsApp
                  </Badge>
                ) : (
                  <Badge className="bg-gradient-to-r from-blue-500 to-indigo-600 text-white border-0 px-3 py-1.5 shadow-lg text-sm font-semibold">
                    <MessageCircle className="h-4 w-4 mr-1.5" />
                    Website
                  </Badge>
                )}
              </div>
              <div className="flex items-center flex-wrap gap-2 text-sm text-gray-700 mt-2">
                <span className={`flex items-center px-3 py-1.5 rounded-lg shadow-sm ${isWhatsApp ? 'bg-green-100 border border-green-200' : 'bg-blue-100 border border-blue-200'}`}>
                  <Bot className={`h-4 w-4 mr-1.5 ${isWhatsApp ? 'text-green-600' : 'text-blue-600'}`} />
                  <span className={`font-semibold ${isWhatsApp ? 'text-green-700' : 'text-blue-700'}`}>{chat.ai_name}</span>
                </span>
                {isWhatsApp && chat.phone && chat.phone !== 'Anonymous' && (
                  <span className="flex items-center px-2 py-1 bg-green-50 rounded-lg">
                    <Phone className="h-3 w-3 mr-1 text-green-600" />
                    <span className="font-medium text-green-700">{chat.phone}</span>
                  </span>
                )}
                <span className="flex items-center">
                  <Calendar className="h-3 w-3 mr-1 text-emerald-600" />
                  <span className="font-medium">{format(parseISO(chat.date), "MMM dd, yyyy")}</span>
                </span>
                <span className="flex items-center">
                  <MessageCircle className="h-3 w-3 mr-1 text-purple-600" />
                  <span className="font-medium">{chat.messages_count} messages</span>
                </span>
              </div>
            </div>
          </div>
          
          {/* Premium Contact Info Pills + Actions */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-3">
            <div className="flex items-center flex-wrap gap-2">
              {chat.email && chat.email !== "Anonymous" && (
                <Badge className="bg-gradient-to-r from-emerald-50 to-emerald-100 text-emerald-700 border-emerald-200 px-2 sm:px-3 py-1 text-xs">
                  <AtSign className="h-3 w-3 mr-1" />
                  <span className="hidden sm:inline">{chat.email.length > 25 ? `${chat.email.substring(0, 25)}...` : chat.email}</span>
                  <span className="sm:hidden">{chat.email.length > 15 ? `${chat.email.substring(0, 15)}...` : chat.email}</span>
                </Badge>
              )}
              {chat.phone && chat.phone !== "Anonymous" && !isWhatsApp && (
                <Badge className="bg-gradient-to-r from-orange-50 to-orange-100 text-orange-700 border-orange-200 px-2 sm:px-3 py-1 text-xs">
                  <Phone className="h-3 w-3 mr-1" />
                  {chat.phone}
                </Badge>
              )}
              
              {/* Tags Display & Assignment */}
              {chat.end_user_id && (
                <>
                  {(chat.tags || []).slice(0, 2).map(tag => (
                    <Badge 
                      key={tag.id} 
                      className={`${TAG_COLOR_CLASSES[tag.color || "default"]} border-0 px-2 sm:px-3 py-1 text-xs`}
                    >
                      <Tag className="h-3 w-3 mr-1" />
                      {tag.name}
                    </Badge>
                  ))}
                  {(chat.tags || []).length > 2 && (
                    <Badge className="bg-slate-200 text-slate-700 border-0 px-2 py-1 text-xs">
                      +{(chat.tags || []).length - 2}
                    </Badge>
                  )}
                  <Popover open={tagPopoverOpen} onOpenChange={setTagPopoverOpen}>
                    <PopoverTrigger asChild>
                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="h-7 px-2 text-xs border-dashed"
                      >
                        <Plus className="h-3 w-3" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-64 p-3" align="end">
                      <div className="space-y-2">
                        <div className="font-semibold text-sm">Assign Tags</div>
                        <div className="space-y-2 max-h-64 overflow-y-auto">
                          {allTags.map(tag => {
                            const isAssigned = (chat.tags || []).some(t => t.id === tag.id);
                            return (
                              <div key={tag.id} className="flex items-center space-x-2">
                                <Checkbox
                                  id={`tag-${tag.id}`}
                                  checked={isAssigned}
                                  onCheckedChange={() => toggleChatTag(chat, tag)}
                                />
                                <label
                                  htmlFor={`tag-${tag.id}`}
                                  className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer flex-1"
                                >
                                  <Badge className={`${TAG_COLOR_CLASSES[tag.color || "default"]} text-xs`}>
                                    {tag.name}
                                  </Badge>
                                </label>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </PopoverContent>
                  </Popover>
                </>
              )}
            </div>
            <Button
              variant="default"
              size="sm"
              className={`rounded-lg shadow-sm text-xs sm:text-sm transition-all ${
                interventionEnabled
                  ? "bg-orange-600 hover:bg-orange-700 text-white ring-2 ring-orange-300"
                  : "bg-blue-600 hover:bg-blue-700 text-white"
              }`}
              onClick={toggleIntervention}
              disabled={togglingIntervention}
            >
              {togglingIntervention ? (
                <div className="animate-spin h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2 border-2 border-white/60 border-t-white rounded-full" />
              ) : interventionEnabled ? (
                <UserCheck className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
              ) : (
                <Bot className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
              )}
              <span className="hidden sm:inline">{interventionEnabled ? "Intervening" : "AI Responding"}</span>
              <span className="sm:hidden">{interventionEnabled ? "You" : "AI"}</span>
            </Button>
            <Button
              variant="default"
              size="sm"
              className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg shadow-sm text-xs sm:text-sm"
              onClick={() => onEmailSummary && onEmailSummary(chat)}
              disabled={sendingSummaryId === chat.chat_id}
            >
              {sendingSummaryId === chat.chat_id ? (
                <div className="animate-spin h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2 border-2 border-white/60 border-t-white rounded-full" />
              ) : (
                <Mail className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
              )}
              <span className="hidden sm:inline">Email Summary</span>
              <span className="sm:hidden">Email</span>
            </Button>
          </div>
        </div>
      </div>

      {/* WhatsApp-Style Messages Area */}
      <div ref={scrollContainerRef} className="flex-1 bg-[#EFEAE2] relative overflow-x-hidden overflow-y-auto w-full" style={{backgroundImage: 'url("data:image/svg+xml,%3Csvg width="100" height="100" xmlns="http://www.w3.org/2000/svg"%3E%3Cpath d="M0 0h100v100H0z" fill="%23EFEAE2"/%3E%3Cpath d="M50 0L100 50 50 100 0 50z" fill="%23F7F3F0" opacity=".1"/%3E%3C/svg%3E")', backgroundSize: '100px 100px'}}>
        <div className="p-4 sm:p-6 w-full max-w-full">
          {loading ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-center">
                <div className="relative">
                  <div className="animate-spin rounded-full h-12 w-12 border-4 border-gray-200 border-t-blue-600 mx-auto mb-4"></div>
                  <div className="absolute inset-0 rounded-full bg-blue-50 opacity-20 animate-pulse"></div>
                </div>
                <p className="text-gray-700 font-semibold text-lg">Loading conversation...</p>
                <p className="text-gray-500 text-sm mt-1">Fetching messages from the database</p>
              </div>
            </div>
          ) : messages.length === 0 ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-center">
                <div className="w-20 h-20 bg-gradient-to-br from-gray-100 to-gray-200 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-lg">
                  <MessageCircle className="h-10 w-10 text-gray-400" />
                </div>
                <p className="text-xl font-bold text-gray-700 mb-2">No messages found</p>
                <p className="text-sm text-gray-500 max-w-sm">This conversation doesn&apos;t have any messages yet. Check back later or verify the conversation details.</p>
              </div>
            </div>
          ) : (
            <div className="space-y-4 sm:space-y-6">
              {messages.map((msg, index) => {
                // Parse metadata if it's a string
                const metadata = typeof msg.metadata === 'string' ? JSON.parse(msg.metadata) : msg.metadata;
                
                // Determine message type
                const isBot = metadata?.is_bot === true || msg.sender === "bot";
                const isAgent = msg.sender === "agent" || metadata?.sent_by_human === true;
                const isCustomer = msg.sender === "user" || (!isBot && !isAgent);
                
                // Check if we need a date separator
                const currentDate = msg.timestamp ? format(new Date(msg.timestamp), "yyyy-MM-dd") : null;
                const previousDate = index > 0 && messages[index - 1].timestamp 
                  ? format(new Date(messages[index - 1].timestamp), "yyyy-MM-dd") 
                  : null;
                const showDateSeparator = currentDate && currentDate !== previousDate;
                
                return (
                  <div key={msg.id}>
                    {/* Date Separator */}
                    {showDateSeparator && (
                      <div className="flex items-center justify-center my-5">
                        <div className="bg-white/90 backdrop-blur-sm px-4 py-2 rounded-full shadow-md border border-gray-200">
                          <span className="text-xs font-semibold text-gray-700">
                            {format(new Date(msg.timestamp), "MMMM dd, yyyy")}
                          </span>
                        </div>
                      </div>
                    )}
                    
                    {/* Message Bubble - WhatsApp Style with Icons */}
                    <div className={`flex ${isCustomer ? "justify-end" : "justify-start"} group mb-2.5`}>
                      {/* Bot/Agent Icon (left side for non-customer messages) */}
                      {!isCustomer && (
                        <div className={`flex-shrink-0 mr-2 mt-1 ${
                          isAgent 
                            ? "w-8 h-8 rounded-full bg-gradient-to-br from-orange-500 to-red-500 flex items-center justify-center shadow-md ring-2 ring-orange-200" 
                            : "w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-md ring-2 ring-blue-200"
                        }`}>
                          {isAgent ? (
                            <UserCheck className="h-4 w-4 text-white" />
                          ) : (
                            <Bot className="h-4 w-4 text-white" />
                          )}
                        </div>
                      )}
                      
                      <div className={`max-w-[85%] sm:max-w-[75%] px-3.5 py-2.5 sm:px-4 sm:py-3 shadow-md hover:shadow-lg transition-all duration-200 relative ${
                        isCustomer
                          ? "bg-[#D9FDD3] text-gray-900 rounded-tl-lg rounded-tr-lg rounded-bl-lg rounded-br-sm"
                          : "bg-white text-gray-900 rounded-tl-sm rounded-tr-lg rounded-bl-lg rounded-br-lg"
                      }`}>
                        {/* Render media if present */}
                        {metadata?.media && metadata.media.type === "IMAGE" && metadata.media.url && (
                          <div className="mb-2 relative group">
                            <a 
                              href={metadata.media.url} 
                              target="_blank" 
                              rel="noopener noreferrer"
                              className="block relative overflow-hidden rounded-lg"
                            >
                              <img 
                                src={metadata.media.url} 
                                alt={metadata.media.caption || metadata.media.file_name || "Image"} 
                                className="rounded-lg max-w-full h-auto max-h-64 object-cover cursor-pointer transition-transform hover:scale-105"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).style.display = 'none';
                                }}
                              />
                              {/* Hover overlay with actions */}
                              <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  className="bg-white/90 hover:bg-white text-gray-900 shadow-lg text-xs px-3"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    window.open(metadata.media.url, '_blank');
                                  }}
                                >
                                  View
                                </Button>
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  className="bg-white/90 hover:bg-white text-gray-900 shadow-lg text-xs px-3"
                                  onClick={async (e) => {
                                    e.preventDefault();
                                    try {
                                      const response = await fetch(metadata.media.url);
                                      const blob = await response.blob();
                                      const url = window.URL.createObjectURL(blob);
                                      const a = document.createElement('a');
                                      a.href = url;
                                      a.download = metadata.media.file_name || 'image.jpg';
                                      document.body.appendChild(a);
                                      a.click();
                                      window.URL.revokeObjectURL(url);
                                      document.body.removeChild(a);
                                    } catch (error) {
                                      console.error('Download failed:', error);
                                      // Fallback to opening in new tab
                                      window.open(metadata.media.url, '_blank');
                                    }
                                  }}
                                >
                                  <Download className="h-3 w-3 mr-1" />
                                  Save
                                </Button>
                              </div>
                            </a>
                            {metadata.media.caption && (
                              <p className="text-xs text-gray-500 mt-1 italic">{metadata.media.caption}</p>
                            )}
                          </div>
                        )}
                        {metadata?.media && metadata.media.type === "VIDEO" && metadata.media.url && (
                          <div className="mb-2 relative group">
                            <video 
                              src={metadata.media.url} 
                              controls 
                              className="rounded-lg max-w-full h-auto max-h-64"
                            />
                            <div className="mt-2 flex gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-xs"
                                onClick={() => window.open(metadata.media.url, '_blank')}
                              >
                                View
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-xs"
                                onClick={async () => {
                                  try {
                                    const response = await fetch(metadata.media.url);
                                    const blob = await response.blob();
                                    const url = window.URL.createObjectURL(blob);
                                    const a = document.createElement('a');
                                    a.href = url;
                                    a.download = metadata.media.file_name || 'video.mp4';
                                    document.body.appendChild(a);
                                    a.click();
                                    window.URL.revokeObjectURL(url);
                                    document.body.removeChild(a);
                                  } catch (error) {
                                    console.error('Download failed:', error);
                                    window.open(metadata.media.url, '_blank');
                                  }
                                }}
                              >
                                <Download className="h-3 w-3 mr-1" />
                                Download
                              </Button>
                            </div>
                            {metadata.media.caption && (
                              <p className="text-xs text-gray-500 mt-1 italic">{metadata.media.caption}</p>
                            )}
                          </div>
                        )}
                        {metadata?.media && metadata.media.type === "DOCUMENT" && metadata.media.url && (
                          <div className="mb-2">
                            <div className="p-3 bg-gray-100 rounded-lg flex items-center gap-3 hover:bg-gray-200 transition-colors">
                              <svg className="w-6 h-6 text-gray-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                              </svg>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-gray-900 truncate">
                                  {metadata.media.file_name || 'Document'}
                                </p>
                                {metadata.media.mime_type && (
                                  <p className="text-xs text-gray-500">{metadata.media.mime_type}</p>
                                )}
                              </div>
                              <div className="flex gap-2 flex-shrink-0">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => window.open(metadata.media.url, '_blank')}
                                  className="h-8 text-xs"
                                >
                                  View
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-8 text-xs"
                                  onClick={async () => {
                                    try {
                                      const response = await fetch(metadata.media.url);
                                      const blob = await response.blob();
                                      const url = window.URL.createObjectURL(blob);
                                      const a = document.createElement('a');
                                      a.href = url;
                                      a.download = metadata.media.file_name || 'document';
                                      document.body.appendChild(a);
                                      a.click();
                                      window.URL.revokeObjectURL(url);
                                      document.body.removeChild(a);
                                    } catch (error) {
                                      console.error('Download failed:', error);
                                      window.open(metadata.media.url, '_blank');
                                    }
                                  }}
                                >
                                  <Download className="h-3 w-3" />
                                </Button>
                              </div>
                            </div>
                            {metadata.media.caption && (
                              <p className="text-xs text-gray-500 mt-1 italic">{metadata.media.caption}</p>
                            )}
                          </div>
                        )}
                        <div className="whitespace-pre-line text-sm sm:text-base leading-relaxed break-words">{msg.content}</div>
                        <div className={`text-[10px] sm:text-xs mt-1.5 flex items-center gap-1 ${
                          isCustomer ? "justify-end text-gray-600" : "justify-between text-gray-500"
                        }`}>
                          {!isCustomer && (
                            <span className="font-medium truncate mr-2">
                              {isAgent ? "Agent" : chat.ai_name}
                            </span>
                          )}
                          <span className="whitespace-nowrap flex items-center gap-1">
                            {msg.timestamp ? format(new Date(msg.timestamp), "HH:mm") : ""}
                            {isCustomer && (
                              <svg className="w-4 h-4 text-blue-500" viewBox="0 0 16 15" fill="none">
                                <path d="M15.01 3.316l-.478-.372a.365.365 0 0 0-.51.063L8.666 9.88a.32.32 0 0 1-.484.033l-.358-.325a.32.32 0 0 0-.484.032l-.378.483a.418.418 0 0 0 .036.54l1.32 1.267a.32.32 0 0 0 .484-.034l6.272-8.048a.366.366 0 0 0-.064-.512zm-4.1 0l-.478-.372a.365.365 0 0 0-.51.063L4.566 9.88a.32.32 0 0 1-.484.033L1.891 7.769a.366.366 0 0 0-.515.006l-.423.433a.364.364 0 0 0 .006.514l3.258 3.185c.143.14.361.125.484-.033l6.272-8.048a.365.365 0 0 0-.063-.51z" fill="currentColor"/>
                              </svg>
                            )}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
              {/* Invisible element to scroll to */}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>
      </div>

      {/* Message Input (shown only when intervening) */}
      {interventionEnabled && (
        <div className="border-t-2 border-orange-200 bg-gradient-to-r from-orange-50 to-red-50 p-4 lg:p-4 sticky bottom-0 z-10">
          {/* Mobile Input - Compact */}
          <div className="lg:hidden">
            <div className="flex gap-2.5 items-center mb-2">
              <Input
                placeholder="Type message..."
                value={messageInput}
                onChange={(e) => setMessageInput(e.target.value)}
                onKeyPress={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage();
                  }
                }}
                className="flex-1 text-base border-orange-300 focus:ring-2 focus:ring-orange-500 focus:border-orange-500 rounded-xl h-11 shadow-sm"
                disabled={sendingMessage}
              />
              <Button
                onClick={sendMessage}
                disabled={!messageInput.trim() || sendingMessage}
                size="icon"
                className="bg-orange-600 hover:bg-orange-700 active:bg-orange-800 text-white h-11 w-11 rounded-xl shadow-md active:scale-95 transition-all"
              >
                {sendingMessage ? (
                  <div className="animate-spin h-4 w-4 border-2 border-white/60 border-t-white rounded-full" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </Button>
            </div>
            <p className="text-xs text-orange-700 flex items-center font-medium">
              <UserCheck className="h-3.5 w-3.5 mr-1.5" />
              You're responding - AI paused
            </p>
          </div>
          
          {/* Desktop Input - Full */}
          <div className="hidden lg:block">
            <div className="flex gap-2 items-center">
              <div className="flex-1 relative">
                <Input
                  placeholder="Type your message to the customer..."
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  onKeyPress={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      sendMessage();
                    }
                  }}
                  className="pr-12 border-orange-300 focus:ring-orange-500 focus:border-orange-500"
                  disabled={sendingMessage}
                />
                <div className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400">
                  Press Enter
                </div>
              </div>
              <Button
                onClick={sendMessage}
                disabled={!messageInput.trim() || sendingMessage}
                className="bg-orange-600 hover:bg-orange-700 text-white"
              >
                {sendingMessage ? (
                  <div className="animate-spin h-4 w-4 border-2 border-white/60 border-t-white rounded-full" />
                ) : (
                  <>
                    <Send className="h-4 w-4 mr-2" />
                    Send
                  </>
                )}
              </Button>
            </div>
            <p className="text-xs text-orange-600 mt-2 flex items-center">
              <UserCheck className="h-3 w-3 mr-1" />
              You are intervening - AI will not respond to new messages
            </p>
          </div>
        </div>
      )}

      {/* Premium Conversation Info Footer - Desktop Only */}
      <div className="hidden lg:block border-t border-gray-100 bg-gradient-to-r from-gray-50 to-blue-50 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4 text-sm">
            <div className="flex items-center space-x-2">
              <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></div>
              <span className="font-medium text-gray-700">Conversation ID:</span>
              <span className="font-mono text-gray-600 bg-gray-100 px-2 py-1 rounded text-xs">
                {chat.chat_id.split('-')[0]}...
              </span>
            </div>
          </div>
          <div className="flex items-center space-x-4 text-sm">
            <div className="flex items-center space-x-2">
              <Clock className="h-4 w-4 text-blue-600" />
              <span className="font-medium text-gray-700">Duration:</span>
              <span className="font-semibold text-blue-700 bg-blue-50 px-2 py-1 rounded">
                {chat.duration}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ChatListItem({ chat, isSelected, onClick, onDownload, onEmailSummary, sendingSummaryId }: {
  chat: Chat;
  isSelected: boolean;
  onClick: () => void;
  onDownload: () => void;
  onEmailSummary: () => void;
  sendingSummaryId: string | null;
}) {
  const { user } = useUser();
  const isWhatsApp = isWhatsAppConversation(chat);
  const isIntervening = chat.intervention_enabled === true;
  const isIntervenedByMe = isIntervening && chat.intervened_by === user?.id;
  const isIntervenedByOther = isIntervening && chat.intervened_by && chat.intervened_by !== user?.id;
  const unreadCount = chat.unread_count || 0;
  
  // Check if conversation is active (last message within 30 minutes)
  const isActive = (() => {
    const lastMessageTime = chat.last_customer_message_at || chat.date;
    if (!lastMessageTime) return false;
    const lastMessageDate = new Date(lastMessageTime);
    const now = new Date();
    const diffMinutes = (now.getTime() - lastMessageDate.getTime()) / (1000 * 60);
    return diffMinutes <= 30;
  })();
  
  return (
    <div
      className={`mx-2 mb-1.5 p-3 sm:p-3.5 rounded-lg cursor-pointer transition-all duration-200 relative group ${
        isIntervening
          ? isSelected
            ? "bg-orange-50 border-2 border-orange-500 shadow-lg ring-2 ring-orange-200"
            : "bg-orange-50/60 border-2 border-orange-400 shadow-md hover:shadow-lg hover:border-orange-500"
          : isSelected 
            ? "bg-slate-100 shadow-sm border border-slate-200"
            : "bg-white hover:bg-slate-50 active:bg-slate-100 border border-transparent hover:border-slate-200"
      }`}
      onClick={onClick}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <Avatar className="h-10 w-10 sm:h-11 sm:w-11 flex-shrink-0 ring-1 ring-gray-200">
            <AvatarFallback className={`text-sm sm:text-base font-semibold ${
              isIntervening
                ? "bg-orange-100 text-orange-600"
                : isWhatsApp
                  ? "bg-green-100 text-green-600"
                  : "bg-blue-100 text-blue-600"
            }`}>
              {chat.name && chat.name !== "Anonymous" ? chat.name.charAt(0).toUpperCase() : "A"}
            </AvatarFallback>
          </Avatar>
          
          <div className="flex-1 min-w-0">
            {/* Header row with name and badges */}
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              <h3 className="text-sm sm:text-base font-semibold text-gray-900 truncate">
                {chat.name || "Anonymous Visitor"}
              </h3>
              {isIntervening && (
                <Badge className={`text-white text-[10px] px-2 py-0.5 font-semibold animate-pulse flex items-center gap-1 ${
                  isIntervenedByOther ? "bg-purple-500" : "bg-orange-500"
                }`}>
                  <UserCheck className="h-2.5 w-2.5" />
                  {isIntervenedByOther ? "AGENT" : "YOU"}
                </Badge>
              )}
              {unreadCount > 0 && (
                <Badge className="bg-blue-500 text-white text-[10px] px-1.5 py-0 min-w-[18px] h-[18px] flex items-center justify-center rounded-full">
                  {unreadCount}
                </Badge>
              )}
            </div>
            
            {/* Meta info row */}
            <div className="flex items-center gap-1.5 mb-1.5 flex-wrap">
              {isWhatsApp ? (
                <span className="inline-flex items-center gap-1 text-[10px] sm:text-xs text-green-600 font-medium">
                  <WhatsAppIcon className="h-3 w-3" />
                  WhatsApp
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10px] sm:text-xs text-blue-600 font-medium">
                  <MessageCircle className="h-3 w-3" />
                  Website
                </span>
              )}
              <span className="text-gray-400">•</span>
              <span className="inline-flex items-center gap-1 text-[10px] sm:text-xs text-gray-600">
                <Bot className="h-3 w-3" />
                {chat.ai_name}
              </span>
              <span className="text-gray-400">•</span>
              <span className="text-[10px] sm:text-xs text-gray-500">
                {chat.messages_count} msgs
              </span>
              {isActive && !isIntervening && (
                <>
                  <span className="text-gray-400">•</span>
                  <span className="inline-flex items-center gap-1 text-[10px] sm:text-xs text-emerald-600 font-medium">
                    <div className="h-1.5 w-1.5 bg-emerald-500 rounded-full animate-pulse" />
                    Active
                  </span>
                </>
              )}
            </div>
            {/* Last message preview */}
            <p className="text-xs sm:text-sm text-gray-600 mb-1 overflow-hidden" style={{
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              wordBreak: 'break-word',
              overflowWrap: 'break-word'
            }}>
              {chat.last_message || "No messages yet..."}
            </p>
            
            {/* Timestamp */}
            <div className="flex items-center gap-1 text-[10px] sm:text-xs text-gray-400">
              <Clock className="h-3 w-3" />
              {chat.last_message_at ? format(new Date(chat.last_message_at), "MMM dd, HH:mm") : format(parseISO(chat.date), "MMM dd, HH:mm")}
            </div>

            {/* Contact info badges */}
            {((chat.email && chat.email !== "Anonymous") || (chat.phone && chat.phone !== "Anonymous")) && (
              <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                {chat.email && chat.email !== "Anonymous" && (
                  <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 bg-gray-100 text-gray-600 rounded">
                    <AtSign className="h-2.5 w-2.5" />
                    {chat.email.length > 20 ? `${chat.email.substring(0, 20)}...` : chat.email}
                  </span>
                )}
                {chat.phone && chat.phone !== "Anonymous" && (
                  <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 bg-gray-100 text-gray-600 rounded">
                    <Phone className="h-2.5 w-2.5" />
                    {chat.phone}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Actions - Shows on hover on desktop, always visible on mobile */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0 rounded-md transition-all duration-200 hover:bg-gray-200 active:bg-gray-300 flex-shrink-0 opacity-0 group-hover:opacity-100 sm:opacity-100"
              onClick={(e) => e.stopPropagation()}
            >
              <MoreVertical className="h-4 w-4 text-gray-500" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="shadow-xl border-0 bg-white/95 backdrop-blur-sm">
            <DropdownMenuItem 
              onClick={(e) => { e.stopPropagation(); onDownload(); }}
              className="hover:bg-blue-50 focus:bg-blue-50"
            >
              <Download className="h-4 w-4 mr-2 text-blue-600" />
              <span className="font-medium">Download</span>
            </DropdownMenuItem>
            <DropdownMenuItem 
              onClick={(e) => { e.stopPropagation(); onEmailSummary(); }}
              disabled={sendingSummaryId === chat.chat_id}
              className="hover:bg-purple-50 focus:bg-purple-50"
            >
              {sendingSummaryId === chat.chat_id ? (
                <div className="animate-spin h-4 w-4 mr-2 border-2 border-gray-300 border-t-purple-600 rounded-full" />
              ) : (
                <Mail className="h-4 w-4 mr-2 text-purple-600" />
              )}
              <span className="font-medium">Email Summary</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}

const TAG_COLOR_CLASSES: Record<string, string> = {
  default: "bg-slate-100 text-slate-700",
  emerald: "bg-emerald-100 text-emerald-700",
  blue: "bg-sky-100 text-sky-700",
  purple: "bg-violet-100 text-violet-700",
  orange: "bg-orange-100 text-orange-700",
  rose: "bg-rose-100 text-rose-700"
};

export default function ChatHistoryPage() {
  const { user, loading: userLoading } = useUser();
  const [sendingSummaryId, setSendingSummaryId] = useState<string | null>(null);
  const [aiOptions, setAIOptions] = useState<{ value: string; label: string }[]>([{ value: "all", label: "All AI" }]);
  const [chats, setChats] = useState<Chat[]>([]);
  const [aiFilter, setAIFilter] = useState("all");
  const [dateRange, setDateRange] = useState({ from: "", to: "" });
  const [loading, setLoading] = useState(false);
  const [selectedChat, setSelectedChat] = useState<Chat | null>(null);
  const searchParams = useSearchParams();
  const deepLinkChatId = searchParams.get('chatId');
  
  // Tag management state
  const [allTags, setAllTags] = useState<LeadTag[]>([]);
  const [tagPopoverOpen, setTagPopoverOpen] = useState(false);

  // Check for stale interventions on mount and periodically
  useEffect(() => {
    const checkStaleInterventions = async () => {
      if (!user?.id) return;
      
      try {
        // Call the auto-disable function
        const response = await fetch('/api/conversations/auto-disable-stale');
        if (response.ok) {
          const data = await response.json();
          if (data.disabled_count > 0) {
            console.log(`[Auto-disable] Disabled ${data.disabled_count} stale interventions`);
            // Refresh chat list to show updated states
            const { data: freshChats } = await (await import("@/lib/supabase")).supabase
              .from("chat_history")
              .select("*")
              .eq("client_id", user.id)
              .order("date", { ascending: false });
            if (freshChats) {
              const chatsWithChannels = await Promise.all(
                freshChats.map(async (chat) => {
                  const { data: lastMessage } = await (await import("@/lib/supabase")).supabase
                    .from("messages")
                    .select("content, message_type, metadata, timestamp")
                    .eq("conversation_id", chat.chat_id)
                    .order("timestamp", { ascending: false })
                    .limit(1)
                    .maybeSingle();

                  const derivedChannel = determineChannel(chat as Chat, lastMessage ? [lastMessage] : []);

                  return {
                    ...chat,
                    channel: derivedChannel,
                    last_message: lastMessage?.content || chat.last_message || "No messages yet...",
                    last_message_at: lastMessage?.timestamp || chat.last_message_at || chat.date
                  } as Chat;
                })
              );

              setChats(chatsWithChannels);
            }
          }
        }
      } catch (error) {
        console.error('[Auto-disable] Error:', error);
      }
    };

    // Check on mount
    checkStaleInterventions();

    // Check every 5 minutes
    const interval = setInterval(checkStaleInterventions, 5 * 60 * 1000);

    return () => clearInterval(interval);
  }, [user?.id]);

  // Real-time polling for conversation updates
  useConversationPolling(user?.id, {
    enabled: !userLoading && !!user?.id,
    interval: 10000, // Poll every 10 seconds
    onUpdate: async (data) => {
      if (data.updated_conversations && data.updated_conversations.length > 0) {
        console.log('[Chat History] Received updates:', data.updated_conversations.length);
        
        // Fetch last message for updated conversations
        const updatedWithMessages = await Promise.all(
          data.updated_conversations.map(async (chat: any) => {
            const { data: messages } = await (await import("@/lib/supabase")).supabase
              .from("messages")
              .select("content, message_type, metadata, timestamp")
              .eq("conversation_id", chat.chat_id)
              .order("timestamp", { ascending: false })
              .limit(1);

            const lastMessage = messages?.[0];
            const derivedChannel = determineChannel(chat as Chat, lastMessage ? [lastMessage] : []);

            return {
              ...chat,
              channel: derivedChannel,
              last_message: lastMessage?.content || "No messages yet...",
              last_message_at: lastMessage?.timestamp || chat.last_message_at || chat.date
            } as Chat;
          })
        );
        
        // Merge updates into existing chats (preserve original data, update intervention fields)
        setChats((prevChats: Chat[]): Chat[] => {
          const updatedChatsMap = new Map<string, Chat>(updatedWithMessages.map((c: any) => [c.chat_id, c as Chat]));
          
          // Update existing chats or add new ones
          const mergedChats: Chat[] = prevChats.map((chat: Chat): Chat => {
            const updated = updatedChatsMap.get(chat.chat_id);
            if (updated) {
              updatedChatsMap.delete(chat.chat_id);
              // Merge: keep original chat data, only update intervention fields and last message
              return {
                ...chat,
                intervention_enabled: updated.intervention_enabled,
                intervention_started_at: updated.intervention_started_at,
                last_intervention_activity: updated.last_intervention_activity,
                intervened_by: updated.intervened_by,
                unread_count: updated.unread_count,
                last_customer_message_at: updated.last_customer_message_at,
                last_message: updated.last_message,
                last_message_at: updated.last_message_at || chat.last_message_at,
                channel: updated.channel || chat.channel,
              };
            }
            return chat;
          });
          
          // Add any new conversations
          const newChats: Chat[] = Array.from(updatedChatsMap.values());
          const result: Chat[] = [...newChats, ...mergedChats].sort((a: Chat, b: Chat) => {
            // Priority 1: Intervened conversations always at top
            const aIntervening = a.intervention_enabled === true;
            const bIntervening = b.intervention_enabled === true;
            
            if (aIntervening && !bIntervening) return -1;
            if (!aIntervening && bIntervening) return 1;
            
            // Priority 2: Sort by last message timestamp (same as initial load)
            const timeA = new Date(a.last_message_at || a.date).getTime();
            const timeB = new Date(b.last_message_at || b.date).getTime();
            return timeB - timeA;
          });
          return result;
        });
        
        // Update selected chat if it was updated (preserve selection and merge data)
        if (selectedChat) {
          const updatedSelected = data.updated_conversations.find(
            (c: any) => String(c.chat_id).trim() === String(selectedChat.chat_id).trim()
          );
          if (updatedSelected) {
            console.log('[Chat History] Updating selected chat after poll:', {
              oldId: selectedChat.chat_id,
              newId: updatedSelected.chat_id,
              interventionEnabled: updatedSelected.intervention_enabled
            });
            // Merge: keep original chat data, only update intervention fields
            setSelectedChat({
              ...selectedChat,
              intervention_enabled: updatedSelected.intervention_enabled,
              intervention_started_at: updatedSelected.intervention_started_at,
              last_intervention_activity: updatedSelected.last_intervention_activity,
              intervened_by: updatedSelected.intervened_by,
              unread_count: updatedSelected.unread_count,
              last_customer_message_at: updatedSelected.last_customer_message_at,
              channel: updatedSelected.channel || selectedChat.channel,
              last_message: updatedSelected.last_message || selectedChat.last_message,
              last_message_at: updatedSelected.last_message_at || selectedChat.last_message_at,
            });
          }
        }
      }
    },
  });

  // Fetch all tags once on mount
  useEffect(() => {
    async function fetchTags() {
      if (!user?.id) return;
      
      try {
        const { data, error } = await supabase
          .from("lead_tags")
          .select("id, name, color")
          .eq("user_id", user.id)
          .order("name");

        if (!error && data) {
          setAllTags(data);
        }
      } catch (error) {
        console.error("Error fetching tags:", error);
      }
    }

    if (!userLoading && user?.id) {
      fetchTags();
    }
  }, [userLoading, user]);

  // Move fetchChats inside useEffect to fix dependency issue
  useEffect(() => {
    async function fetchChats() {
      if (!user?.id) return;
      setLoading(true);
      
      try {
        // Fetch tag mappings for this user
        const { data: tagMappings } = await supabase
          .from("lead_tag_map")
          .select("lead_id, tag_id")
          .eq("user_id", user.id);

        // Build tag map for quick lookup
        const tagMap = new Map<string, string[]>();
        if (tagMappings) {
          tagMappings.forEach((mapping: any) => {
            if (!tagMap.has(mapping.lead_id)) {
              tagMap.set(mapping.lead_id, []);
            }
            tagMap.get(mapping.lead_id)!.push(mapping.tag_id);
          });
        }

        let query = (await import("@/lib/supabase")).supabase.from("chat_history").select("*").eq("client_id", user.id);
        if (aiFilter !== "all") {
          query = query.eq("ai_name", aiFilter);
        }
        if (dateRange.from) {
          query = query.gte("date", dateRange.from);
        }
        if (dateRange.to) {
          query = query.lte("date", dateRange.to);
        }
        const { data, error } = await query;
        if (!error && data) {
          // Fetch last message and timestamp for each chat, and attach tags
          const chatsWithMessages = await Promise.all(
            data.map(async (chat) => {
              const { data: messages } = await (await import("@/lib/supabase")).supabase
                .from("messages")
                .select("content, message_type, metadata, timestamp")
                .eq("conversation_id", chat.chat_id)
                .order("timestamp", { ascending: false })
                .limit(1);

              const lastMessage = messages?.[0];
              const derivedChannel = determineChannel(chat as Chat, lastMessage ? [lastMessage] : []);
              
              // Attach tags if this chat has an end_user_id
              let chatTags: LeadTag[] = [];
              if (chat.end_user_id) {
                const tagIds = tagMap.get(chat.end_user_id) || [];
                chatTags = allTags.filter(tag => tagIds.includes(tag.id));
              }
              
              return {
                ...chat,
                channel: derivedChannel,
                last_message: lastMessage?.content || "No messages yet...",
                last_message_at: lastMessage?.timestamp || chat.date,
                tags: chatTags
              } as Chat;
            })
          );
          
          // Sort: Intervened conversations first, then by last message timestamp
          chatsWithMessages.sort((a, b) => {
            // Priority 1: Intervened conversations always at top
            const aIntervening = a.intervention_enabled === true;
            const bIntervening = b.intervention_enabled === true;
            
            if (aIntervening && !bIntervening) return -1; // a comes first
            if (!aIntervening && bIntervening) return 1;  // b comes first
            
            // Priority 2: If both intervening or both not intervening, sort by timestamp
            const timeA = new Date(a.last_message_at || a.date).getTime();
            const timeB = new Date(b.last_message_at || b.date).getTime();
            return timeB - timeA;
          });
          
          setChats(chatsWithMessages);
        }
      } catch (error) {
        console.error("Error fetching chats:", error);
      }
      
      setLoading(false);
    }

    if (!userLoading && user?.id) {
      fetchChats();
    }
  }, [aiFilter, dateRange.from, dateRange.to, userLoading, user, allTags]);

  // Deep link: select chat by chatId from URL when chats are loaded
  useEffect(() => {
    if (!deepLinkChatId || !chats || chats.length === 0) return;
    const target = chats.find((c) => (c.chat_id || '').trim() === deepLinkChatId.trim());
    if (target) setSelectedChat(target);
  }, [deepLinkChatId, chats]);

  useEffect(() => {
    async function fetchAIs() {
      if (!user || !user.id) return;
      const { data, error } = await (await import("@/lib/supabase")).supabase
        .from("chat_history")
        .select("ai_name")
        .eq("client_id", user.id)
        .neq("ai_name", null);
      if (!error && data) {
        const uniqueNames = Array.from(new Set(data.map((row: any) => row.ai_name))).filter(Boolean);
        setAIOptions([
          { value: "all", label: "All AI" },
          ...uniqueNames.map((name) => ({ value: name, label: name })),
        ]);
      }
    }
    fetchAIs();
  }, [user]);

  const sendSummaryEmail = async (chat: Chat) => {
    setSendingSummaryId(chat.chat_id);
    try {
      const response = await fetch("https://growbro-backend.fly.dev/api/conversation/summary-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversation_id: chat.chat_id,
          ai_id: chat.ai_id || chat.aiId || chat.aiID // fallback for various naming
        })
      });
      const result = await response.json();
      if (response.ok && result.success) {
        alert(`Summary email for conversation ${chat.chat_id} sent successfully!`);
      } else {
        alert(`Failed to send summary email for conversation ${chat.chat_id}: ${result.error || 'Unknown error'}`);
      }
    } catch (e) {
      alert(`Failed to send summary email for conversation ${chat.chat_id}: ${e instanceof Error ? e.message : 'Unknown error'}`);
    } finally {
      setSendingSummaryId(null);
    }
  };

  const toggleChatTag = async (chat: Chat, tag: LeadTag) => {
    if (!user?.id || !chat.end_user_id) return;

    const hasTag = (chat.tags || []).some(t => t.id === tag.id);

    try {
      if (hasTag) {
        // Remove tag
        const { error } = await supabase
          .from("lead_tag_map")
          .delete()
          .eq("lead_id", chat.end_user_id)
          .eq("tag_id", tag.id)
          .eq("user_id", user.id);

        if (error) {
          toast.error("Failed to remove tag");
          return;
        }

        // Update local state
        setChats(prevChats => prevChats.map(c => 
          c.chat_id === chat.chat_id 
            ? { ...c, tags: (c.tags || []).filter(t => t.id !== tag.id) }
            : c
        ));
        
        // Update selected chat if it's the current one
        if (selectedChat?.chat_id === chat.chat_id) {
          setSelectedChat(prev => prev ? {
            ...prev,
            tags: (prev.tags || []).filter(t => t.id !== tag.id)
          } : null);
        }
      } else {
        // Add tag
        const { error } = await supabase
          .from("lead_tag_map")
          .insert({
            user_id: user.id,
            lead_id: chat.end_user_id,
            tag_id: tag.id
          });

        if (error) {
          toast.error("Failed to add tag");
          return;
        }

        // Update local state
        setChats(prevChats => prevChats.map(c => 
          c.chat_id === chat.chat_id 
            ? { ...c, tags: [...(c.tags || []), tag] }
            : c
        ));
        
        // Update selected chat if it's the current one
        if (selectedChat?.chat_id === chat.chat_id) {
          setSelectedChat(prev => prev ? {
            ...prev,
            tags: [...(prev.tags || []), tag]
          } : null);
        }
      }
    } catch (error) {
      console.error("Error toggling tag:", error);
      toast.error("Failed to update tag");
    }
  };

  const handleDownload = async (chatId: string) => {
    const chat = chats.find((c) => c.chat_id === chatId);
    if (!chat) return;
    // Fetch messages for this chat
    const { data: messages, error } = await (await import("@/lib/supabase")).supabase
      .from("messages")
      .select("*")
      .eq("conversation_id", chatId)
      .order("timestamp", { ascending: true });
    if (error) {
      alert("Failed to fetch conversation messages.");
      return;
    }
    if (!messages || messages.length === 0) {
      alert("No messages found for this conversation.");
      return;
    }
    // Format messages as plain text
    const lines = messages.map((msg: any) => {
      const sender = msg.sender === "bot" ? chat.ai_name : "Client";
      const time = msg.timestamp ? ` [${msg.timestamp}]` : "";
      return `${sender}${time}: ${msg.content}`;
    });
    const text = lines.join("\n\n");
    // Download as txt file
    const blob = new Blob([text], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `conversation_${chatId}.txt`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 0);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-green-50/30 to-slate-50">
      <style jsx global>{`
        .scrollbar-hide::-webkit-scrollbar {
          display: none;
        }
        .scrollbar-hide {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>
      <Header
        title="Live Chat"
        description="Real-time customer conversations and messaging"
        showTitleInHeader={false}
      />
      
      {/* Mobile Filters - Compact Horizontal */}
      <div className="lg:hidden bg-white px-4 py-3 border-b border-slate-100 shadow-sm sticky top-0 z-20">
        <div className="flex items-center gap-2.5 overflow-x-auto pb-1 scrollbar-hide">
          <Select value={aiFilter} onValueChange={setAIFilter}>
            <SelectTrigger className="w-[140px] h-10 text-sm bg-white border-gray-200 shadow-sm rounded-lg">
              <SelectValue placeholder="All AIs" />
            </SelectTrigger>
            <SelectContent>
              {aiOptions.map((ai) => (
                <SelectItem key={ai.value} value={ai.value} className="text-xs">{ai.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          
          <Input
            type="date"
            value={dateRange.from}
            onChange={e => setDateRange({ ...dateRange, from: e.target.value })}
            className="w-[120px] h-10 text-sm bg-white border-gray-200 shadow-sm rounded-lg"
          />
          
          <span className="text-sm text-gray-400 font-medium">to</span>
          
          <Input
            type="date"
            value={dateRange.to}
            onChange={e => setDateRange({ ...dateRange, to: e.target.value })}
            className="w-[120px] h-10 text-sm bg-white border-gray-200 shadow-sm rounded-lg"
          />
          
          <Badge className="ml-auto bg-green-500 text-white text-sm whitespace-nowrap px-3 py-1.5 rounded-lg shadow-sm">
            {chats.length}
          </Badge>
        </div>
      </div>

      {/* Desktop Filters - Compact for laptops */}
      <div className="hidden lg:block bg-white px-4 lg:px-5 xl:px-6 py-3 lg:py-3.5 xl:py-4 border-b border-slate-100 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-3">
            <div className="px-4 py-2 bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg border border-green-200">
              <span className="text-sm font-medium text-green-700">
                {chats.length} conversations
              </span>
            </div>
          </div>
        </div>

        {/* Smooth Filters - Compact */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 lg:gap-3.5 xl:gap-4 p-3 lg:p-3.5 xl:p-4 bg-gradient-to-r from-slate-50 to-blue-50/30 rounded-xl border border-slate-200/50 shadow-sm">
          {/* AI Filter - Compact */}
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <div className="flex items-center justify-center w-7 h-7 bg-green-100 rounded-lg flex-shrink-0">
              <Bot className="h-3.5 w-3.5 text-green-600" />
            </div>
            <span className="text-gray-700 text-xs font-semibold flex-shrink-0">AI:</span>
            <Select value={aiFilter} onValueChange={setAIFilter}>
              <SelectTrigger className="w-full lg:w-[140px] xl:w-[160px] bg-white border-gray-200 shadow-sm hover:border-green-300 transition-colors text-xs lg:text-sm">
                <SelectValue placeholder="Select AI" />
              </SelectTrigger>
              <SelectContent>
                {aiOptions.map((ai) => (
                  <SelectItem key={ai.value} value={ai.value}>{ai.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Date Range Filter - Compact */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 lg:gap-2 w-full sm:w-auto">
              <div className="flex items-center justify-center w-7 h-7 bg-emerald-100 rounded-lg flex-shrink-0">
                <Calendar className="h-3.5 w-3.5 text-emerald-600" />
              </div>
              <span className="text-gray-700 text-xs font-semibold flex-shrink-0">From:</span>
              <Input
                type="date"
                value={dateRange.from}
                onChange={e => setDateRange({ ...dateRange, from: e.target.value })}
                className="flex-1 lg:w-[110px] xl:w-[130px] bg-white border-gray-200 shadow-sm hover:border-emerald-300 transition-colors text-xs"
              />
            </div>
            <div className="flex items-center gap-1.5 lg:gap-2 w-full sm:w-auto">
              <span className="text-gray-700 text-xs font-semibold flex-shrink-0 sm:ml-0 ml-9">To:</span>
              <Input
                type="date"
                value={dateRange.to}
                onChange={e => setDateRange({ ...dateRange, to: e.target.value })}
                className="flex-1 lg:w-[110px] xl:w-[130px] bg-white border-gray-200 shadow-sm hover:border-emerald-300 transition-colors text-xs"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Elegant Two-Pane Layout - Optimized for Laptop Screens */}
      <div className="flex h-[calc(100vh-180px)] sm:h-[calc(100vh-200px)] lg:h-[calc(100vh-180px)] gap-0 sm:gap-3 px-0 sm:px-4 py-0 sm:py-4">
        {/* Smooth Chat List Pane - Narrower on laptops, wider on large monitors */}
        <div className={`${selectedChat ? "hidden lg:flex lg:w-[280px] xl:w-[320px] 2xl:w-[380px]" : "flex w-full lg:w-[280px] xl:w-[320px] 2xl:w-[380px]"} bg-white flex-col rounded-none sm:rounded-2xl shadow-none sm:shadow-lg border-0 sm:border border-slate-200`}>
          {/* Clean Search Header */}
          <div className="p-4 sm:p-6 border-b border-slate-100 bg-slate-50/30">
            <div className="relative">
              <div className="absolute inset-y-0 left-0 flex items-center pl-4">
                <Search className="h-4 w-4 text-gray-400" />
              </div>
              <Input
                placeholder="Search conversations..."
                className="pl-11 h-11 text-base bg-white/80 border-gray-200 shadow-sm hover:shadow-md focus:shadow-lg transition-all duration-200 rounded-xl"
                // Add search functionality later if needed
              />
            </div>
          </div>

          <ScrollArea className="flex-1">
            {loading ? (
              <div className="flex items-center justify-center p-12">
                <div className="text-center">
                  <div className="relative">
                    <div className="animate-spin rounded-full h-10 w-10 border-4 border-gray-200 border-t-green-600 mx-auto mb-4"></div>
                    <div className="absolute inset-0 rounded-full bg-green-50 opacity-20 animate-pulse"></div>
                  </div>
                  <p className="text-gray-700 font-medium">Loading conversations...</p>
                  <p className="text-gray-500 text-sm mt-1">Please wait while we fetch your data</p>
                </div>
              </div>
            ) : chats.length === 0 ? (
              <div className="flex items-center justify-center p-12">
                <div className="text-center">
                  <div className="w-16 h-16 bg-gradient-to-br from-gray-100 to-gray-200 rounded-2xl flex items-center justify-center mx-auto mb-4">
                    <MessageCircle className="h-8 w-8 text-gray-400" />
                  </div>
                  <p className="text-lg font-semibold text-gray-700 mb-2">No conversations found</p>
                  <p className="text-sm text-gray-500 max-w-xs">Try adjusting your filters or check back later for new conversations</p>
                </div>
              </div>
            ) : (
              <div className="p-2 sm:p-2 space-y-1.5">
                {chats.map((chat) => (
                  <ChatListItem
                    key={chat.chat_id}
                    chat={chat}
                    isSelected={selectedChat?.chat_id === chat.chat_id}
                    onClick={() => setSelectedChat(chat)}
                    onDownload={() => handleDownload(chat.chat_id)}
                    onEmailSummary={() => sendSummaryEmail(chat)}
                    sendingSummaryId={sendingSummaryId}
                  />
                ))}
              </div>
            )}
          </ScrollArea>
        </div>

        {/* Smooth Conversation Pane - Maximized on laptops */}
        <div className={`${selectedChat ? "flex w-full lg:flex-1" : "hidden lg:flex lg:flex-1"} flex-col`}>
          <ConversationViewer 
            chat={selectedChat} 
            onBack={() => setSelectedChat(null)}
            onEmailSummary={(chat) => sendSummaryEmail(chat)}
            sendingSummaryId={sendingSummaryId}
            onInterventionToggle={(chatId, enabled) => {
              // Update chat list immediately (intervention toggle or mark as read)
              setChats(prevChats => 
                prevChats.map(c => 
                  c.chat_id === chatId 
                    ? { ...c, intervention_enabled: enabled, unread_count: 0 }
                    : c
                )
              );
            }}
            allTags={allTags}
            tagPopoverOpen={tagPopoverOpen}
            setTagPopoverOpen={setTagPopoverOpen}
            toggleChatTag={toggleChatTag}
          />
        </div>
      </div>
    </div>
  );
}