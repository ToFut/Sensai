const prisma = require("../utils/prisma");
const slugifyModule = require("slugify");
const { v4: uuidv4 } = require("uuid");

const WorkspaceThread = {
  defaultName: "Thread",
  writable: ["name"],

  /**
   * The default Slugify module requires some additional mapping to prevent downstream issues
   * if the user is able to define a slug externally. We have to block non-escapable URL chars
   * so that is the slug is rendered it doesn't break the URL or UI when visited.
   * @param  {...any} args - slugify args for npm package.
   * @returns {string}
   */
  slugify: function (...args) {
    slugifyModule.extend({
      "+": " plus ",
      "!": " bang ",
      "@": " at ",
      "*": " splat ",
      ".": " dot ",
      ":": "",
      "~": "",
      "(": "",
      ")": "",
      "'": "",
      '"': "",
      "|": "",
    });
    return slugifyModule(...args);
  },

  new: async function (workspace, userId = null, data = {}) {
    try {
      const thread = await prisma.workspace_threads.create({
        data: {
          name: data.name ? String(data.name) : this.defaultName,
          slug: data.slug
            ? this.slugify(data.slug, { lowercase: true })
            : uuidv4(),
          user_id: userId ? Number(userId) : null,
          workspace_id: workspace.id,
        },
      });

      return { thread, message: null };
    } catch (error) {
      console.error(error.message);
      return { thread: null, message: error.message };
    }
  },

  update: async function (prevThread = null, data = {}) {
    if (!prevThread) throw new Error("No thread id provided for update");

    const validData = {};
    Object.entries(data).forEach(([key, value]) => {
      if (!this.writable.includes(key)) return;
      validData[key] = value;
    });

    if (Object.keys(validData).length === 0)
      return { thread: prevThread, message: "No valid fields to update!" };

    try {
      const thread = await prisma.workspace_threads.update({
        where: { id: prevThread.id },
        data: validData,
      });
      return { thread, message: null };
    } catch (error) {
      console.error(error.message);
      return { thread: null, message: error.message };
    }
  },

  get: async function (clause = {}) {
    try {
      const thread = await prisma.workspace_threads.findFirst({
        where: clause,
      });

      return thread || null;
    } catch (error) {
      console.error(error.message);
      return null;
    }
  },

  delete: async function (clause = {}) {
    try {
      await prisma.workspace_threads.deleteMany({
        where: clause,
      });
      return true;
    } catch (error) {
      console.error(error.message);
      return false;
    }
  },

  where: async function (
    clause = {},
    limit = null,
    orderBy = null,
    include = null
  ) {
    try {
      const results = await prisma.workspace_threads.findMany({
        where: clause,
        ...(limit !== null ? { take: limit } : {}),
        ...(orderBy !== null ? { orderBy } : {}),
        ...(include !== null ? { include } : {}),
      });
      return results;
    } catch (error) {
      console.error(error.message);
      return [];
    }
  },

  // Will fire on first message (included or not) for a thread and rename the thread with the newName prop.
  autoRenameThread: async function ({
    workspace = null,
    thread = null,
    user = null,
    newName = null,
    onRename = null,
  }) {
    if (!workspace || !thread || !newName) return false;
    if (thread.name !== this.defaultName) return false; // don't rename if already named.

    const { WorkspaceChats } = require("./workspaceChats");
    const chatCount = await WorkspaceChats.count({
      workspaceId: workspace.id,
      user_id: user?.id || null,
      thread_id: thread.id,
    });
    if (chatCount !== 1) return { renamed: false, thread };
    const { thread: updatedThread } = await this.update(thread, {
      name: newName,
    });

    onRename?.(updatedThread);
    return true;
  },
  
  /**
   * Make a thread shareable
   * @param {number} threadId - Thread ID
   * @param {number} userId - User ID (owner)
   * @returns {Promise<string>} Share token
   */
  makeShareable: async function (threadId, userId) {
    try {
      const { v4: uuidv4 } = require("uuid");
      const shareToken = uuidv4();
      
      // Update thread to be shareable
      await prisma.workspace_threads.update({
        where: { id: threadId },
        data: { 
          is_shared: true,
          share_token: shareToken 
        }
      });
      
      // Add owner as first participant
      const { ThreadParticipants } = require("./threadParticipants");
      await ThreadParticipants.add({
        threadId,
        userId,
        role: 'owner'
      });
      
      return shareToken;
    } catch (error) {
      console.error("Failed to make thread shareable:", error);
      throw error;
    }
  },
  
  /**
   * Get a shared thread by token
   * @param {string} token - Share token
   * @returns {Promise<Object>} Thread or null
   */
  getShared: async function (token) {
    try {
      const thread = await prisma.workspace_threads.findFirst({
        where: { 
          share_token: token,
          is_shared: true 
        },
        include: {
          workspace: {
            select: {
              id: true,
              name: true,
              slug: true
            }
          },
          user: {
            select: {
              id: true,
              username: true
            }
          }
        }
      });
      
      return thread;
    } catch (error) {
      console.error("Failed to get shared thread:", error);
      return null;
    }
  },
  
  /**
   * Get all shared threads for a user
   * @param {number} userId - User ID
   * @returns {Promise<Array>} List of shared threads
   */
  getSharedForUser: async function (userId) {
    try {
      const { ThreadParticipants } = require("./threadParticipants");
      const threads = await ThreadParticipants.threadsForUser(userId);
      
      return threads.filter(t => t.is_shared);
    } catch (error) {
      console.error("Failed to get shared threads:", error);
      return [];
    }
  },

  /**
   * Get shared threads for a user in a specific workspace
   * @param {number} workspaceId - Workspace ID
   * @param {number} userId - User ID
   * @returns {Promise<Array>} List of shared threads
   */
  getSharedThreadsForUser: async function (workspaceId, userId) {
    if (!userId) return [];
    try {
      // Get threads where user is a participant
      const threads = await prisma.workspace_threads.findMany({
        where: {
          workspace_id: workspaceId,
          OR: [
            { user_id: userId }, // Threads user owns
            {
              thread_participants: {
                some: {
                  user_id: userId
                }
              }
            }
          ]
        },
        include: {
          user: {
            select: {
              id: true,
              username: true
            }
          }
        }
      });
      
      return threads;
    } catch (error) {
      console.error("Failed to get shared threads for user:", error);
      return [];
    }
  },

  /**
   * Check if a user is a participant in a thread
   * @param {number} threadId - Thread ID
   * @param {number} userId - User ID
   * @returns {Promise<boolean>} True if user is a participant
   */
  isUserParticipant: async function (threadId, userId) {
    if (!userId || !threadId) return false;
    try {
      const thread = await prisma.workspace_threads.findFirst({
        where: {
          id: threadId,
          OR: [
            { user_id: userId }, // User owns the thread
            { is_shared: true }, // Thread is publicly shared
            {
              thread_participants: {
                some: {
                  user_id: userId // User is a participant
                }
              }
            }
          ]
        }
      });
      
      return !!thread;
    } catch (error) {
      console.error("Failed to check participant status:", error);
      return false;
    }
  }
};

module.exports = { WorkspaceThread };
