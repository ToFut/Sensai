import { useState, useEffect, useCallback, useRef } from "react";
import socketClient from "../utils/socketClient";
import { useUser } from "./useUser";

/**
 * React Hook for Real-time Chat Features
 * Provides real-time message updates, typing indicators, presence tracking, and read receipts
 */
export function useRealtimeChat(threadId, workspaceId) {
  const { user } = useUser();
  const [isConnected, setIsConnected] = useState(false);
  const [connectionError, setConnectionError] = useState(null);
  const [messages, setMessages] = useState([]);
  const [typingUsers, setTypingUsers] = useState([]);
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [readReceipts, setReadReceipts] = useState(new Map());
  
  const typingTimeoutRef = useRef(null);
  const isTypingRef = useRef(false);
  const currentThreadIdRef = useRef(null);

  /**
   * Initialize socket connection
   */
  const initializeConnection = useCallback(async () => {
    if (!user?.id) return;

    try {
      const token = localStorage.getItem("anythingllm_authToken");
      if (!token) {
        setConnectionError("No authentication token found");
        return;
      }

      const connected = await socketClient.connect(token);
      if (!connected) {
        setConnectionError("Failed to connect to real-time server");
      }
    } catch (error) {
      console.error("Failed to initialize socket connection:", error);
      setConnectionError(error.message);
    }
  }, [user]);

  /**
   * Handle new message from socket
   */
  const handleNewMessage = useCallback((messageData) => {
    if (messageData.threadId !== threadId) return;

    const newMessage = {
      id: messageData.messageId,
      prompt: messageData.message,
      response: null,
      user_id: messageData.userId,
      username: messageData.username,
      include: true,
      createdAt: messageData.timestamp,
      messageType: messageData.messageType,
      attachments: messageData.attachments || [],
      mentionedUsers: messageData.mentionedUsers || [],
    };

    setMessages(prev => {
      // Avoid duplicates
      if (prev.find(msg => msg.id === newMessage.id)) {
        return prev;
      }
      return [...prev, newMessage];
    });

    // Clear typing for this user
    setTypingUsers(prev => prev.filter(u => u.userId !== messageData.userId));
  }, [threadId]);

  /**
   * Handle typing start
   */
  const handleTypingStart = useCallback((data) => {
    if (data.threadId !== threadId || data.userId === user?.id) return;

    setTypingUsers(prev => {
      // Avoid duplicates
      if (prev.find(u => u.userId === data.userId)) {
        return prev;
      }
      return [...prev, {
        userId: data.userId,
        username: data.username,
        startedAt: new Date(data.timestamp),
      }];
    });
  }, [threadId, user?.id]);

  /**
   * Handle typing stop
   */
  const handleTypingStop = useCallback((data) => {
    if (data.threadId !== threadId) return;

    setTypingUsers(prev => prev.filter(u => u.userId !== data.userId));
  }, [threadId]);

  /**
   * Handle user joining thread
   */
  const handleUserJoinedThread = useCallback((data) => {
    if (data.threadId !== threadId) return;

    setOnlineUsers(prev => {
      if (prev.find(u => u.userId === data.userId)) {
        return prev;
      }
      return [...prev, {
        userId: data.userId,
        username: data.username,
        joinedAt: new Date(data.timestamp),
        status: "online",
      }];
    });
  }, [threadId]);

  /**
   * Handle user leaving thread
   */
  const handleUserLeftThread = useCallback((data) => {
    if (data.threadId !== threadId) return;

    setOnlineUsers(prev => prev.filter(u => u.userId !== data.userId));
    setTypingUsers(prev => prev.filter(u => u.userId !== data.userId));
  }, [threadId]);

  /**
   * Handle presence update
   */
  const handlePresenceUpdate = useCallback((data) => {
    if (data.threadId !== threadId) return;

    setOnlineUsers(prev => {
      const updated = prev.map(user => 
        user.userId === data.userId 
          ? { ...user, status: data.status, lastActivity: new Date(data.timestamp) }
          : user
      );

      // If user not in list and status is online, add them
      if (data.status === "online" && !prev.find(u => u.userId === data.userId)) {
        updated.push({
          userId: data.userId,
          username: data.username,
          status: data.status,
          lastActivity: new Date(data.timestamp),
        });
      }

      // Remove offline users
      return data.status === "offline" 
        ? updated.filter(u => u.userId !== data.userId)
        : updated;
    });
  }, [threadId]);

  /**
   * Handle message read receipt
   */
  const handleMessageRead = useCallback((data) => {
    if (data.threadId !== threadId) return;

    setReadReceipts(prev => {
      const updated = new Map(prev);
      const messageId = data.messageId;
      
      if (!updated.has(messageId)) {
        updated.set(messageId, []);
      }
      
      const readers = updated.get(messageId);
      if (!readers.find(r => r.userId === data.userId)) {
        readers.push({
          userId: data.userId,
          username: data.username,
          readAt: new Date(data.readAt),
        });
      }
      
      return updated;
    });
  }, [threadId]);

  /**
   * Handle thread joined confirmation
   */
  const handleThreadJoined = useCallback((data) => {
    if (data.threadId !== threadId) return;

    setParticipants(data.participants || []);
    setOnlineUsers(data.presence?.filter(p => p.status === "online") || []);
  }, [threadId]);

  /**
   * Handle participant added
   */
  const handleParticipantAdded = useCallback((data) => {
    if (data.threadId !== threadId) return;

    setParticipants(prev => {
      if (prev.find(p => p.userId === data.user.id)) {
        return prev;
      }
      return [...prev, {
        userId: data.user.id,
        user: data.user,
        role: "member", // Default role
        joinedAt: data.timestamp,
      }];
    });
  }, [threadId]);

  /**
   * Handle participant removed
   */
  const handleParticipantRemoved = useCallback((data) => {
    if (data.threadId !== threadId) return;

    setParticipants(prev => prev.filter(p => p.userId !== data.user.id));
    setOnlineUsers(prev => prev.filter(u => u.userId !== data.user.id));
    setTypingUsers(prev => prev.filter(u => u.userId !== data.user.id));
  }, [threadId]);

  /**
   * Handle connection status changes
   */
  const handleConnectionStatus = useCallback((data) => {
    setIsConnected(data.connected);
    if (data.error) {
      setConnectionError(data.error);
    } else {
      setConnectionError(null);
    }
  }, []);

  /**
   * Set up event listeners
   */
  useEffect(() => {
    if (!socketClient.isSocketConnected()) return;

    // Set up all event listeners
    const eventHandlers = [
      ["connection_status", handleConnectionStatus],
      ["new_message", handleNewMessage],
      ["user_typing_start", handleTypingStart],
      ["user_typing_stop", handleTypingStop],
      ["user_joined_thread", handleUserJoinedThread],
      ["user_left_thread", handleUserLeftThread],
      ["presence_updated", handlePresenceUpdate],
      ["message_read", handleMessageRead],
      ["thread_joined", handleThreadJoined],
      ["thread_participant_added", handleParticipantAdded],
      ["thread_participant_removed", handleParticipantRemoved],
    ];

    eventHandlers.forEach(([event, handler]) => {
      socketClient.on(event, handler);
    });

    return () => {
      eventHandlers.forEach(([event, handler]) => {
        socketClient.off(event, handler);
      });
    };
  }, [
    handleConnectionStatus,
    handleNewMessage,
    handleTypingStart,
    handleTypingStop,
    handleUserJoinedThread,
    handleUserLeftThread,
    handlePresenceUpdate,
    handleMessageRead,
    handleThreadJoined,
    handleParticipantAdded,
    handleParticipantRemoved,
  ]);

  /**
   * Join thread when threadId changes
   */
  useEffect(() => {
    if (!threadId || !socketClient.isSocketConnected()) return;

    // Leave previous thread
    if (currentThreadIdRef.current && currentThreadIdRef.current !== threadId) {
      socketClient.leaveThread(currentThreadIdRef.current);
    }

    // Join new thread
    socketClient.joinThread(threadId);
    currentThreadIdRef.current = threadId;

    return () => {
      if (threadId) {
        socketClient.leaveThread(threadId);
        currentThreadIdRef.current = null;
      }
    };
  }, [threadId]);

  /**
   * Initialize connection when user is available
   */
  useEffect(() => {
    if (user?.id && !socketClient.isSocketConnected()) {
      initializeConnection();
    }
  }, [user, initializeConnection]);

  /**
   * Send a message
   */
  const sendMessage = useCallback((message, messageType = "user", attachments = []) => {
    if (!threadId || !socketClient.isSocketConnected()) {
      console.warn("Cannot send message - not connected to thread");
      return false;
    }

    socketClient.sendMessage(threadId, message, messageType, attachments);
    
    // Stop typing indicator since message is sent
    if (isTypingRef.current) {
      stopTyping();
    }

    return true;
  }, [threadId]);

  /**
   * Start typing indicator
   */
  const startTyping = useCallback(() => {
    if (!threadId || !socketClient.isSocketConnected() || isTypingRef.current) return;

    isTypingRef.current = true;
    socketClient.startTyping(threadId);

    // Clear existing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    // Auto-stop typing after 5 seconds
    typingTimeoutRef.current = setTimeout(() => {
      stopTyping();
    }, 5000);
  }, [threadId]);

  /**
   * Stop typing indicator
   */
  const stopTyping = useCallback(() => {
    if (!threadId || !socketClient.isSocketConnected() || !isTypingRef.current) return;

    isTypingRef.current = false;
    socketClient.stopTyping(threadId);

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }
  }, [threadId]);

  /**
   * Mark message as read
   */
  const markMessageRead = useCallback((messageId) => {
    if (!threadId || !socketClient.isSocketConnected()) return;

    socketClient.markMessageRead(messageId, threadId);
  }, [threadId]);

  /**
   * Update presence status
   */
  const updatePresence = useCallback((status) => {
    if (!threadId || !socketClient.isSocketConnected()) return;

    socketClient.updatePresence(status, threadId);
  }, [threadId]);

  /**
   * Get typing indicator text
   */
  const getTypingText = useCallback(() => {
    if (typingUsers.length === 0) return "";

    const names = typingUsers.map(user => user.username);
    
    if (names.length === 1) {
      return `${names[0]} is typing...`;
    } else if (names.length === 2) {
      return `${names[0]} and ${names[1]} are typing...`;
    } else {
      return `${names[0]}, ${names[1]} and ${names.length - 2} others are typing...`;
    }
  }, [typingUsers]);

  /**
   * Get read status for a message
   */
  const getMessageReadStatus = useCallback((messageId) => {
    const readers = readReceipts.get(messageId) || [];
    return {
      readCount: readers.length,
      readers: readers,
      isReadByAll: readers.length >= participants.filter(p => p.userId !== user?.id).length,
    };
  }, [readReceipts, participants, user?.id]);

  /**
   * Clean up on unmount
   */
  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      
      if (currentThreadIdRef.current) {
        socketClient.leaveThread(currentThreadIdRef.current);
      }
    };
  }, []);

  return {
    // Connection state
    isConnected,
    connectionError,
    
    // Chat data
    messages,
    participants,
    onlineUsers,
    typingUsers,
    readReceipts,
    
    // Actions
    sendMessage,
    startTyping,
    stopTyping,
    markMessageRead,
    updatePresence,
    
    // Utilities
    getTypingText,
    getMessageReadStatus,
    
    // Real-time status
    isTyping: isTypingRef.current,
    hasTypingUsers: typingUsers.length > 0,
    onlineUserCount: onlineUsers.length,
    participantCount: participants.length,
  };
}