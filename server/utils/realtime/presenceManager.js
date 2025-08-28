const { prisma } = require("../prisma");

/**
 * Presence Manager for Real-time User Status Tracking
 * Handles online/offline status, typing indicators, and activity timestamps
 */
class PresenceManager {
  constructor() {
    this.presenceCache = new Map(); // In-memory cache for quick access
    this.typingTimeouts = new Map(); // Manage typing indicator timeouts
  }

  /**
   * Set user presence status
   * @param {number} userId - User ID
   * @param {number} threadId - Thread ID (optional, for thread-specific presence)
   * @param {string} status - Presence status (online, away, typing, offline)
   * @param {string} socketId - Socket ID (optional)
   */
  async setUserPresence(userId, threadId = null, status = "online", socketId = null) {
    try {
      const presenceData = {
        user_id: parseInt(userId),
        status,
        last_activity: new Date(),
        socket_id: socketId,
      };

      if (threadId) {
        presenceData.thread_id = parseInt(threadId);
      }

      // Update database
      await prisma.user_presence.upsert({
        where: {
          user_id_thread_id: {
            user_id: parseInt(userId),
            thread_id: threadId ? parseInt(threadId) : null,
          },
        },
        update: presenceData,
        create: presenceData,
      });

      // Update cache
      const cacheKey = `${userId}_${threadId || "global"}`;
      this.presenceCache.set(cacheKey, {
        userId: parseInt(userId),
        threadId: threadId ? parseInt(threadId) : null,
        status,
        lastActivity: new Date(),
        socketId,
      });

      // Handle typing status timeout
      if (status === "typing" && threadId) {
        this.setTypingTimeout(userId, threadId);
      } else if (status !== "typing") {
        this.clearTypingTimeout(userId, threadId);
      }

      return true;
    } catch (error) {
      console.error("Error setting user presence:", error);
      return false;
    }
  }

  /**
   * Get user presence status
   * @param {number} userId - User ID
   * @param {number} threadId - Thread ID (optional)
   * @returns {Object|null} Presence data
   */
  async getUserPresence(userId, threadId = null) {
    try {
      const cacheKey = `${userId}_${threadId || "global"}`;
      
      // Check cache first
      if (this.presenceCache.has(cacheKey)) {
        const cached = this.presenceCache.get(cacheKey);
        
        // Check if cache is still valid (within 5 minutes)
        const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
        if (cached.lastActivity > fiveMinutesAgo) {
          return cached;
        }
      }

      // Fetch from database
      const presence = await prisma.user_presence.findFirst({
        where: {
          user_id: parseInt(userId),
          thread_id: threadId ? parseInt(threadId) : null,
        },
        include: {
          users: {
            select: {
              id: true,
              username: true,
              profile_image_path: true,
            },
          },
        },
      });

      if (!presence) return null;

      const presenceData = {
        userId: presence.user_id,
        threadId: presence.thread_id,
        status: presence.status,
        lastActivity: presence.last_activity,
        socketId: presence.socket_id,
        user: presence.users,
      };

      // Update cache
      this.presenceCache.set(cacheKey, presenceData);

      return presenceData;
    } catch (error) {
      console.error("Error getting user presence:", error);
      return null;
    }
  }

  /**
   * Get presence for all users in a thread
   * @param {number} threadId - Thread ID
   * @returns {Array} List of user presence data
   */
  async getThreadPresence(threadId) {
    try {
      const presenceList = await prisma.user_presence.findMany({
        where: {
          thread_id: parseInt(threadId),
        },
        include: {
          users: {
            select: {
              id: true,
              username: true,
              profile_image_path: true,
            },
          },
        },
        orderBy: {
          last_activity: "desc",
        },
      });

      return presenceList.map(presence => ({
        userId: presence.user_id,
        threadId: presence.thread_id,
        status: presence.status,
        lastActivity: presence.last_activity,
        socketId: presence.socket_id,
        user: presence.users,
      }));
    } catch (error) {
      console.error("Error getting thread presence:", error);
      return [];
    }
  }

