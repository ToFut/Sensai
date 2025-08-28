/**
 * Thread Participants Model
 * Manages users who have access to shared threads
 */

const prisma = require("../utils/prisma");

const ThreadParticipants = {
  /**
   * Add a participant to a thread
   * @param {Object} data - Participant data
   * @returns {Promise<Object>} Created participant or error
   */
  add: async function ({ threadId, userId, role = 'viewer' }) {
    try {
      // Check if already a participant
      const existing = await prisma.thread_participants.findFirst({
        where: {
          thread_id: threadId,
          user_id: userId
        }
      });
      
      if (existing) {
        return { participant: existing, error: null };
      }
      
      // Add new participant
      const participant = await prisma.thread_participants.create({
        data: {
          thread_id: threadId,
          user_id: userId,
          role,
          joined_at: new Date()
        },
        include: {
          user: {
            select: {
              id: true,
              username: true,
              pfpFilename: true
            }
          }
        }
      });
      
      return { participant, error: null };
    } catch (error) {
      console.error("Failed to add participant:", error);
      return { participant: null, error: error.message };
    }
  },
  
  /**
   * Remove a participant from a thread
   * @param {number} threadId - Thread ID
   * @param {number} userId - User ID to remove
   * @returns {Promise<Object>} Success or error
   */
  remove: async function (threadId, userId) {
    try {
      await prisma.thread_participants.delete({
        where: {
          thread_id_user_id: {
            thread_id: threadId,
            user_id: userId
          }
        }
      });
      
      return { success: true, error: null };
    } catch (error) {
      console.error("Failed to remove participant:", error);
      return { success: false, error: error.message };
    }
  },
  
  /**
   * Get all participants for a thread
   * @param {number} threadId - Thread ID
   * @returns {Promise<Array>} List of participants
   */
  forThread: async function (threadId) {
    try {
      const participants = await prisma.thread_participants.findMany({
        where: { thread_id: threadId },
        include: {
          user: {
            select: {
              id: true,
              username: true,
              pfpFilename: true,
              role: true
            }
          }
        },
        orderBy: { joined_at: 'asc' }
      });
      
      return participants;
    } catch (error) {
      console.error("Failed to get participants:", error);
      return [];
    }
  },
  
  /**
   * Check if user has access to a thread
   * @param {number} userId - User ID
   * @param {number} threadId - Thread ID
   * @returns {Promise<boolean>} Has access
   */
  hasAccess: async function (userId, threadId) {
    try {
      // First check if thread is shared
      const thread = await prisma.workspace_threads.findFirst({
        where: { id: threadId }
      });
      
      if (!thread) return false;
      
      // If not shared, only owner has access
      if (!thread.is_shared) {
        return thread.user_id === userId;
      }
      
      // Check if user is a participant
      const participant = await prisma.thread_participants.findFirst({
        where: {
          thread_id: threadId,
          user_id: userId
        }
      });
      
      return !!participant;
    } catch (error) {
      console.error("Failed to check access:", error);
      return false;
    }
  },
  
  /**
   * Update participant role
   * @param {number} threadId - Thread ID
   * @param {number} userId - User ID
   * @param {string} role - New role
   * @returns {Promise<Object>} Success or error
   */
  updateRole: async function (threadId, userId, role) {
    try {
      await prisma.thread_participants.update({
        where: {
          thread_id_user_id: {
            thread_id: threadId,
            user_id: userId
          }
        },
        data: { role }
      });
      
      return { success: true, error: null };
    } catch (error) {
      console.error("Failed to update role:", error);
      return { success: false, error: error.message };
    }
  },
  
  /**
   * Update last seen timestamp
   * @param {number} threadId - Thread ID
   * @param {number} userId - User ID
   * @returns {Promise<void>}
   */
  updateLastSeen: async function (threadId, userId) {
    try {
      await prisma.thread_participants.update({
        where: {
          thread_id_user_id: {
            thread_id: threadId,
            user_id: userId
          }
        },
        data: {
          last_seen_at: new Date()
        }
      });
    } catch (error) {
      console.error("Failed to update last seen:", error);
    }
  },
  
  /**
   * Get threads where user is a participant
   * @param {number} userId - User ID
   * @returns {Promise<Array>} List of threads
   */
  threadsForUser: async function (userId) {
    try {
      const participations = await prisma.thread_participants.findMany({
        where: { user_id: userId },
        include: {
          workspace_threads: {
            include: {
              workspace: {
                select: {
                  id: true,
                  name: true,
                  slug: true
                }
              }
            }
          }
        },
        orderBy: { joined_at: 'desc' }
      });
      
      return participations.map(p => ({
        ...p.workspace_threads,
        role: p.role,
        joined_at: p.joined_at
      }));
    } catch (error) {
      console.error("Failed to get user threads:", error);
      return [];
    }
  },
  
  /**
   * Count participants in a thread
   * @param {number} threadId - Thread ID
   * @returns {Promise<number>} Participant count
   */
  countForThread: async function (threadId) {
    try {
      const count = await prisma.thread_participants.count({
        where: { thread_id: threadId }
      });
      
      return count;
    } catch (error) {
      console.error("Failed to count participants:", error);
      return 0;
    }
  }
};

module.exports = { ThreadParticipants };