/**
 * Message Annotations Model
 * Lightweight collaboration layer for AI conversations
 * This is the MVP implementation - simple and effective
 */

const prisma = require("../utils/prisma");

const MessageAnnotations = {
  /**
   * Create a new annotation on an AI message
   * @param {number} chatId - The workspace_chats.id to annotate
   * @param {number} userId - The user making the annotation
   * @param {string} annotation - The annotation text
   * @param {string} type - Type: comment, correction, warning, decision
   * @returns {Promise<Object>} The created annotation
   */
  create: async function ({ chatId, userId, annotation, type = 'comment' }) {
    try {
      // First verify the user has access to this thread
      const message = await prisma.workspace_chats.findFirst({
        where: { id: chatId },
        include: {
          workspace_threads: true
        }
      });
      
      if (!message) {
        return { annotation: null, error: "Message not found" };
      }
      
      // Check if user is a participant (if thread is shared)
      if (message.workspace_threads?.is_shared) {
        const participant = await prisma.thread_participants.findFirst({
          where: {
            thread_id: message.thread_id,
            user_id: userId
          }
        });
        
        if (!participant) {
          return { annotation: null, error: "Not authorized to annotate" };
        }
      }
      
      // Create the annotation
      const result = await prisma.message_annotations.create({
        data: {
          chat_id: chatId,
          user_id: userId,
          annotation,
          type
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
      
      // Notify other participants (async, non-blocking)
      this.notifyParticipants(message.thread_id, userId, result).catch(console.error);
      
      return { annotation: result, error: null };
    } catch (error) {
      console.error("Failed to create annotation:", error);
      return { annotation: null, error: error.message };
    }
  },
  
  /**
   * Get all annotations for a message
   * @param {number} chatId - The message ID
   * @returns {Promise<Array>} List of annotations
   */
  forMessage: async function (chatId) {
    try {
      const annotations = await prisma.message_annotations.findMany({
        where: { chat_id: chatId },
        include: {
          user: {
            select: {
              id: true,
              username: true,
              pfpFilename: true
            }
          }
        },
        orderBy: { created_at: 'asc' }
      });
      
      return annotations;
    } catch (error) {
      console.error("Failed to fetch annotations:", error);
      return [];
    }
  },
  
  /**
   * Get all annotations for a thread
   * @param {number} threadId - The thread ID
   * @returns {Promise<Array>} List of annotations grouped by message
   */
  forThread: async function (threadId) {
    try {
      // Get all messages in thread
      const messages = await prisma.workspace_chats.findMany({
        where: { thread_id: threadId },
        select: { id: true }
      });
      
      const messageIds = messages.map(m => m.id);
      
      // Get all annotations for these messages
      const annotations = await prisma.message_annotations.findMany({
        where: { 
          chat_id: { in: messageIds }
        },
        include: {
          user: {
            select: {
              id: true,
              username: true,
              pfpFilename: true
            }
          }
        },
        orderBy: { created_at: 'asc' }
      });
      
      // Group by message
      const grouped = {};
      annotations.forEach(ann => {
        if (!grouped[ann.chat_id]) {
          grouped[ann.chat_id] = [];
        }
        grouped[ann.chat_id].push(ann);
      });
      
      return grouped;
    } catch (error) {
      console.error("Failed to fetch thread annotations:", error);
      return {};
    }
  },
  
  /**
   * Get recent annotations (for digest notifications)
   * @param {number} sinceMinutes - Get annotations from last N minutes
   * @returns {Promise<Array>} Recent annotations
   */
  recent: async function (sinceMinutes = 5) {
    const since = new Date(Date.now() - sinceMinutes * 60 * 1000);
    
    try {
      const annotations = await prisma.message_annotations.findMany({
        where: {
          created_at: { gte: since }
        },
        include: {
          user: {
            select: {
              id: true,
              username: true
            }
          },
          workspace_chats: {
            select: {
              thread_id: true,
              workspace_threads: {
                select: {
                  name: true,
                  slug: true
                }
              }
            }
          }
        }
      });
      
      return annotations;
    } catch (error) {
      console.error("Failed to fetch recent annotations:", error);
      return [];
    }
  },
  
  /**
   * Delete an annotation (only by author or admin)
   * @param {number} annotationId - The annotation ID
   * @param {number} userId - The user requesting deletion
   * @returns {Promise<Object>} Success or error
   */
  delete: async function (annotationId, userId) {
    try {
      const annotation = await prisma.message_annotations.findFirst({
        where: { id: annotationId }
      });
      
      if (!annotation) {
        return { success: false, error: "Annotation not found" };
      }
      
      // Check if user is author or admin
      const user = await prisma.users.findFirst({
        where: { id: userId }
      });
      
      if (annotation.user_id !== userId && user.role !== 'admin') {
        return { success: false, error: "Not authorized to delete" };
      }
      
      await prisma.message_annotations.delete({
        where: { id: annotationId }
      });
      
      return { success: true, error: null };
    } catch (error) {
      console.error("Failed to delete annotation:", error);
      return { success: false, error: error.message };
    }
  },
  
  /**
   * Count unread annotations for a user
   * @param {number} userId - The user ID
   * @returns {Promise<number>} Count of unread annotations
   */
  countUnread: async function (userId) {
    try {
      // Get threads where user is participant
      const participations = await prisma.thread_participants.findMany({
        where: { user_id: userId },
        select: { thread_id: true, last_seen_at: true }
      });
      
      let unreadCount = 0;
      
      for (const { thread_id, last_seen_at } of participations) {
        const count = await prisma.message_annotations.count({
          where: {
            workspace_chats: {
              thread_id: thread_id
            },
            created_at: { gt: last_seen_at || new Date(0) },
            user_id: { not: userId } // Don't count own annotations
          }
        });
        
        unreadCount += count;
      }
      
      return unreadCount;
    } catch (error) {
      console.error("Failed to count unread:", error);
      return 0;
    }
  },
  
  /**
   * Notify thread participants of new annotation (async)
   * @private
   */
  notifyParticipants: async function (threadId, authorId, annotation) {
    try {
      const participants = await prisma.thread_participants.findMany({
        where: {
          thread_id: threadId,
          user_id: { not: authorId } // Don't notify the author
        },
        include: {
          user: {
            select: {
              id: true,
              username: true,
              email: true
            }
          }
        }
      });
      
      // Queue notifications (implement based on your notification system)
      for (const participant of participants) {
        // This is where you'd integrate with your notification service
        // For now, just log it
        console.log(`Notification queued for ${participant.user.username}: New annotation in thread`);
        
        // If you have Socket.IO running, emit here
        if (global.io) {
          global.io.to(`user-${participant.user_id}`).emit('new-annotation', {
            threadId,
            annotation
          });
        }
      }
    } catch (error) {
      console.error("Failed to notify participants:", error);
    }
  }
};

module.exports = { MessageAnnotations };