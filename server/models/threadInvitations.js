const { prisma } = require("../utils/prisma");
const { v4: uuidv4 } = require("uuid");
const crypto = require("crypto");

/**
 * Thread Invitations Model
 * Manages invitations to collaborative threads
 */
const ThreadInvitations = {

  /**
   * Create a new thread invitation
   * @param {Object} invitationData - Invitation data
   * @param {number} invitationData.thread_id - Thread ID
   * @param {number} invitationData.invited_by - User ID who sent the invitation
   * @param {string} invitationData.invited_user_email - Email of invited user (optional)
   * @param {number} invitationData.invited_user_id - User ID of invited user (optional)
   * @param {string} invitationData.message - Optional invitation message
   * @param {number} expiresInHours - Hours until invitation expires (default 168 = 7 days)
   * @returns {Object} Created invitation record
   */
  async create({ 
    thread_id, 
    invited_by, 
    invited_user_email = null, 
    invited_user_id = null, 
    message = null 
  }, expiresInHours = 168) {
    try {
      // Generate secure invitation token
      const invitationToken = crypto.randomBytes(32).toString("hex");
      
      // Set expiration date
      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + expiresInHours);

      const invitation = await prisma.thread_invitations.create({
        data: {
          thread_id: parseInt(thread_id),
          invited_by: parseInt(invited_by),
          invited_user_email,
          invited_user_id: invited_user_id ? parseInt(invited_user_id) : null,
          status: "pending",
          invitation_token: invitationToken,
          expires_at: expiresAt,
          created_at: new Date(),
          message,
        },
        include: {
          workspace_threads: {
            select: {
              id: true,
              name: true,
              workspace_id: true,
              thread_type: true,
            },
          },
          users_thread_invitations_invited_byTousers: {
            select: {
              id: true,
              username: true,
              profile_image_path: true,
            },
          },
          users_thread_invitations_invited_user_idTousers: {
            select: {
              id: true,
              username: true,
              profile_image_path: true,
            },
          },
        },
      });

      return {
        id: invitation.id,
        threadId: invitation.thread_id,
        invitedBy: invitation.users_thread_invitations_invited_byTousers,
        invitedUser: invitation.users_thread_invitations_invited_user_idTousers,
        invitedUserEmail: invitation.invited_user_email,
        status: invitation.status,
        invitationToken: invitation.invitation_token,
        expiresAt: invitation.expires_at,
        createdAt: invitation.created_at,
        message: invitation.message,
        thread: invitation.workspace_threads,
      };
    } catch (error) {
      console.error("Error creating thread invitation:", error);
      throw error;
    }
  },

  /**
   * Get a specific invitation
   * @param {Object} where - Query conditions
   * @returns {Object|null} Invitation record
   */
  async get(where = {}) {
    try {
      const invitation = await prisma.thread_invitations.findFirst({
        where,
        include: {
          workspace_threads: {
            select: {
              id: true,
              name: true,
              workspace_id: true,
              thread_type: true,
            },
          },
          users_thread_invitations_invited_byTousers: {
            select: {
              id: true,
              username: true,
              profile_image_path: true,
            },
          },
          users_thread_invitations_invited_user_idTousers: {
            select: {
              id: true,
              username: true,
              profile_image_path: true,
            },
          },
        },
      });

      if (!invitation) return null;

      return {
        id: invitation.id,
        threadId: invitation.thread_id,
        invitedBy: invitation.users_thread_invitations_invited_byTousers,
        invitedUser: invitation.users_thread_invitations_invited_user_idTousers,
        invitedUserEmail: invitation.invited_user_email,
        status: invitation.status,
        invitationToken: invitation.invitation_token,
        expiresAt: invitation.expires_at,
        createdAt: invitation.created_at,
        acceptedAt: invitation.accepted_at,
        message: invitation.message,
        thread: invitation.workspace_threads,
      };
    } catch (error) {
      console.error("Error getting thread invitation:", error);
      return null;
    }
  },

  /**
   * Get invitation by token
   * @param {string} token - Invitation token
   * @returns {Object|null} Invitation record
   */
  async getByToken(token) {
    return await this.get({ invitation_token: token });
  },

  /**
   * Get all invitations for a thread
   * @param {number} threadId - Thread ID
   * @param {string} status - Filter by status (optional)
   * @returns {Array} List of invitations
   */
  async getInvitationsByThread(threadId, status = null) {
    try {
      const where = { thread_id: parseInt(threadId) };
      if (status) {
        where.status = status;
      }

      const invitations = await prisma.thread_invitations.findMany({
        where,
        include: {
          users_thread_invitations_invited_byTousers: {
            select: {
              id: true,
              username: true,
              profile_image_path: true,
            },
          },
          users_thread_invitations_invited_user_idTousers: {
            select: {
              id: true,
              username: true,
              profile_image_path: true,
            },
          },
        },
        orderBy: {
          created_at: "desc",
        },
      });

      return invitations.map(invitation => ({
        id: invitation.id,
        threadId: invitation.thread_id,
        invitedBy: invitation.users_thread_invitations_invited_byTousers,
        invitedUser: invitation.users_thread_invitations_invited_user_idTousers,
        invitedUserEmail: invitation.invited_user_email,
        status: invitation.status,
        expiresAt: invitation.expires_at,
        createdAt: invitation.created_at,
        acceptedAt: invitation.accepted_at,
        message: invitation.message,
      }));
    } catch (error) {
      console.error("Error getting thread invitations:", error);
      return [];
    }
  },

  /**
   * Get all invitations for a user
   * @param {number} userId - User ID
   * @param {string} status - Filter by status (optional)
   * @returns {Array} List of invitations
   */
  async getInvitationsByUser(userId, status = null) {
    try {
      const where = { invited_user_id: parseInt(userId) };
      if (status) {
        where.status = status;
      }

      const invitations = await prisma.thread_invitations.findMany({
        where,
        include: {
          workspace_threads: {
            select: {
              id: true,
              name: true,
              workspace_id: true,
              thread_type: true,
            },
          },
          users_thread_invitations_invited_byTousers: {
            select: {
              id: true,
              username: true,
              profile_image_path: true,
            },
          },
        },
        orderBy: {
          created_at: "desc",
        },
      });

      return invitations.map(invitation => ({
        id: invitation.id,
        threadId: invitation.thread_id,
        invitedBy: invitation.users_thread_invitations_invited_byTousers,
        status: invitation.status,
        expiresAt: invitation.expires_at,
        createdAt: invitation.created_at,
        acceptedAt: invitation.accepted_at,
        message: invitation.message,
        thread: invitation.workspace_threads,
      }));
    } catch (error) {
      console.error("Error getting user invitations:", error);
      return [];
    }
  },

  /**
   * Accept an invitation
   * @param {number} invitationId - Invitation ID
   * @param {number} userId - User ID accepting the invitation (for verification)
   * @returns {Object} Updated invitation record
   */
  async accept(invitationId, userId = null) {
    try {
      const invitation = await this.get({ id: parseInt(invitationId) });
      
      if (!invitation) {
        throw new Error("Invitation not found");
      }

      if (invitation.status !== "pending") {
        throw new Error("Invitation is not pending");
      }

      if (new Date() > new Date(invitation.expiresAt)) {
        await this.expire(invitationId);
        throw new Error("Invitation has expired");
      }

      if (userId && invitation.invitedUser?.id !== userId) {
        throw new Error("User not authorized to accept this invitation");
      }

      const updatedInvitation = await prisma.thread_invitations.update({
        where: {
          id: parseInt(invitationId),
        },
        data: {
          status: "accepted",
          accepted_at: new Date(),
        },
      });

      // Add user to thread participants if they accepted
      if (invitation.invitedUser?.id) {
        const { ThreadParticipants } = require("./threadParticipants");
        await ThreadParticipants.addParticipant({
          thread_id: invitation.threadId,
          user_id: invitation.invitedUser.id,
          role: "member",
        });
      }

      return updatedInvitation;
    } catch (error) {
      console.error("Error accepting invitation:", error);
      throw error;
    }
  },

  /**
   * Decline an invitation
   * @param {number} invitationId - Invitation ID
   * @param {number} userId - User ID declining the invitation (for verification)
   * @returns {Object} Updated invitation record
   */
  async decline(invitationId, userId = null) {
    try {
      const invitation = await this.get({ id: parseInt(invitationId) });
      
      if (!invitation) {
        throw new Error("Invitation not found");
      }

      if (invitation.status !== "pending") {
        throw new Error("Invitation is not pending");
      }

      if (userId && invitation.invitedUser?.id !== userId) {
        throw new Error("User not authorized to decline this invitation");
      }

      const updatedInvitation = await prisma.thread_invitations.update({
        where: {
          id: parseInt(invitationId),
        },
        data: {
          status: "declined",
        },
      });

      return updatedInvitation;
    } catch (error) {
      console.error("Error declining invitation:", error);
      throw error;
    }
  },

  /**
   * Cancel/revoke an invitation (by sender)
   * @param {number} invitationId - Invitation ID
   * @param {number} userId - User ID cancelling the invitation (must be sender)
   * @returns {boolean} Success status
   */
  async cancel(invitationId, userId) {
    try {
      const invitation = await this.get({ id: parseInt(invitationId) });
      
      if (!invitation) {
        throw new Error("Invitation not found");
      }

      if (invitation.invitedBy.id !== userId) {
        throw new Error("User not authorized to cancel this invitation");
      }

      if (invitation.status !== "pending") {
        throw new Error("Only pending invitations can be cancelled");
      }

      await prisma.thread_invitations.delete({
        where: {
          id: parseInt(invitationId),
        },
      });

      return true;
    } catch (error) {
      console.error("Error cancelling invitation:", error);
      throw error;
    }
  },

  /**
   * Expire an invitation
   * @param {number} invitationId - Invitation ID
   * @returns {Object} Updated invitation record
   */
  async expire(invitationId) {
    try {
      const updatedInvitation = await prisma.thread_invitations.update({
        where: {
          id: parseInt(invitationId),
        },
        data: {
          status: "expired",
        },
      });

      return updatedInvitation;
    } catch (error) {
      console.error("Error expiring invitation:", error);
      throw error;
    }
  },

  /**
   * Expire all pending invitations that are past their expiry date
   * @returns {number} Number of invitations expired
   */
  async expireOldInvitations() {
    try {
      const result = await prisma.thread_invitations.updateMany({
        where: {
          status: "pending",
          expires_at: {
            lt: new Date(),
          },
        },
        data: {
          status: "expired",
        },
      });

      return result.count;
    } catch (error) {
      console.error("Error expiring old invitations:", error);
      return 0;
    }
  },

  /**
   * Check if a user already has a pending invitation to a thread
   * @param {number} threadId - Thread ID
   * @param {number|string} userIdOrEmail - User ID or email
   * @returns {boolean} Has pending invitation
   */
  async hasPendingInvitation(threadId, userIdOrEmail) {
    try {
      const where = {
        thread_id: parseInt(threadId),
        status: "pending",
      };

      // Check if it's an email or user ID
      if (typeof userIdOrEmail === "string" && userIdOrEmail.includes("@")) {
        where.invited_user_email = userIdOrEmail;
      } else {
        where.invited_user_id = parseInt(userIdOrEmail);
      }

      const invitation = await prisma.thread_invitations.findFirst({ where });
      return !!invitation;
    } catch (error) {
      console.error("Error checking pending invitation:", error);
      return false;
    }
  },

  /**
   * Get invitation statistics for a thread
   * @param {number} threadId - Thread ID
   * @returns {Object} Invitation statistics
   */
  async getInvitationStats(threadId) {
    try {
      const stats = await prisma.thread_invitations.groupBy({
        by: ["status"],
        where: {
          thread_id: parseInt(threadId),
        },
        _count: {
          status: true,
        },
      });

      const result = {
        pending: 0,
        accepted: 0,
        declined: 0,
        expired: 0,
        total: 0,
      };

      stats.forEach(stat => {
        result[stat.status] = stat._count.status;
        result.total += stat._count.status;
      });

      return result;
    } catch (error) {
      console.error("Error getting invitation stats:", error);
      return { pending: 0, accepted: 0, declined: 0, expired: 0, total: 0 };
    }
  },

  /**
   * Delete all invitations for a thread (when thread is deleted)
   * @param {number} threadId - Thread ID
   * @returns {boolean} Success status
   */
  async deleteByThread(threadId) {
    try {
      await prisma.thread_invitations.deleteMany({
        where: {
          thread_id: parseInt(threadId),
        },
      });

      return true;
    } catch (error) {
      console.error("Error deleting thread invitations:", error);
      return false;
    }
  },

  /**
   * Delete all invitations for a user (when user is deleted)
   * @param {number} userId - User ID
   * @returns {boolean} Success status
   */
  async deleteByUser(userId) {
    try {
      await prisma.thread_invitations.deleteMany({
        where: {
          OR: [
            { invited_by: parseInt(userId) },
            { invited_user_id: parseInt(userId) },
          ],
        },
      });

      return true;
    } catch (error) {
      console.error("Error deleting user invitations:", error);
      return false;
    }
  },

  /**
   * Generate a shareable invitation link
   * @param {string} token - Invitation token
   * @param {string} baseUrl - Base URL of the application
   * @returns {string} Shareable invitation link
   */
  generateInvitationLink(token, baseUrl = process.env.FRONTEND_URL || "http://localhost:3000") {
    return `${baseUrl}/invite/thread/${token}`;
  },

  /**
   * Resend invitation (create new token and extend expiry)
   * @param {number} invitationId - Invitation ID
   * @param {number} userId - User ID resending (must be original sender)
   * @returns {Object} Updated invitation record
   */
  async resend(invitationId, userId) {
    try {
      const invitation = await this.get({ id: parseInt(invitationId) });
      
      if (!invitation) {
        throw new Error("Invitation not found");
      }

      if (invitation.invitedBy.id !== userId) {
        throw new Error("User not authorized to resend this invitation");
      }

      if (invitation.status !== "pending" && invitation.status !== "expired") {
        throw new Error("Only pending or expired invitations can be resent");
      }

      // Generate new token and extend expiry
      const newToken = crypto.randomBytes(32).toString("hex");
      const newExpiryDate = new Date();
      newExpiryDate.setHours(newExpiryDate.getHours() + 168); // 7 days

      const updatedInvitation = await prisma.thread_invitations.update({
        where: {
          id: parseInt(invitationId),
        },
        data: {
          invitation_token: newToken,
          expires_at: newExpiryDate,
          status: "pending",
          created_at: new Date(), // Update creation date for resend
        },
      });

      return updatedInvitation;
    } catch (error) {
      console.error("Error resending invitation:", error);
      throw error;
    }
  },
};

module.exports = { ThreadInvitations };