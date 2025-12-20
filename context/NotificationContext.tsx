"use client";
import React, { createContext, useContext, useState, useEffect, useRef, ReactNode } from "react";
import { createClientComponentClient } from "@supabase/auth-helpers-nextjs";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import { MessageCircle, Clock } from "lucide-react";

const supabase = createClientComponentClient();

export interface Notification {
  id: string;
  content: string;
  unread: boolean;
  time: string;
  icon?: React.ReactNode;
  conversation_id?: string;
  link?: string;
  type?: 'message' | 'booking' | 'other';
  customer_name?: string;
}

interface NotificationContextType {
  notifications: Notification[];
  addNotification: (notif: Omit<Notification, "id" | "unread" | "time">) => void;
  markAllRead: () => void;
  markAsRead: (id: string, conversation_id?: string) => void;
  loading: boolean;
  refetch: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

const POLL_INTERVAL = 15000; // Poll every 15 seconds

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  // Use ref to track last fetched IDs to avoid re-creating callbacks
  const lastFetchedIdsRef = useRef<Set<string>>(new Set());
  const isFirstFetchRef = useRef(true);

  // Fetch notifications from the API
  const fetchNotifications = async (showToastForNew = false) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        setLoading(false);
        return;
      }

      const response = await fetch('/api/notifications?limit=30', {
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
        },
      });

      if (!response.ok) {
        console.error('[Notifications] Failed to fetch:', response.status);
        setLoading(false);
        return;
      }

      const data = await response.json();
      const fetchedNotifications = data.notifications || [];

      // Transform API format to local format
      const transformed: Notification[] = fetchedNotifications.map((n: any) => {
        // Use direct fields from the simplified API response
        const customerName = n.customer_name || 'Customer';
        const messageContent = n.message_preview || 'New message';
        const timestamp = n.created_at;

        return {
          id: n.id,
          content: n.message_preview || 'New message', // Simplified content
          time: formatDistanceToNow(new Date(n.created_at), { addSuffix: true }),
          unread: !n.is_read,
          conversation_id: n.conversation_id,
          customer_name: n.customer_name,
          link: n.link,
          type: n.type as any,
          icon: React.createElement(MessageCircle, { className: "h-4 w-4 text-emerald-500" }),
        };
      });

      // Check for new notifications (not seen before) - only after first fetch
      if (showToastForNew && !isFirstFetchRef.current && lastFetchedIdsRef.current.size > 0) {
        const newNotifications = transformed.filter(n => !lastFetchedIdsRef.current.has(n.id) && n.unread);

        // Only show toast for the most recent new notification to avoid spam
        if (newNotifications.length > 0) {
          const latest = newNotifications[0];
          const isBooking = latest.type === 'booking';

          toast.info(isBooking ? `New Booking: ${latest.customer_name}` : `New message from ${latest.customer_name}`, {
            description: latest.content.substring(0, 70) + (latest.content.length > 70 ? '...' : ''),
            action: {
              label: 'View',
              onClick: () => {
                if (latest.link) {
                  window.location.href = latest.link;
                } else if (latest.conversation_id) {
                  window.location.href = `/chat-history?chatId=${latest.conversation_id}`;
                }
              },
            },
          });
        }
      }

      // Update last fetched IDs ref
      lastFetchedIdsRef.current = new Set(transformed.map((n: Notification) => n.id));
      isFirstFetchRef.current = false;

      setNotifications(transformed);
    } catch (error) {
      console.error('[Notifications] Error fetching:', error);
    } finally {
      setLoading(false);
    }
  };

  // Initial fetch on mount
  useEffect(() => {
    fetchNotifications(false);
  }, []);

  // Polling for updates
  useEffect(() => {
    const interval = setInterval(() => {
      fetchNotifications(true);
    }, POLL_INTERVAL);

    return () => clearInterval(interval);
  }, []);

  // Add local notification (for immediate feedback)
  const addNotification = (notif: Omit<Notification, "id" | "unread" | "time">) => {
    setNotifications(prev => [
      {
        ...notif,
        id: `local-${Date.now()}-${Math.random()}`,
        unread: true,
        time: 'Just now',
      },
      ...prev,
    ]);
  };

  // Mark all as read
  const markAllRead = async () => {
    setNotifications(prev => prev.map(n => ({ ...n, unread: false })));

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) return;

      // Mark all in the database via a batch update
      const unreadConvIds = notifications
        .filter(n => n.unread && n.conversation_id)
        .map(n => n.conversation_id);

      // Use Promise.all for parallel requests
      await Promise.all(
        [...new Set(unreadConvIds)].map(convId =>
          fetch(`/api/notifications/${convId}/mark-read`, {
            method: 'PUT',
            headers: {
              'Authorization': `Bearer ${session.access_token}`,
            },
          }).catch(err => console.error('[Notifications] Error marking read:', err))
        )
      );
    } catch (error) {
      console.error('[Notifications] Error marking all read:', error);
    }
  };

  // Mark single notification as read
  const markAsRead = async (id: string, conversation_id?: string) => {
    // Optimistic update
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, unread: false } : n));

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) return;

      // Mark the specific notification as read in the database
      await fetch(`/api/notifications/${id}/mark-read`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
        },
      });

      // If it's a conversation, we might want to also call the PUT endpoint 
      // to clear all messages for that chat (business logic choice)
      if (conversation_id) {
        await fetch(`/api/notifications/${conversation_id}/mark-read`, {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
          },
        });
      }
    } catch (error) {
      console.error('[Notifications] Error marking read:', error);
      // Revert on error
      fetchNotifications(false);
    }
  };

  return (
    <NotificationContext.Provider value={{ notifications, addNotification, markAllRead, markAsRead, loading, refetch: () => fetchNotifications(false) }}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error("useNotifications must be used within NotificationProvider");
  return ctx;
}

// Helper function to format time ago
function formatTimeAgo(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString();
}
