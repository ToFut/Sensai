const { validatedRequest } = require("../../utils/middleware/validatedRequest");
const { multiUserProtected } = require("../../utils/middleware/multiUserProtected");
const { reqBody } = require("../../utils/http");
const { WorkspaceThread } = require("../../models/workspaceThread");
const { ThreadParticipants } = require("../../models/threadParticipants");
const { ThreadInvitations } = require("../../models/threadInvitations");
const { User } = require("../../models/user");
const { Workspace } = require("../../models/workspace");

/**
 * REST API endpoints for collaborative thread management
 * Handles thread creation, invitations, and participant management
 */

function collaborativeThreadEndpoints(app) {
  if (!app) return;

  /**
   * Create a new shared thread
   * POST /api/collaboration/threads
   */
  app.post(
    "/api/collaboration/threads",
    [validatedRequest, multiUserProtected],
    async (request, response) => {
      try {
        const { name, workspaceId, threadType = "shared", description } = reqBody(request);
        const user = await User.get({ id: request.user.id });

        if (!user) {
          response.status(401).json({ success: false, error: "Unauthorized" });
          return;
        }

        if (!name || !workspaceId) {
          response.status(400).json({
            success: false,
            error: "Thread name and workspace ID are required",
          });
          return;
        }

        // Verify user has access to the workspace
        const workspace = await Workspace.get({ id: workspaceId });
        if (!workspace) {
          response.status(404).json({
            success: false,
            error: "Workspace not found",
          });
          return;
        }

        // Create the thread
        const threadData = {
          name,
          workspace_id: workspaceId,
          user_id: user.id,
          is_shared: threadType !== "private",
          thread_type: threadType,
          created_by: user.id,
        };

        const thread = await WorkspaceThread.new(threadData);

        if (!thread) {
          response.status(500).json({
            success: false,
            error: "Failed to create thread",
          });
          return;
        }

        // Add creator as owner participant for shared threads
        if (threadType !== "private") {
          await ThreadParticipants.addParticipant({
            thread_id: thread.id,
            user_id: user.id,
            role: "owner",
          });
        }

        response.status(200).json({
          success: true,
          thread: {
            id: thread.id,
            name: thread.name,
            slug: thread.slug,
            workspaceId: thread.workspace_id,
            threadType: thread.thread_type,
            isShared: thread.is_shared,
            createdBy: thread.created_by,
            createdAt: thread.createdAt,
          },
          message: "Thread created successfully",
        });
      } catch (error) {
        console.error("Error creating collaborative thread:", error);
        response.status(500).json({
          success: false,
          error: "Internal server error",
        });
      }
    }
  );

  /**
   * Get user's collaborative threads
   * GET /api/collaboration/threads
   */
  app.get(
    "/api/collaboration/threads",
    [validatedRequest, multiUserProtected],
    async (request, response) => {
      try {
        const user = await User.get({ id: request.user.id });

        if (!user) {
          response.status(401).json({ success: false, error: "Unauthorized" });
          return;
        }

        // Get threads where user is a participant
        const participantThreads = await ThreadParticipants.getThreadsByUser(user.id);

        // Get user's own private threads
        const ownThreads = await WorkspaceThread.where(
          { created_by: user.id, thread_type: "private" },
          null,
          { id: "desc" }
        );

        const allThreads = [...participantThreads, ...ownThreads];

        response.status(200).json({
          success: true,
          threads: allThreads.map(thread => ({
            id: thread.id,
            name: thread.name,
            slug: thread.slug,
            workspaceId: thread.workspace_id,
            threadType: thread.thread_type || "private",
            isShared: thread.is_shared || false,
            createdBy: thread.created_by,
            createdAt: thread.createdAt,
            participantRole: thread.participantRole || null,
            lastSeenAt: thread.lastSeenAt || null,
            notificationsEnabled: thread.notificationsEnabled !== false,
          })),
        });
      } catch (error) {
        console.error("Error getting collaborative threads:", error);
        response.status(500).json({
          success: false,
          error: "Internal server error",
        });
      }
    }
  );

  /**
   * Get thread details and participants
   * GET /api/collaboration/threads/:threadId
   */
  app.get(
    "/api/collaboration/threads/:threadId",
    [validatedRequest, multiUserProtected],
    async (request, response) => {
      try {
        const { threadId } = request.params;
        const user = await User.get({ id: request.user.id });

        if (!user) {
          response.status(401).json({ success: false, error: "Unauthorized" });
          return;
        }

        const thread = await WorkspaceThread.get({ id: threadId });
        if (!thread) {
          response.status(404).json({
            success: false,
            error: "Thread not found",
          });
          return;
        }

        // Check if user has access to this thread
        const hasAccess = await verifyThreadAccess(user.id, threadId);
        if (!hasAccess) {
          response.status(403).json({
            success: false,
            error: "Access denied to this thread",
          });
          return;
        }

        // Get participants
        const participants = await ThreadParticipants.getParticipantsByThread(threadId);

        // Get invitation statistics
        const invitationStats = await ThreadInvitations.getInvitationStats(threadId);

        response.status(200).json({
          success: true,
          thread: {
            id: thread.id,
            name: thread.name,
            slug: thread.slug,
            workspaceId: thread.workspace_id,
            threadType: thread.thread_type,
            isShared: thread.is_shared,
            createdBy: thread.created_by,
            createdAt: thread.createdAt,
          },
          participants,
          invitationStats,
        });
      } catch (error) {
        console.error("Error getting thread details:", error);
        response.status(500).json({
          success: false,
          error: "Internal server error",
        });
      }
    }
  );

  /**
   * Invite users to a thread
   * POST /api/collaboration/threads/:threadId/invite
   */
  app.post(
    "/api/collaboration/threads/:threadId/invite",
    [validatedRequest, multiUserProtected],
    async (request, response) => {
      try {
        const { threadId } = request.params;
        const { userEmails, userIds, message } = reqBody(request);
        const user = await User.get({ id: request.user.id });

        if (!user) {
          response.status(401).json({ success: false, error: "Unauthorized" });
          return;
        }

        if (!userEmails && !userIds) {
          response.status(400).json({
            success: false,
            error: "User emails or user IDs are required",
          });
          return;
        }

        // Check if user has permission to invite
        const hasPermission = await ThreadParticipants.hasPermission(user.id, threadId, "invite");
        if (!hasPermission) {
          response.status(403).json({
            success: false,
            error: "Permission denied to invite users to this thread",
          });
          return;
        }

        const invitations = [];
        const errors = [];

        // Process email invitations
        if (userEmails && Array.isArray(userEmails)) {
          for (const email of userEmails) {
            try {
              // Check if user exists
              const invitedUser = await User.get({ email });
              
              // Check for existing pending invitation
              const hasPending = await ThreadInvitations.hasPendingInvitation(threadId, email);
              if (hasPending) {
                errors.push(`User ${email} already has a pending invitation`);
                continue;
              }

              const invitationData = {
                thread_id: threadId,
                invited_by: user.id,
                invited_user_email: email,
                invited_user_id: invitedUser ? invitedUser.id : null,
                message,
              };

              const invitation = await ThreadInvitations.create(invitationData);
              invitations.push(invitation);
            } catch (error) {
              errors.push(`Failed to invite ${email}: ${error.message}`);
            }
          }
        }

        // Process user ID invitations
        if (userIds && Array.isArray(userIds)) {
          for (const userId of userIds) {
            try {
              const invitedUser = await User.get({ id: userId });
              if (!invitedUser) {
                errors.push(`User with ID ${userId} not found`);
                continue;
              }

              // Check for existing pending invitation
              const hasPending = await ThreadInvitations.hasPendingInvitation(threadId, userId);
              if (hasPending) {
                errors.push(`User ${invitedUser.username} already has a pending invitation`);
                continue;
              }

              const invitationData = {
                thread_id: threadId,
                invited_by: user.id,
                invited_user_id: userId,
                invited_user_email: invitedUser.email,
                message,
              };

              const invitation = await ThreadInvitations.create(invitationData);
              invitations.push(invitation);
            } catch (error) {
              errors.push(`Failed to invite user ID ${userId}: ${error.message}`);
            }
          }
        }

        response.status(200).json({
          success: true,
          invitations: invitations.map(inv => ({
            id: inv.id,
            threadId: inv.threadId,
            invitedUserEmail: inv.invitedUserEmail,
            invitedUser: inv.invitedUser,
            expiresAt: inv.expiresAt,
            invitationLink: ThreadInvitations.generateInvitationLink(inv.invitationToken),
          })),
          errors,
          message: `Sent ${invitations.length} invitations successfully`,
        });
      } catch (error) {
        console.error("Error inviting users to thread:", error);
        response.status(500).json({
          success: false,
          error: "Internal server error",
        });
      }
    }
  );

  /**
   * Accept thread invitation
   * POST /api/collaboration/invitations/:invitationId/accept
   */
  app.post(
    "/api/collaboration/invitations/:invitationId/accept",
    [validatedRequest, multiUserProtected],
    async (request, response) => {
      try {
        const { invitationId } = request.params;
        const user = await User.get({ id: request.user.id });

        if (!user) {
          response.status(401).json({ success: false, error: "Unauthorized" });
          return;
        }

        const invitation = await ThreadInvitations.accept(invitationId, user.id);

        // Notify via socket if user is connected
        const socketManager = require("../../utils/realtime/socketManager");
        const io = socketManager.getIO();
        if (io) {
          const roomName = `thread_${invitation.thread_id}`;
          io.to(roomName).emit("thread_participant_added", {
            threadId: invitation.thread_id,
            user: {
              id: user.id,
              username: user.username,
              profileImage: user.profile_image_path,
            },
            timestamp: new Date().toISOString(),
          });
        }

        response.status(200).json({
          success: true,
          invitation: {
            id: invitation.id,
            threadId: invitation.thread_id,
            status: "accepted",
            acceptedAt: invitation.accepted_at,
          },
          message: "Invitation accepted successfully",
        });
      } catch (error) {
        console.error("Error accepting invitation:", error);
        response.status(400).json({
          success: false,
          error: error.message,
        });
      }
    }
  );

  /**
   * Accept invitation by token (for email links)
   * POST /api/collaboration/invitations/accept/:token
   */
  app.post(
    "/api/collaboration/invitations/accept/:token",
    [validatedRequest, multiUserProtected],
    async (request, response) => {
      try {
        const { token } = request.params;
        const user = await User.get({ id: request.user.id });

        if (!user) {
          response.status(401).json({ success: false, error: "Unauthorized" });
          return;
        }

        const invitation = await ThreadInvitations.getByToken(token);
        if (!invitation) {
          response.status(404).json({
            success: false,
            error: "Invitation not found or invalid",
          });
          return;
        }

        // Verify user matches invitation
        if (invitation.invitedUser?.id !== user.id && invitation.invitedUserEmail !== user.email) {
          response.status(403).json({
            success: false,
            error: "This invitation is not for you",
          });
          return;
        }

        const updatedInvitation = await ThreadInvitations.accept(invitation.id, user.id);

        response.status(200).json({
          success: true,
          invitation: {
            id: updatedInvitation.id,
            threadId: invitation.threadId,
            status: "accepted",
          },
          thread: invitation.thread,
          message: "Invitation accepted successfully",
        });
      } catch (error) {
        console.error("Error accepting invitation by token:", error);
        response.status(400).json({
          success: false,
          error: error.message,
        });
      }
    }
  );

  /**
   * Decline thread invitation
   * POST /api/collaboration/invitations/:invitationId/decline
   */
  app.post(
    "/api/collaboration/invitations/:invitationId/decline",
    [validatedRequest, multiUserProtected],
    async (request, response) => {
      try {
        const { invitationId } = request.params;
        const user = await User.get({ id: request.user.id });

        if (!user) {
          response.status(401).json({ success: false, error: "Unauthorized" });
          return;
        }

        await ThreadInvitations.decline(invitationId, user.id);

        response.status(200).json({
          success: true,
          message: "Invitation declined successfully",
        });
      } catch (error) {
        console.error("Error declining invitation:", error);
        response.status(400).json({
          success: false,
          error: error.message,
        });
      }
    }
  );

  /**
   * Get user's pending invitations
   * GET /api/collaboration/invitations
   */
  app.get(
    "/api/collaboration/invitations",
    [validatedRequest, multiUserProtected],
    async (request, response) => {
      try {
        const user = await User.get({ id: request.user.id });

        if (!user) {
          response.status(401).json({ success: false, error: "Unauthorized" });
          return;
        }

        const invitations = await ThreadInvitations.getInvitationsByUser(user.id, "pending");

        response.status(200).json({
          success: true,
          invitations,
        });
      } catch (error) {
        console.error("Error getting user invitations:", error);
        response.status(500).json({
          success: false,
          error: "Internal server error",
        });
      }
    }
  );

  /**
   * Leave a thread
   * POST /api/collaboration/threads/:threadId/leave
   */
  app.post(
    "/api/collaboration/threads/:threadId/leave",
    [validatedRequest, multiUserProtected],
    async (request, response) => {
      try {
        const { threadId } = request.params;
        const user = await User.get({ id: request.user.id });

        if (!user) {
          response.status(401).json({ success: false, error: "Unauthorized" });
          return;
        }

        // Check if user is a participant
        const participant = await ThreadParticipants.get({
          thread_id: threadId,
          user_id: user.id,
        });

        if (!participant) {
          response.status(404).json({
            success: false,
            error: "You are not a participant in this thread",
          });
          return;
        }

        // Prevent owners from leaving if they are the only owner
        if (participant.role === "owner") {
          const owners = await ThreadParticipants.getParticipantsByRole(threadId, "owner");
          if (owners.length === 1) {
            response.status(400).json({
              success: false,
              error: "Cannot leave thread as the only owner. Transfer ownership first.",
            });
            return;
          }
        }

        // Remove participant
        await ThreadParticipants.removeParticipant(user.id, threadId);

        // Notify via socket
        const socketManager = require("../../utils/realtime/socketManager");
        const io = socketManager.getIO();
        if (io) {
          const roomName = `thread_${threadId}`;
          io.to(roomName).emit("thread_participant_removed", {
            threadId,
            user: {
              id: user.id,
              username: user.username,
            },
            timestamp: new Date().toISOString(),
          });
        }

        response.status(200).json({
          success: true,
          message: "Left thread successfully",
        });
      } catch (error) {
        console.error("Error leaving thread:", error);
        response.status(500).json({
          success: false,
          error: "Internal server error",
        });
      }
    }
  );

  /**
   * Update participant role
   * PUT /api/collaboration/threads/:threadId/participants/:participantId/role
   */
  app.put(
    "/api/collaboration/threads/:threadId/participants/:participantId/role",
    [validatedRequest, multiUserProtected],
    async (request, response) => {
      try {
        const { threadId, participantId } = request.params;
        const { role } = reqBody(request);
        const user = await User.get({ id: request.user.id });

        if (!user) {
          response.status(401).json({ success: false, error: "Unauthorized" });
          return;
        }

        if (!["owner", "admin", "member", "viewer"].includes(role)) {
          response.status(400).json({
            success: false,
            error: "Invalid role specified",
          });
          return;
        }

        // Check if user has admin permission
        const hasPermission = await ThreadParticipants.hasPermission(user.id, threadId, "admin");
        if (!hasPermission) {
          response.status(403).json({
            success: false,
            error: "Permission denied to modify participant roles",
          });
          return;
        }

        const updatedParticipant = await ThreadParticipants.updateRole(participantId, role);

        response.status(200).json({
          success: true,
          participant: updatedParticipant,
          message: "Participant role updated successfully",
        });
      } catch (error) {
        console.error("Error updating participant role:", error);
        response.status(500).json({
          success: false,
          error: "Internal server error",
        });
      }
    }
  );

  /**
   * Remove participant from thread
   * DELETE /api/collaboration/threads/:threadId/participants/:participantId
   */
  app.delete(
    "/api/collaboration/threads/:threadId/participants/:participantId",
    [validatedRequest, multiUserProtected],
    async (request, response) => {
      try {
        const { threadId, participantId } = request.params;
        const user = await User.get({ id: request.user.id });

        if (!user) {
          response.status(401).json({ success: false, error: "Unauthorized" });
          return;
        }

        // Check if user has admin permission
        const hasPermission = await ThreadParticipants.hasPermission(user.id, threadId, "admin");
        if (!hasPermission) {
          response.status(403).json({
            success: false,
            error: "Permission denied to remove participants",
          });
          return;
        }

        // Get participant details
        const participant = await ThreadParticipants.get({ id: participantId });
        if (!participant) {
          response.status(404).json({
            success: false,
            error: "Participant not found",
          });
          return;
        }

        // Remove participant
        await ThreadParticipants.removeParticipant(participant.user_id, threadId);

        response.status(200).json({
          success: true,
          message: "Participant removed successfully",
        });
      } catch (error) {
        console.error("Error removing participant:", error);
        response.status(500).json({
          success: false,
          error: "Internal server error",
        });
      }
    }
  );
}

/**
 * Helper function to verify thread access
 * @param {number} userId - User ID
 * @param {number} threadId - Thread ID
 * @returns {boolean} Access permission
 */
async function verifyThreadAccess(userId, threadId) {
  try {
    const thread = await WorkspaceThread.get({ id: threadId });
    if (!thread) return false;

    // Private threads - only creator can access
    if (thread.thread_type === "private" && thread.created_by !== userId) {
      return false;
    }

    // Shared threads - check participant list
    if (thread.thread_type === "shared") {
      const participant = await ThreadParticipants.get({
        thread_id: threadId,
        user_id: userId,
      });
      return !!participant;
    }

    // Public threads - all users can access
    return true;
  } catch (error) {
    console.error("Error verifying thread access:", error);
    return false;
  }
}

module.exports = { collaborativeThreadEndpoints };