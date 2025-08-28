/**
 * useCollaboration Hook
 * Simplified interface for collaboration features
 */

import { useState, useEffect, useCallback, useRef } from "react";
import socketClient from "@/utils/socketClient";
import { toast } from "react-toastify";

export function useCollaboration(threadId, isShared = false) {
  const [annotations, setAnnotations] = useState({});
  const [participants, setParticipants] = useState([]);
  const [typingUsers, setTypingUsers] = useState(new Set());
  const [onlineUsers, setOnlineUsers] = useState(new Set());
  const [unreadCount, setUnreadCount] = useState(0);
  
  const typingTimeout = useRef(null);
  const isTyping = useRef(false);
  
  // Initialize socket connection
  useEffect(() => {
    if (!isShared || !threadId) return;
    
    // Connect to Socket.IO
    socketClient.connect();
    socketClient.joinThread(threadId);
    
    // Socket event listeners
    const unsubscribers = [
      // New annotation
      socketClient.on("annotation:new", (data) => {
        setAnnotations(prev => ({
          ...prev,
          [data.messageId]: [
            ...(prev[data.messageId] || []),
            data.annotation
          ]
        }));
        
        // Show notification
        toast.info(`New annotation from ${data.annotation.user.username}`);
        setUnreadCount(prev => prev + 1);
      }),
      
      // Participant joined
      socketClient.on("participant:active", (data) => {
        setOnlineUsers(prev => new Set([...prev, data.userId]));
        toast.info(`${data.username} joined the thread`);
      }),
      
      // Participant left
      socketClient.on("participant:inactive", (data) => {
        setOnlineUsers(prev => {
          const newSet = new Set(prev);
          newSet.delete(data.userId);
          return newSet;
        });
      }),
      
      // Typing indicator
      socketClient.on("typing:user", (data) => {
        if (data.isTyping) {
          setTypingUsers(prev => new Set([...prev, data.userId]));
        } else {
          setTypingUsers(prev => {
            const newSet = new Set(prev);
            newSet.delete(data.userId);
            return newSet;
          });
        }
      })
    ];
    
    // Cleanup
    return () => {
      unsubscribers.forEach(unsub => unsub());
      socketClient.leaveThread();
    };
  }, [threadId, isShared]);
  
  /**
   * Add annotation to a message
   */
  const addAnnotation = useCallback(async (messageId, text, type = 'comment') => {
    try {
      const response = await fetch(`/api/message/${messageId}/annotate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("futurix_native_llc_authToken")}`
        },
        body: JSON.stringify({
          annotation: text,
          type
        })
      });
      
      if (response.ok) {
        const data = await response.json();
        
        // Update local state
        setAnnotations(prev => ({
          ...prev,
          [messageId]: [...(prev[messageId] || []), data.annotation]
        }));
        
        // Emit to Socket.IO
        socketClient.annotationAdded({
          messageId,
          annotation: data.annotation
        });
        
        return data.annotation;
      } else {
        throw new Error("Failed to add annotation");
      }
    } catch (error) {
      console.error("Failed to add annotation:", error);
      toast.error("Failed to add annotation");
      throw error;
    }
  }, []);
  
  /**
   * Delete annotation
   */
  const deleteAnnotation = useCallback(async (annotationId, messageId) => {
    try {
      const response = await fetch(`/api/annotation/${annotationId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("futurix_native_llc_authToken")}`
        }
      });
      
      if (response.ok) {
        // Update local state
        setAnnotations(prev => ({
          ...prev,
          [messageId]: prev[messageId]?.filter(a => a.id !== annotationId) || []
        }));
        
        return true;
      } else {
        throw new Error("Failed to delete annotation");
      }
    } catch (error) {
      console.error("Failed to delete annotation:", error);
      toast.error("Failed to delete annotation");
      throw error;
    }
  }, []);
  
  /**
   * Share thread
   */
  const shareThread = useCallback(async (slug) => {
    try {
      const response = await fetch(`/api/workspace/thread/${slug}/share`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("futurix_native_llc_authToken")}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        
        // Copy to clipboard
        await navigator.clipboard.writeText(data.shareUrl);
        toast.success("Share link copied to clipboard!");
        
        return data.shareUrl;
      } else {
        throw new Error("Failed to share thread");
      }
    } catch (error) {
      console.error("Failed to share thread:", error);
      toast.error("Failed to share thread");
      throw error;
    }
  }, []);
  
  /**
   * Handle typing indicator
   */
  const handleTyping = useCallback(() => {
    if (!isShared || !socketClient.connected) return;
    
    // Send typing start if not already typing
    if (!isTyping.current) {
      socketClient.startTyping();
      isTyping.current = true;
    }
    
    // Clear existing timeout
    if (typingTimeout.current) {
      clearTimeout(typingTimeout.current);
    }
    
    // Set timeout to stop typing
    typingTimeout.current = setTimeout(() => {
      socketClient.stopTyping();
      isTyping.current = false;
    }, 3000);
  }, [isShared]);
  
  /**
   * Mark thread as seen
   */
  const markAsSeen = useCallback(async () => {
    if (!threadId) return;
    
    try {
      await fetch(`/api/workspace/thread/${threadId}/seen`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("futurix_native_llc_authToken")}`
        }
      });
      
      setUnreadCount(0);
    } catch (error) {
      console.error("Failed to mark as seen:", error);
    }
  }, [threadId]);
  
  /**
   * Get annotations for a specific message
   */
  const getMessageAnnotations = useCallback((messageId) => {
    return annotations[messageId] || [];
  }, [annotations]);
  
  /**
   * Check if user is online
   */
  const isUserOnline = useCallback((userId) => {
    return onlineUsers.has(userId);
  }, [onlineUsers]);
  
  /**
   * Check if user is typing
   */
  const isUserTyping = useCallback((userId) => {
    return typingUsers.has(userId);
  }, [typingUsers]);
  
  return {
    // State
    annotations,
    participants,
    typingUsers: Array.from(typingUsers),
    onlineUsers: Array.from(onlineUsers),
    unreadCount,
    isConnected: socketClient.connected,
    
    // Methods
    addAnnotation,
    deleteAnnotation,
    shareThread,
    handleTyping,
    markAsSeen,
    getMessageAnnotations,
    isUserOnline,
    isUserTyping,
    
    // Socket client (for advanced usage)
    socketClient
  };
}

/**
 * useAnnotations Hook
 * Simplified hook just for annotations
 */
export function useAnnotations(messageId) {
  const [annotations, setAnnotations] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Fetch annotations
  useEffect(() => {
    if (!messageId) return;
    
    const fetchAnnotations = async () => {
      try {
        const response = await fetch(`/api/message/${messageId}/annotations`);
        if (response.ok) {
          const data = await response.json();
          setAnnotations(data.annotations || []);
        }
      } catch (error) {
        console.error("Failed to fetch annotations:", error);
      } finally {
        setLoading(false);
      }
    };
    
    fetchAnnotations();
    
    // Poll for updates every 10 seconds
    const interval = setInterval(fetchAnnotations, 10000);
    
    return () => clearInterval(interval);
  }, [messageId]);
  
  return { annotations, loading };
}

/**
 * useThreadParticipants Hook
 * Manage thread participants
 */
export function useThreadParticipants(threadId) {
  const [participants, setParticipants] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Fetch participants
  const fetchParticipants = useCallback(async () => {
    if (!threadId) return;
    
    try {
      const response = await fetch(`/api/workspace/thread/${threadId}/participants`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("futurix_native_llc_authToken")}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setParticipants(data.participants || []);
      }
    } catch (error) {
      console.error("Failed to fetch participants:", error);
    } finally {
      setLoading(false);
    }
  }, [threadId]);
  
  useEffect(() => {
    fetchParticipants();
    
    // Refresh every 30 seconds
    const interval = setInterval(fetchParticipants, 30000);
    
    return () => clearInterval(interval);
  }, [fetchParticipants]);
  
  return { participants, loading, refetch: fetchParticipants };
}