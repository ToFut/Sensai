const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const Redis = require("ioredis");
const { createAdapter } = require("@socket.io/redis-adapter");
const { User } = require("../../models/user");
const { WorkspaceThread } = require("../../models/workspaceThread");

/**
 * Socket.IO Manager for Real-time Collaborative Chat
 * Handles Socket.IO server setup, authentication, and room management
 */
class SocketManager {
  constructor() {
    this.io = null;
    this.redis = null;
    this.connectedUsers = new Map(); // socket.id -> user data
    this.userSockets = new Map(); // user.id -> Set of socket.id
  }

  /**
   * Initialize Socket.IO server with authentication and Redis adapter
   * @param {object} httpServer - HTTP server instance
   */
  async initialize(httpServer) {
    // Initialize Redis connection for scaling
    if (process.env.REDIS_URL) {
      this.redis = new Redis(process.env.REDIS_URL, {
        retryDelayOnFailover: 100,
        lazyConnect: true,
      });
      
      await this.redis.connect();
      console.log("✅ Connected to Redis for Socket.IO scaling");
    }

    // Create Socket.IO server
    this.io = new Server(httpServer, {
      cors: {
        origin: process.env.FRONTEND_URL || "http://localhost:3000",
        methods: ["GET", "POST"],
        credentials: true,
      },
      pingTimeout: 60000,
      pingInterval: 25000,
    });

    // Set up Redis adapter for horizontal scaling
    if (this.redis) {
      const pubClient = this.redis.duplicate();
      const subClient = this.redis.duplicate();
      this.io.adapter(createAdapter(pubClient, subClient));
    }

    // Authentication middleware
    this.io.use(this.authenticationMiddleware.bind(this));

    // Connection handling
    this.io.on("connection", this.handleConnection.bind(this));

    console.log("🚀 Socket.IO server initialized for collaborative chat");
    return this.io;
  }

