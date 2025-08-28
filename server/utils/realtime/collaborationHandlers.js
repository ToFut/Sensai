const { WorkspaceChats } = require("../../models/workspaceChats");
const { WorkspaceThread } = require("../../models/workspaceThread");
const { User } = require("../../models/user");
const presenceManager = require("./presenceManager");

/**
 * Real-time Collaboration Event Handlers
 * Handles all Socket.IO events for collaborative chat features
 */

/**
 * Handle user joining a thread room
 * @param {object} socket - Socket.IO socket instance
 * @param {object} data - Event data containing threadId
 * @param {object} io - Socket.IO server instance
 */
async function handleJoinThread(socket, data, io) {
  try {
    const { threadId } = data;
    if (!threadId) {
      socket.emit("error", { message: "Thread ID is required" });
      return;
    }

    // Verify thread exists and user has access
    const thread = await WorkspaceThread.get({ id: threadId });
    if (!thread) {
      socket.emit("error", { message: "Thread not found" });
      return;
    }

    // Check permissions based on thread type
    const hasAccess = await verifyThreadAccess(socket.userId, threadId);
    if (!hasAccess) {
      socket.emit("error", { message: "Access denied to thread" });
      return;
    }

    // Join the thread room
    const roomName = `thread_${threadId}`;
    await socket.join(roomName);

    // Update user presence
    await presenceManager.setUserPresence(socket.userId, threadId, "online", socket.id);

    // Get thread participants and their presence status
    const participants = await getThreadParticipants(threadId);
    const presenceData = await presenceManager.getThreadPresence(threadId);

    // Notify user about successful join
    socket.emit("thread_joined", {
      threadId,
      participants,
      presence: presenceData,
      timestamp: new Date().toISOString(),
    });

    // Notify other users in the thread
    socket.to(roomName).emit("user_joined_thread", {
      userId: socket.userId,
      username: socket.username,
      threadId,
      timestamp: new Date().toISOString(),
    });

    console.log(`👤 User ${socket.username} joined thread ${threadId}`);
  } catch (error) {
    console.error("Error handling join thread:", error);
    socket.emit("error", { message: "Failed to join thread" });
  }
}

/**
 * Handle user leaving a thread room
 * @param {object} socket - Socket.IO socket instance
 * @param {object} data - Event data containing threadId
 * @param {object} io - Socket.IO server instance
 */
async function handleLeaveThread(socket, data, io) {
  try {
    const { threadId } = data;
    if (!threadId) return;

    const roomName = `thread_${threadId}`;
    
    // Leave the room
    await socket.leave(roomName);

    // Update presence
    await presenceManager.setUserPresence(socket.userId, threadId, "offline");

    // Clear typing indicator
    await clearTypingIndicator(socket.userId, threadId);

    // Notify other users
    socket.to(roomName).emit("user_left_thread", {
      userId: socket.userId,
      username: socket.username,
      threadId,
      timestamp: new Date().toISOString(),
    });

    console.log(`👤 User ${socket.username} left thread ${threadId}`);
  } catch (error) {
    console.error("Error handling leave thread:", error);
  }
}

/**
 * Handle typing start event
 * @param {object} socket - Socket.IO socket instance
 * @param {object} data - Event data containing threadId
 * @param {object} io - Socket.IO server instance
 */