  /**
   * Get online users for a thread
   * @param {number} threadId - Thread ID
   * @returns {Array} List of online users
   */
  async getOnlineUsers(threadId) {
    try {
      const onlineUsers = await prisma.user_presence.findMany({
        where: {
          thread_id: parseInt(threadId),
          status: {
            in: ["online", "typing"],
          },
          last_activity: {
            gte: new Date(Date.now() - 5 * 60 * 1000), // Active within last 5 minutes
          },
        },
        include: {
          users: {
            select: {
              id: true,
              username: true,
              profile_image_path: true,
            },
          },
        },
      });

      return onlineUsers.map(presence => ({
        userId: presence.user_id,
        username: presence.users.username,
        profileImage: presence.users.profile_image_path,
        status: presence.status,
        lastActivity: presence.last_activity,
      }));
    } catch (error) {
      console.error("Error getting online users:", error);
      return [];
    }
  }

  /**
   * Get users currently typing in a thread
   * @param {number} threadId - Thread ID
   * @returns {Array} List of typing users
   */
  async getTypingUsers(threadId) {
    try {
      const typingUsers = await prisma.user_presence.findMany({
        where: {
          thread_id: parseInt(threadId),
          status: "typing",
          last_activity: {
            gte: new Date(Date.now() - 30 * 1000), // Typing within last 30 seconds
          },
        },
        include: {
          users: {
            select: {
              id: true,
              username: true,
              profile_image_path: true,
            },
          },
        },
      });

      return typingUsers.map(presence => ({
        userId: presence.user_id,
        username: presence.users.username,
        profileImage: presence.users.profile_image_path,
        lastActivity: presence.last_activity,
      }));
    } catch (error) {
      console.error("Error getting typing users:", error);
      return [];
    }
  }

  /**
   * Remove user presence (when user disconnects)
   * @param {number} userId - User ID
   * @param {number} threadId - Thread ID (optional)
   * @returns {boolean} Success status
   */
  async removeUserPresence(userId, threadId = null) {
    try {
      await prisma.user_presence.deleteMany({
        where: {
          user_id: parseInt(userId),
          thread_id: threadId ? parseInt(threadId) : null,
        },
      });

      // Remove from cache
      const cacheKey = `${userId}_${threadId || "global"}`;
      this.presenceCache.delete(cacheKey);

      // Clear typing timeout
      this.clearTypingTimeout(userId, threadId);

      return true;
    } catch (error) {
      console.error("Error removing user presence:", error);
      return false;
    }
  }

  /**
   * Clean up stale presence records
   * @param {number} maxAgeMinutes - Maximum age in minutes for presence records
   */
  async cleanupStalePresence(maxAgeMinutes = 10) {
    try {
      const cutoffTime = new Date(Date.now() - maxAgeMinutes * 60 * 1000);

      const result = await prisma.user_presence.deleteMany({
        where: {
          last_activity: {
            lt: cutoffTime,
          },
        },
      });

      // Clear cache entries for deleted records
      for (const [key, value] of this.presenceCache.entries()) {
        if (value.lastActivity < cutoffTime) {
          this.presenceCache.delete(key);
        }
      }

      console.log(`Cleaned up ${result.count} stale presence records`);
      return result.count;
    } catch (error) {
      console.error("Error cleaning up stale presence:", error);
      return 0;
    }
  }

  /**
   * Update user's last activity timestamp
   * @param {number} userId - User ID
   * @param {number} threadId - Thread ID (optional)
   */
  async updateActivity(userId, threadId = null) {
    try {
      await prisma.user_presence.updateMany({
        where: {
          user_id: parseInt(userId),
          thread_id: threadId ? parseInt(threadId) : null,
        },
        data: {
          last_activity: new Date(),
        },
      });

      // Update cache
      const cacheKey = `${userId}_${threadId || "global"}`;
      if (this.presenceCache.has(cacheKey)) {
        const cached = this.presenceCache.get(cacheKey);
        cached.lastActivity = new Date();
        this.presenceCache.set(cacheKey, cached);
      }
    } catch (error) {
      console.error("Error updating user activity:", error);
    }
  }

