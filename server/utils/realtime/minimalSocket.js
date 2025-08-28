/**
 * Minimal Socket.IO Implementation
 * Only for human collaboration features, not AI responses
 */

const { Server } = require("socket.io");
const { userFromSocketToken } = require("../http");
const { ThreadParticipants } = require("../../models/threadParticipants");

let io = null;

/**
 * Initialize Socket.IO server with minimal configuration
 * @param {Object} server - HTTP server instance
 * @returns {Object} Socket.IO server instance
 */
function initializeSocketServer(server) {
  // Skip if collaboration is disabled
  if (process.env.ENABLE_COLLABORATION === 'false') {
    console.log("Collaboration disabled, skipping Socket.IO initialization");
    return null;
  }
  
  io = new Server(server, {
    cors: {
      origin: process.env.FRONTEND_URL || "http://localhost:3000",
      credentials: true
    },
    transports: ['websocket', 'polling'],
    pingInterval: 25000,
    pingTimeout: 60000,
    // Minimal configuration for performance
    serveClient: false,
    allowEIO3: true
  });
  
  // Authentication middleware
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token;
      if (!token) {
        return next(new Error("Authentication required"));
      }
      
      const user = await userFromSocketToken(token);
      if (!user) {
        return next(new Error("Invalid token"));
      }
      
      socket.userId = user.id;
      socket.user = user;
      next();
    } catch (error) {
      console.error("Socket authentication error:", error);
      next(new Error("Authentication failed"));
    }
  });
  
  // Connection handler
  io.on("connection", (socket) => {
    console.log(`User ${socket.user.username} connected via Socket.IO`);
    
    // Join user's personal room for notifications
    socket.join(`user-${socket.userId}`);
    
    // Store socket ID for presence tracking
    updateUserPresence(socket.userId, socket.id, 'online');
    
    /**
     * Join a shared thread room
     * Only if user has access
     */
    socket.on("thread:join", async (threadId) => {
      try {
        const hasAccess = await ThreadParticipants.hasAccess(socket.userId, threadId);
        
        if (hasAccess) {
          socket.join(`thread-${threadId}`);
          socket.threadId = threadId;
          
          // Notify others in thread
          socket.to(`thread-${threadId}`).emit("participant:active", {
            userId: socket.userId,
            username: socket.user.username
          });
          
          console.log(`User ${socket.user.username} joined thread ${threadId}`);
        } else {
          socket.emit("error", { message: "Access denied to this thread" });
        }
      } catch (error) {
        console.error("Error joining thread:", error);
        socket.emit("error", { message: "Failed to join thread" });
      }
    });
    
    /**
     * Leave a thread room
     */
    socket.on("thread:leave", (threadId) => {
      socket.leave(`thread-${threadId}`);
      
      // Notify others
      socket.to(`thread-${threadId}`).emit("participant:inactive", {
        userId: socket.userId
      });
      
      delete socket.threadId;
      console.log(`User ${socket.user.username} left thread ${threadId}`);
    });
    
    /**
     * Annotation added event
     * Broadcast to thread participants only
     */
    socket.on("annotation:added", async (data) => {
      const { threadId, messageId, annotation } = data;
      
      // Verify user has access
      const hasAccess = await ThreadParticipants.hasAccess(socket.userId, threadId);
      if (!hasAccess) return;
      
      // Broadcast to thread room
      socket.to(`thread-${threadId}`).emit("annotation:new", {
        messageId,
        annotation: {
          ...annotation,
          user: {
            id: socket.userId,
            username: socket.user.username
          }
        }
      });
    });
    
    /**
     * Typing indicator
     * Lightweight, no persistence
     */
    socket.on("typing:start", (threadId) => {
      socket.to(`thread-${threadId}`).emit("typing:user", {
        userId: socket.userId,
        username: socket.user.username,
        isTyping: true
      });
    });
    
    socket.on("typing:stop", (threadId) => {
      socket.to(`thread-${threadId}`).emit("typing:user", {
        userId: socket.userId,
        username: socket.user.username,
        isTyping: false
      });
    });
    
    /**
     * Simple presence update
     */
    socket.on("presence:update", (status) => {
      if (socket.threadId) {
        socket.to(`thread-${socket.threadId}`).emit("presence:changed", {
          userId: socket.userId,
          status
        });
      }
    });
    
    /**
     * Disconnect handler
     */
    socket.on("disconnect", () => {
      console.log(`User ${socket.user.username} disconnected`);
      
      // Update presence
      updateUserPresence(socket.userId, null, 'offline');
      
      // Notify thread if in one
      if (socket.threadId) {
        socket.to(`thread-${socket.threadId}`).emit("participant:inactive", {
          userId: socket.userId
        });
      }
    });
  });
  
  // Store instance globally for access from other modules
  global.io = io;
  
  console.log("Socket.IO server initialized (minimal mode)");
  return io;
}

/**
 * Update user presence in database
 * @private
 */
async function updateUserPresence(userId, socketId, status) {
  try {
    // Simple in-memory store for now (can be Redis later)
    if (!global.userPresence) {
      global.userPresence = new Map();
    }
    
    if (status === 'online') {
      global.userPresence.set(userId, {
        socketId,
        status,
        lastActivity: new Date()
      });
    } else {
      global.userPresence.delete(userId);
    }
  } catch (error) {
    console.error("Failed to update presence:", error);
  }
}

/**
 * Emit event to specific user
 * @param {number} userId - User ID
 * @param {string} event - Event name
 * @param {Object} data - Event data
 */
function emitToUser(userId, event, data) {
  if (!io) return;
  
  io.to(`user-${userId}`).emit(event, data);
}

/**
 * Emit event to thread participants
 * @param {number} threadId - Thread ID
 * @param {string} event - Event name
 * @param {Object} data - Event data
 */
function emitToThread(threadId, event, data) {
  if (!io) return;
  
  io.to(`thread-${threadId}`).emit(event, data);
}

/**
 * Get online users count for a thread
 * @param {number} threadId - Thread ID
 * @returns {number} Count of online users
 */
async function getOnlineCount(threadId) {
  if (!io) return 0;
  
  const room = io.sockets.adapter.rooms.get(`thread-${threadId}`);
  return room ? room.size : 0;
}

/**
 * Check if Socket.IO is enabled and running
 * @returns {boolean}
 */
function isSocketEnabled() {
  return !!io;
}

module.exports = {
  initializeSocketServer,
  emitToUser,
  emitToThread,
  getOnlineCount,
  isSocketEnabled
};