async function handleTypingStart(socket, data, io) {
  try {
    const { threadId } = data;
    if (!threadId) return;

    // Set typing indicator
    await setTypingIndicator(socket.userId, threadId);

    // Update presence to typing
    await presenceManager.setUserPresence(socket.userId, threadId, "typing", socket.id);

    // Broadcast to other users in the thread
    const roomName = `thread_${threadId}`;
    socket.to(roomName).emit("user_typing_start", {
      userId: socket.userId,
      username: socket.username,
      threadId,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Error handling typing start:", error);
  }
}

/**
 * Handle typing stop event
 * @param {object} socket - Socket.IO socket instance
 * @param {object} data - Event data containing threadId
 * @param {object} io - Socket.IO server instance
 */
async function handleTypingStop(socket, data, io) {
  try {
    const { threadId } = data;
    if (!threadId) return;

    // Clear typing indicator
    await clearTypingIndicator(socket.userId, threadId);

    // Update presence back to online
    await presenceManager.setUserPresence(socket.userId, threadId, "online", socket.id);

    // Broadcast to other users in the thread
    const roomName = `thread_${threadId}`;
    socket.to(roomName).emit("user_typing_stop", {
      userId: socket.userId,
      username: socket.username,
      threadId,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Error handling typing stop:", error);
  }
}

/**
 * Handle sending a message in real-time
 * @param {object} socket - Socket.IO socket instance
 * @param {object} data - Event data containing message details
 * @param {object} io - Socket.IO server instance
 */
async function handleSendMessage(socket, data, io) {
  try {
    const { threadId, message, messageType = "user", attachments = [] } = data;
    
    if (!threadId || !message) {
      socket.emit("error", { message: "Thread ID and message are required" });
      return;
    }

    // Verify user has access to thread
    const hasAccess = await verifyThreadAccess(socket.userId, threadId);
    if (!hasAccess) {
      socket.emit("error", { message: "Access denied to thread" });
      return;
    }

    // Save message to database (this would integrate with existing chat system)
    const savedMessage = await saveMessageToDatabase({
      threadId,
      userId: socket.userId,
      message,
      messageType,
      attachments,
    });

    // Clear typing indicator since message is sent
    await clearTypingIndicator(socket.userId, threadId);

    // Update presence back to online
    await presenceManager.setUserPresence(socket.userId, threadId, "online", socket.id);

    // Broadcast message to all users in the thread
    const roomName = `thread_${threadId}`;
    io.to(roomName).emit("new_message", {
      messageId: savedMessage.id,
      threadId,
      userId: socket.userId,
      username: socket.username,
      message,
      messageType,
      attachments,
      timestamp: savedMessage.createdAt,
      mentionedUsers: extractMentions(message),
    });

    // Send notifications to mentioned users
    await sendMentionNotifications(threadId, socket.userId, extractMentions(message));

    console.log(`💬 Message sent in thread ${threadId} by ${socket.username}`);
  } catch (error) {
    console.error("Error handling send message:", error);
    socket.emit("error", { message: "Failed to send message" });
  }
}

/**
 * Handle marking message as read
 * @param {object} socket - Socket.IO socket instance
 * @param {object} data - Event data containing messageId and threadId
 * @param {object} io - Socket.IO server instance
 */
async function handleMarkMessageRead(socket, data, io) {
  try {
    const { messageId, threadId } = data;
    if (!messageId || !threadId) return;

    // Save read receipt
    await saveReadReceipt(messageId, socket.userId);

    // Broadcast read receipt to thread
    const roomName = `thread_${threadId}`;
    socket.to(roomName).emit("message_read", {
      messageId,
      threadId,
      userId: socket.userId,
      username: socket.username,
      readAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Error handling mark message read:", error);
  }
}

/**
 * Handle presence update
 * @param {object} socket - Socket.IO socket instance
 * @param {object} data - Event data containing status and threadId
 * @param {object} io - Socket.IO server instance
 */
async function handlePresenceUpdate(socket, data, io) {
  try {
    const { status, threadId } = data;
    if (!status) return;

    await presenceManager.setUserPresence(socket.userId, threadId, status, socket.id);

    // Broadcast presence update
    if (threadId) {
      const roomName = `thread_${threadId}`;
      socket.to(roomName).emit("presence_updated", {
        userId: socket.userId,
        username: socket.username,
        status,
        threadId,
        timestamp: new Date().toISOString(),
      });
    }
  } catch (error) {
    console.error("Error handling presence update:", error);
  }
}

/**
 * Handle thread invitation
 * @param {object} socket - Socket.IO socket instance
 * @param {object} data - Event data containing invitation details
 * @param {object} io - Socket.IO server instance
 */
async function handleInviteToThread(socket, data, io) {
  try {
    const { threadId, invitedUserEmail, invitedUserId, message } = data;
    
    if (!threadId || (!invitedUserEmail && !invitedUserId)) {
      socket.emit("error", { message: "Thread ID and invited user are required" });
      return;
    }

    // Verify user has permission to invite
    const canInvite = await verifyInvitePermission(socket.userId, threadId);
    if (!canInvite) {
      socket.emit("error", { message: "Permission denied to invite users" });
      return;
    }

    // Create invitation
    const ThreadInvitations = require("../../models/threadInvitations");
    const invitation = await ThreadInvitations.create({
      thread_id: threadId,
      invited_by: socket.userId,
      invited_user_email: invitedUserEmail,
      invited_user_id: invitedUserId,
      message,
    });

    // Send invitation notification
    if (invitedUserId) {
      const socketManager = require("./socketManager");
      socketManager.sendToUser(invitedUserId, "thread_invitation_received", {
        invitationId: invitation.id,
        threadId,
        invitedBy: {
          id: socket.userId,
          username: socket.username,
        },
        message,
        timestamp: new Date().toISOString(),
      });
    }

    socket.emit("invitation_sent", {
      invitationId: invitation.id,
      threadId,
      invitedUserEmail,
      invitedUserId,
      timestamp: new Date().toISOString(),
    });

    console.log(`📨 Invitation sent for thread ${threadId} by ${socket.username}`);
  } catch (error) {
    console.error("Error handling invite to thread:", error);
    socket.emit("error", { message: "Failed to send invitation" });
  }
}

/**
 * Handle accepting thread invitation
 * @param {object} socket - Socket.IO socket instance
 * @param {object} data - Event data containing invitationId
 * @param {object} io - Socket.IO server instance
 */
async function handleAcceptInvitation(socket, data, io) {
  try {
    const { invitationId } = data;
    if (!invitationId) {
      socket.emit("error", { message: "Invitation ID is required" });
      return;
    }

    const ThreadInvitations = require("../../models/threadInvitations");
    const invitation = await ThreadInvitations.get({ id: invitationId });
    
    if (!invitation || invitation.invited_user_id !== socket.userId) {
      socket.emit("error", { message: "Invalid invitation" });
      return;
    }

    // Accept invitation
    await ThreadInvitations.accept(invitationId);

    // Add user to thread participants
    const ThreadParticipants = require("../../models/threadParticipants");
    await ThreadParticipants.addParticipant({
      thread_id: invitation.thread_id,
      user_id: socket.userId,
      role: "member",
    });

    // Notify thread about new participant
    const roomName = `thread_${invitation.thread_id}`;
    io.to(roomName).emit("thread_participant_added", {
      threadId: invitation.thread_id,
      user: {
        id: socket.userId,
        username: socket.username,
      },
      timestamp: new Date().toISOString(),
    });

    socket.emit("invitation_accepted", {
      invitationId,
      threadId: invitation.thread_id,
      timestamp: new Date().toISOString(),
    });

    console.log(`✅ User ${socket.username} accepted invitation to thread ${invitation.thread_id}`);
  } catch (error) {
    console.error("Error handling accept invitation:", error);
    socket.emit("error", { message: "Failed to accept invitation" });
  }
}

/**
 * Handle declining thread invitation
 * @param {object} socket - Socket.IO socket instance
 * @param {object} data - Event data containing invitationId
 * @param {object} io - Socket.IO server instance
 */
async function handleDeclineInvitation(socket, data, io) {
  try {
    const { invitationId } = data;
    if (!invitationId) return;

    const ThreadInvitations = require("../../models/threadInvitations");
    await ThreadInvitations.decline(invitationId);

    socket.emit("invitation_declined", {
      invitationId,
      timestamp: new Date().toISOString(),
    });

    console.log(`❌ User ${socket.username} declined invitation ${invitationId}`);
  } catch (error) {
    console.error("Error handling decline invitation:", error);
  }
}

/**
 * Update user presence status
 * @param {number} userId - User ID
 * @param {string} status - Presence status
 * @param {number} threadId - Thread ID (optional)
 */
async function updateUserPresence(userId, status, threadId = null) {
  await presenceManager.setUserPresence(userId, threadId, status);
}

// Helper functions

/**
 * Verify thread access for user
 */
async function verifyThreadAccess(userId, threadId) {
  try {
    const thread = await WorkspaceThread.get({ id: threadId });
    if (!thread) return false;

    if (thread.thread_type === "private" && thread.created_by !== userId) {
      return false;
    }

    if (thread.thread_type === "shared") {
      const ThreadParticipants = require("../../models/threadParticipants");
      const participant = await ThreadParticipants.get({ 
        thread_id: threadId, 
        user_id: userId 
      });
      return !!participant;
    }

    return true;
  } catch (error) {
    console.error("Error verifying thread access:", error);
    return false;
  }
}

/**
 * Get thread participants
 */
async function getThreadParticipants(threadId) {
  try {
    const ThreadParticipants = require("../../models/threadParticipants");
    return await ThreadParticipants.getParticipantsByThread(threadId);
  } catch (error) {
    console.error("Error getting thread participants:", error);
    return [];
  }
}

/**
 * Set typing indicator
 */
async function setTypingIndicator(userId, threadId) {
  try {
    const { prisma } = require("../../utils/prisma");
    await prisma.typing_indicators.upsert({
      where: {
        user_id_thread_id: {
          user_id: userId,
          thread_id: threadId,
        },
      },
      update: {
        started_typing_at: new Date(),
      },
      create: {
        user_id: userId,
        thread_id: threadId,
        started_typing_at: new Date(),
      },
    });
  } catch (error) {
    console.error("Error setting typing indicator:", error);
  }
}

/**
 * Clear typing indicator
 */
async function clearTypingIndicator(userId, threadId) {
  try {
    const { prisma } = require("../../utils/prisma");
    await prisma.typing_indicators.deleteMany({
      where: {
        user_id: userId,
        thread_id: threadId,
      },
    });
  } catch (error) {
    console.error("Error clearing typing indicator:", error);
  }
}

/**
 * Save message to database
 */
async function saveMessageToDatabase(messageData) {
  try {
    // This would integrate with the existing WorkspaceChats model
    const chatData = {
      workspaceId: messageData.workspaceId,
      prompt: messageData.message,
      response: null,
      user_id: messageData.userId,
      thread_id: messageData.threadId,
      include: true,
      createdAt: new Date(),
    };

    return await WorkspaceChats.new(chatData);
  } catch (error) {
    console.error("Error saving message:", error);
    throw error;
  }
}

/**
 * Extract mentions from message
 */
function extractMentions(message) {
  const mentionRegex = /@([a-zA-Z0-9_]+)/g;
  const mentions = [];
  let match;
  
  while ((match = mentionRegex.exec(message)) !== null) {
    mentions.push(match[1]);
  }
  
  return mentions;
}

/**
 * Save read receipt
 */
async function saveReadReceipt(messageId, userId) {
  try {
    const { prisma } = require("../../utils/prisma");
    await prisma.message_read_receipts.upsert({
      where: {
        message_id_user_id: {
          message_id: messageId,
          user_id: userId,
        },
      },
      update: {
        read_at: new Date(),
      },
      create: {
        message_id: messageId,
        user_id: userId,
        read_at: new Date(),
      },
    });
  } catch (error) {
    console.error("Error saving read receipt:", error);
  }
}

/**
 * Verify invite permission
 */
async function verifyInvitePermission(userId, threadId) {
  try {
    const thread = await WorkspaceThread.get({ id: threadId });
    if (!thread) return false;

    // Thread creator can always invite
    if (thread.created_by === userId) return true;

    // Check if user is an admin participant
    const ThreadParticipants = require("../../models/threadParticipants");
    const participant = await ThreadParticipants.get({ 
      thread_id: threadId, 
      user_id: userId 
    });
    
    return participant && (participant.role === "admin" || participant.role === "owner");
  } catch (error) {
    console.error("Error verifying invite permission:", error);
    return false;
  }
}

/**
 * Send mention notifications
 */
async function sendMentionNotifications(threadId, senderId, mentions) {
  if (!mentions.length) return;

  try {
    const socketManager = require("./socketManager");
    
    for (const username of mentions) {
      const user = await User.get({ username });
      if (user && user.id !== senderId) {
        socketManager.sendToUser(user.id, "mention_notification", {
          threadId,
          senderId,
          username: user.username,
          timestamp: new Date().toISOString(),
        });
      }
    }
  } catch (error) {
    console.error("Error sending mention notifications:", error);
  }
}

module.exports = {
  handleJoinThread,
  handleLeaveThread,
  handleTypingStart,
  handleTypingStop,
  handleSendMessage,
  handleMarkMessageRead,
  handlePresenceUpdate,
  handleInviteToThread,
  handleAcceptInvitation,
  handleDeclineInvitation,
  updateUserPresence,
};