  /**
   * Set typing timeout to automatically clear typing status
   * @param {number} userId - User ID
   * @param {number} threadId - Thread ID
   */
  setTypingTimeout(userId, threadId) {
    const timeoutKey = `${userId}_${threadId}`;
    
    // Clear existing timeout
    if (this.typingTimeouts.has(timeoutKey)) {
      clearTimeout(this.typingTimeouts.get(timeoutKey));
    }

    // Set new timeout (5 seconds)
    const timeout = setTimeout(async () => {
      await this.setUserPresence(userId, threadId, "online");
      this.typingTimeouts.delete(timeoutKey);
    }, 5000);

    this.typingTimeouts.set(timeoutKey, timeout);
  }

  /**
   * Clear typing timeout
   * @param {number} userId - User ID
   * @param {number} threadId - Thread ID
   */
  clearTypingTimeout(userId, threadId) {
    const timeoutKey = `${userId}_${threadId}`;
    
    if (this.typingTimeouts.has(timeoutKey)) {
      clearTimeout(this.typingTimeouts.get(timeoutKey));
      this.typingTimeouts.delete(timeoutKey);
    }
  }

  /**
   * Get presence statistics for a thread
   * @param {number} threadId - Thread ID
   * @returns {Object} Presence statistics
   */
  async getPresenceStats(threadId) {
    try {
      const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);

      const stats = await prisma.user_presence.groupBy({
        by: ["status"],
        where: {
          thread_id: parseInt(threadId),
          last_activity: {
            gte: fiveMinutesAgo,
          },
        },
        _count: {
          status: true,
        },
      });

      const result = {
        online: 0,
        away: 0,
        typing: 0,
        offline: 0,
        total: 0,
      };

      stats.forEach(stat => {
        result[stat.status] = stat._count.status;
        result.total += stat._count.status;
      });

      return result;
    } catch (error) {
      console.error("Error getting presence stats:", error);
      return { online: 0, away: 0, typing: 0, offline: 0, total: 0 };
    }
  }

  /**
   * Start presence cleanup interval
   * @param {number} intervalMinutes - Cleanup interval in minutes
   */
  startCleanupInterval(intervalMinutes = 5) {
    setInterval(() => {
      this.cleanupStalePresence();
    }, intervalMinutes * 60 * 1000);

    console.log(`✅ Presence cleanup interval started (every ${intervalMinutes} minutes)`);
  }

  /**
   * Get all user presence data (global)
   * @param {number} userId - User ID
   * @returns {Array} All presence records for the user
   */
  async getAllUserPresence(userId) {
    try {
      const presenceList = await prisma.user_presence.findMany({
        where: {
          user_id: parseInt(userId),
        },
        include: {
          workspace_threads: {
            select: {
              id: true,
              name: true,
              workspace_id: true,
            },
          },
        },
        orderBy: {
          last_activity: "desc",
        },
      });

      return presenceList.map(presence => ({
        userId: presence.user_id,
        threadId: presence.thread_id,
        status: presence.status,
        lastActivity: presence.last_activity,
        socketId: presence.socket_id,
        thread: presence.workspace_threads,
      }));
    } catch (error) {
      console.error("Error getting all user presence:", error);
      return [];
    }
  }

  /**
   * Bulk update presence for multiple users (useful for disconnect handling)
   * @param {Array} userIds - Array of user IDs
   * @param {string} status - New status
   */
  async bulkUpdatePresence(userIds, status = "offline") {
    try {
      await prisma.user_presence.updateMany({
        where: {
          user_id: {
            in: userIds.map(id => parseInt(id)),
          },
        },
        data: {
          status,
          last_activity: new Date(),
        },
      });

      // Update cache
      userIds.forEach(userId => {
        for (const [key, value] of this.presenceCache.entries()) {
          if (value.userId === parseInt(userId)) {
            value.status = status;
            value.lastActivity = new Date();
            this.presenceCache.set(key, value);
          }
        }
      });

      return true;
    } catch (error) {
      console.error("Error bulk updating presence:", error);
      return false;
    }
  }
}

// Singleton instance
const presenceManager = new PresenceManager();

module.exports = presenceManager;