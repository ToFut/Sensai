/**
 * Socket.IO Client for Collaboration Features
 * Minimal implementation for annotations and presence
 */

import { io } from "socket.io-client";

class SocketClient {
  constructor() {
    this.socket = null;
    this.isConnected = false;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.listeners = new Map();
    this.threadId = null;
  }
  
  /**
   * Initialize socket connection
   * Only connects if collaboration is enabled
   */
  connect() {
    // Check if collaboration is enabled
    const collaborationEnabled = localStorage.getItem("futurix_native_llc_collaboration") !== 'false';
    if (!collaborationEnabled) {
      console.log("Collaboration disabled, not connecting Socket.IO");
      return false;
    }
    
    // Get auth token
    const authToken = localStorage.getItem("futurix_native_llc_authToken");
    if (!authToken) {
      console.warn("No auth token, cannot connect Socket.IO");
      return false;
    }
    
    // Already connected
    if (this.socket?.connected) {
      return true;
    }
    
    // Create socket connection
    const socketUrl = process.env.NODE_ENV === 'production' 
      ? window.location.origin 
      : 'http://localhost:3001';
    
    this.socket = io(socketUrl, {
      auth: {
        token: authToken
      },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: this.maxReconnectAttempts,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      autoConnect: false
    });
    
    this.setupEventHandlers();
    this.socket.connect();
    
    // Make available globally for components
    window.socket = this.socket;
    
    return true;
  }
  
  /**
   * Setup core event handlers
   */
  setupEventHandlers() {
    // Connection events
    this.socket.on("connect", () => {
      console.log("Socket.IO connected");
      this.isConnected = true;
      this.reconnectAttempts = 0;
      
      // Rejoin thread if was in one
      if (this.threadId) {
        this.joinThread(this.threadId);
      }
      
      this.emit("connection:established");
    });
    
    this.socket.on("disconnect", (reason) => {
      console.log("Socket.IO disconnected:", reason);
      this.isConnected = false;
      this.emit("connection:lost", reason);
    });
    
    this.socket.on("connect_error", (error) => {
      console.error("Socket.IO connection error:", error);
      this.reconnectAttempts++;
      
      if (this.reconnectAttempts >= this.maxReconnectAttempts) {
        console.error("Max reconnection attempts reached");
        this.emit("connection:failed");
      }
    });
    
    // Error handling
    this.socket.on("error", (error) => {
      console.error("Socket.IO error:", error);
      this.emit("error", error);
    });
    
    // Collaboration events
    this.socket.on("annotation:new", (data) => {
      this.emit("annotation:new", data);
    });
    
    this.socket.on("participant:active", (data) => {
      this.emit("participant:active", data);
    });
    
    this.socket.on("participant:inactive", (data) => {
      this.emit("participant:inactive", data);
    });
    
    this.socket.on("typing:user", (data) => {
      this.emit("typing:user", data);
    });
    
    this.socket.on("presence:changed", (data) => {
      this.emit("presence:changed", data);
    });
  }
  
  /**
   * Join a thread room
   * @param {number} threadId - Thread ID to join
   */
  joinThread(threadId) {
    if (!this.socket?.connected) {
      console.warn("Socket not connected, cannot join thread");
      return false;
    }
    
    // Leave previous thread if in one
    if (this.threadId && this.threadId !== threadId) {
      this.leaveThread();
    }
    
    this.threadId = threadId;
    this.socket.emit("thread:join", threadId);
    console.log(`Joined thread ${threadId}`);
    
    return true;
  }
  
  /**
   * Leave current thread
   */
  leaveThread() {
    if (!this.socket?.connected || !this.threadId) {
      return false;
    }
    
    this.socket.emit("thread:leave", this.threadId);
    console.log(`Left thread ${this.threadId}`);
    this.threadId = null;
    
    return true;
  }
  
  /**
   * Emit annotation added event
   * @param {Object} data - Annotation data
   */
  annotationAdded(data) {
    if (!this.socket?.connected) return;
    
    this.socket.emit("annotation:added", {
      threadId: this.threadId,
      ...data
    });
  }
  
  /**
   * Start typing indicator
   */
  startTyping() {
    if (!this.socket?.connected || !this.threadId) return;
    
    this.socket.emit("typing:start", this.threadId);
  }
  
  /**
   * Stop typing indicator
   */
  stopTyping() {
    if (!this.socket?.connected || !this.threadId) return;
    
    this.socket.emit("typing:stop", this.threadId);
  }
  
  /**
   * Update presence status
   * @param {string} status - Status (online, away, busy)
   */
  updatePresence(status) {
    if (!this.socket?.connected) return;
    
    this.socket.emit("presence:update", status);
  }
  
  /**
   * Register event listener
   * @param {string} event - Event name
   * @param {Function} callback - Callback function
   * @returns {Function} Unsubscribe function
   */
  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    
    this.listeners.get(event).add(callback);
    
    // Return unsubscribe function
    return () => {
      const callbacks = this.listeners.get(event);
      if (callbacks) {
        callbacks.delete(callback);
      }
    };
  }
  
  /**
   * Remove event listener
   * @param {string} event - Event name
   * @param {Function} callback - Callback function
   */
  off(event, callback) {
    const callbacks = this.listeners.get(event);
    if (callbacks) {
      callbacks.delete(callback);
    }
  }
  
  /**
   * Emit event to listeners
   * @private
   */
  emit(event, data) {
    const callbacks = this.listeners.get(event);
    if (callbacks) {
      callbacks.forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error(`Error in event listener for ${event}:`, error);
        }
      });
    }
  }
  
  /**
   * Disconnect socket
   */
  disconnect() {
    if (this.socket) {
      this.leaveThread();
      this.socket.disconnect();
      this.socket = null;
      this.isConnected = false;
      window.socket = null;
    }
  }
  
  /**
   * Check if connected
   * @returns {boolean}
   */
  get connected() {
    return this.isConnected && this.socket?.connected;
  }
}

// Create singleton instance
const socketClient = new SocketClient();

// Auto-connect if user is logged in
if (typeof window !== 'undefined') {
  const authToken = localStorage.getItem("futurix_native_llc_authToken");
  if (authToken) {
    // Delay connection to allow React to mount
    setTimeout(() => {
      socketClient.connect();
    }, 1000);
  }
  
  // Disconnect on page unload
  window.addEventListener('beforeunload', () => {
    socketClient.disconnect();
  });
}

export default socketClient;