  /**
   * Authentication middleware for Socket.IO connections
   * Validates JWT tokens and attaches user data to socket
   * @param {object} socket - Socket.IO socket instance
   * @param {function} next - Next middleware function
   */
  async authenticationMiddleware(socket, next) {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.replace("Bearer ", "");
      
      if (!token) {
        return next(new Error("Authentication required"));
      }

      // Verify JWT token
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      if (!decoded.id) {
        return next(new Error("Invalid token"));
      }

      // Get user from database
      const user = await User.get({ id: decoded.id });
      if (!user) {
        return next(new Error("User not found"));
      }

      // Attach user data to socket
      socket.userId = user.id;
      socket.username = user.username;
      socket.userRole = user.role;
      
      next();
    } catch (error) {
      console.error("Socket authentication error:", error);
      next(new Error("Authentication failed"));
    }
  }

  /**
   * Handle new socket connection
   * @param {object} socket - Socket.IO socket instance
   */
  handleConnection(socket) {
    console.log(`👤 User ${socket.username} (${socket.userId}) connected: ${socket.id}`);

    // Track connected user
    this.connectedUsers.set(socket.id, {
      userId: socket.userId,
      username: socket.username,
      role: socket.userRole,
      connectedAt: new Date(),
    });

    // Track user sockets for multi-device support
    if (!this.userSockets.has(socket.userId)) {
      this.userSockets.set(socket.userId, new Set());
    }
    this.userSockets.get(socket.userId).add(socket.id);

    // Set up event handlers
    this.setupEventHandlers(socket);

    // Handle disconnection
    socket.on("disconnect", () => this.handleDisconnection(socket));
  }

  /**
   * Set up event handlers for socket
   * @param {object} socket - Socket.IO socket instance
   */
  setupEventHandlers(socket) {
    const collaborationHandlers = require("./collaborationHandlers");
    
    // Join thread room
    socket.on("join_thread", (data) => 
      collaborationHandlers.handleJoinThread(socket, data, this.io)
    );

    // Leave thread room
    socket.on("leave_thread", (data) => 
      collaborationHandlers.handleLeaveThread(socket, data, this.io)
    );

    // Typing indicators
    socket.on("typing_start", (data) => 
      collaborationHandlers.handleTypingStart(socket, data, this.io)
    );

    socket.on("typing_stop", (data) => 
      collaborationHandlers.handleTypingStop(socket, data, this.io)
    );

    // Message broadcasting
    socket.on("send_message", (data) => 
      collaborationHandlers.handleSendMessage(socket, data, this.io)
    );

    // Message read receipts
    socket.on("mark_message_read", (data) => 
      collaborationHandlers.handleMarkMessageRead(socket, data, this.io)
    );

    // Presence updates
    socket.on("update_presence", (data) => 
      collaborationHandlers.handlePresenceUpdate(socket, data, this.io)
    );

    // Thread invitations
    socket.on("invite_to_thread", (data) => 
      collaborationHandlers.handleInviteToThread(socket, data, this.io)
    );

    socket.on("accept_thread_invitation", (data) => 
      collaborationHandlers.handleAcceptInvitation(socket, data, this.io)
    );

    socket.on("decline_thread_invitation", (data) => 
      collaborationHandlers.handleDeclineInvitation(socket, data, this.io)
    );

    // Error handling
    socket.on("error", (error) => {
      console.error(`Socket error for user ${socket.username}:`, error);
    });
  }

  /**
   * Handle socket disconnection
   * @param {object} socket - Socket.IO socket instance
   */
  async handleDisconnection(socket) {
    console.log(`👋 User ${socket.username} (${socket.userId}) disconnected: ${socket.id}`);

    // Remove from connected users
    this.connectedUsers.delete(socket.id);

    // Update user sockets tracking
    if (this.userSockets.has(socket.userId)) {
      this.userSockets.get(socket.userId).delete(socket.id);
      if (this.userSockets.get(socket.userId).size === 0) {
        this.userSockets.delete(socket.userId);
      }
    }

    // Update presence status
    const collaborationHandlers = require("./collaborationHandlers");
    await collaborationHandlers.updateUserPresence(socket.userId, "offline");

    // Notify threads about user going offline
    this.notifyThreadsUserOffline(socket.userId);
  }

  /**
   * Get Socket.IO server instance
   * @returns {object} Socket.IO server
   */
  getIO() {
    return this.io;
  }

  /**
   * Join socket to a thread room
   * @param {object} socket - Socket.IO socket instance
   * @param {number} threadId - Thread ID to join
   */
  async joinThreadRoom(socket, threadId) {
    const roomName = `thread_${threadId}`;
    
    // Verify user has permission to access thread
    const hasAccess = await this.verifyThreadAccess(socket.userId, threadId);
    if (!hasAccess) {
      socket.emit("error", { message: "Access denied to thread" });
      return false;
    }

    await socket.join(roomName);
    console.log(`👤 User ${socket.username} joined thread room: ${roomName}`);
    
    // Update presence
    const collaborationHandlers = require("./collaborationHandlers");
    await collaborationHandlers.updateUserPresence(socket.userId, "online", threadId);
    
    // Notify others in the room
    socket.to(roomName).emit("user_joined_thread", {
      userId: socket.userId,
      username: socket.username,
      threadId,
      timestamp: new Date().toISOString(),
    });

    return true;
  }

  /**
   * Remove socket from thread room
   * @param {object} socket - Socket.IO socket instance
   * @param {number} threadId - Thread ID to leave
   */
  async leaveThreadRoom(socket, threadId) {
    const roomName = `thread_${threadId}`;
    
    await socket.leave(roomName);
    console.log(`👤 User ${socket.username} left thread room: ${roomName}`);
    
    // Update presence
    const collaborationHandlers = require("./collaborationHandlers");
    await collaborationHandlers.updateUserPresence(socket.userId, "offline", threadId);
    
    // Notify others in the room
    socket.to(roomName).emit("user_left_thread", {
      userId: socket.userId,
      username: socket.username,
      threadId,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Verify user has access to a thread
   * @param {number} userId - User ID
   * @param {number} threadId - Thread ID
   * @returns {boolean} Access permission
   */
  async verifyThreadAccess(userId, threadId) {
    try {
      const thread = await WorkspaceThread.get({ id: threadId });
      if (!thread) return false;

      // If it's a private thread, check ownership
      if (thread.thread_type === "private" && thread.created_by !== userId) {
        return false;
      }

      // For shared threads, check participant list
      if (thread.thread_type === "shared") {
        const ThreadParticipants = require("../../models/threadParticipants");
        const participant = await ThreadParticipants.get({ 
          thread_id: threadId, 
          user_id: userId 
        });
        return !!participant;
      }

      // Public threads are accessible to all
      return true;
    } catch (error) {
      console.error("Error verifying thread access:", error);
      return false;
    }
  }

  /**
   * Get all connected users for a thread
   * @param {number} threadId - Thread ID
   * @returns {Array} List of connected users
   */
  getConnectedUsersInThread(threadId) {
    const roomName = `thread_${threadId}`;
    const room = this.io.sockets.adapter.rooms.get(roomName);
    
    if (!room) return [];

    const connectedUsers = [];
    for (const socketId of room) {
      const userData = this.connectedUsers.get(socketId);
      if (userData) {
        connectedUsers.push(userData);
      }
    }

    return connectedUsers;
  }

  /**
   * Notify threads when a user goes offline
   * @param {number} userId - User ID
   */
  notifyThreadsUserOffline(userId) {
    // Broadcast to all rooms that this user is now offline
    this.io.emit("user_presence_update", {
      userId,
      status: "offline",
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Broadcast message to thread
   * @param {number} threadId - Thread ID
   * @param {string} event - Event name
   * @param {object} data - Data to broadcast
   */
  broadcastToThread(threadId, event, data) {
    const roomName = `thread_${threadId}`;
    this.io.to(roomName).emit(event, data);
  }

  /**
   * Send message to specific user
   * @param {number} userId - User ID
   * @param {string} event - Event name
   * @param {object} data - Data to send
   */
  sendToUser(userId, event, data) {
    const userSocketIds = this.userSockets.get(userId);
    if (userSocketIds) {
      userSocketIds.forEach(socketId => {
        const socket = this.io.sockets.sockets.get(socketId);
        if (socket) {
          socket.emit(event, data);
        }
      });
    }
  }
}

// Singleton instance
const socketManager = new SocketManager();

module.exports = socketManager;