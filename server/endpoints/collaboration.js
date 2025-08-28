/**
 * Minimal Collaboration Endpoints
 * Progressive enhancement for AI thread collaboration
 */

const { WorkspaceThread } = require("../models/workspaceThread");
const { MessageAnnotations } = require("../models/messageAnnotations");
const { ThreadParticipants } = require("../models/threadParticipants");
const { validatedRequest } = require("../utils/http");
const { userFromSession } = require("../utils/http");

function collaborationEndpoints(app) {
  if (!app) return;
  
  /**
   * Phase 1: Make thread shareable
   * POST /api/workspace/thread/:slug/share
   */
  app.post(
    "/api/workspace/thread/:slug/share",
    [validatedRequest],
    async (req, res) => {
      try {
        const { slug } = req.params;
        const user = await userFromSession(req);
        
        const thread = await WorkspaceThread.get({ slug });
        if (!thread) {
          return res.status(404).json({ error: "Thread not found" });
        }
        
        // Verify ownership
        if (thread.user_id !== user.id) {
          return res.status(403).json({ error: "Not authorized to share this thread" });
        }
        
        // Make shareable if not already
        if (!thread.is_shared) {
          const shareToken = await WorkspaceThread.makeShareable(thread.id, user.id);
          thread.share_token = shareToken;
          thread.is_shared = true;
        }
        
        const shareUrl = `${process.env.SERVER_HOST || 'http://localhost:3001'}/workspace/thread/shared/${thread.share_token}`;
        
        res.json({
          success: true,
          shareUrl,
          shareToken: thread.share_token
        });
      } catch (error) {
        console.error("Share thread error:", error);
        res.status(500).json({ error: "Failed to share thread" });
      }
    }
  );
  
  /**
   * Phase 1: View shared thread
   * GET /api/workspace/thread/shared/:token
   */
  app.get(
    "/api/workspace/thread/shared/:token",
    async (req, res) => {
      try {
        const { token } = req.params;
        
        const thread = await WorkspaceThread.getShared(token);
        if (!thread) {
          return res.status(404).json({ error: "Shared thread not found" });
        }
        
        // Get messages
        const messages = await WorkspaceChats.forThread(thread.id, {
          includeAnnotations: true
        });
        
        // Get participants
        const participants = await ThreadParticipants.forThread(thread.id);
        
        res.json({
          thread: {
            id: thread.id,
            name: thread.name,
            created_at: thread.createdAt
          },
          messages,
          participants,
          annotations: messages.reduce((acc, msg) => {
            acc[msg.id] = msg.annotations || [];
            return acc;
          }, {})
        });
      } catch (error) {
        console.error("View shared thread error:", error);
        res.status(500).json({ error: "Failed to load shared thread" });
      }
    }
  );
  
  /**
   * Phase 1: Join shared thread
   * POST /api/workspace/thread/shared/:token/join
   */
  app.post(
    "/api/workspace/thread/shared/:token/join",
    [validatedRequest],
    async (req, res) => {
      try {
        const { token } = req.params;
        const user = await userFromSession(req);
        
        const thread = await WorkspaceThread.getShared(token);
        if (!thread) {
          return res.status(404).json({ error: "Shared thread not found" });
        }
        
        // Add as participant
        const { participant, error } = await ThreadParticipants.add({
          threadId: thread.id,
          userId: user.id,
          role: 'viewer' // Start with viewer role
        });
        
        if (error) {
          return res.status(400).json({ error });
        }
        
        res.json({
          success: true,
          participant,
          redirectUrl: `/workspace/${thread.workspace_id}/t/${thread.slug}`
        });
      } catch (error) {
        console.error("Join thread error:", error);
        res.status(500).json({ error: "Failed to join thread" });
      }
    }
  );
  
  /**
   * Phase 2: Add annotation to AI message
   * POST /api/message/:id/annotate
   */
  app.post(
    "/api/message/:id/annotate",
    [validatedRequest],
    async (req, res) => {
      try {
        const { id: chatId } = req.params;
        const { annotation, type = 'comment' } = req.body;
        const user = await userFromSession(req);
        
        if (!annotation || annotation.trim().length === 0) {
          return res.status(400).json({ error: "Annotation cannot be empty" });
        }
        
        const { annotation: result, error } = await MessageAnnotations.create({
          chatId: parseInt(chatId),
          userId: user.id,
          annotation: annotation.trim(),
          type
        });
        
        if (error) {
          return res.status(403).json({ error });
        }
        
        res.json({
          success: true,
          annotation: result
        });
      } catch (error) {
        console.error("Add annotation error:", error);
        res.status(500).json({ error: "Failed to add annotation" });
      }
    }
  );
  
  /**
   * Phase 2: Get annotations for a message
   * GET /api/message/:id/annotations
   */
  app.get(
    "/api/message/:id/annotations",
    async (req, res) => {
      try {
        const { id: chatId } = req.params;
        
        const annotations = await MessageAnnotations.forMessage(parseInt(chatId));
        
        res.json({
          annotations
        });
      } catch (error) {
        console.error("Get annotations error:", error);
        res.status(500).json({ error: "Failed to get annotations" });
      }
    }
  );
  
  /**
   * Phase 2: Delete annotation (author or admin only)
   * DELETE /api/annotation/:id
   */
  app.delete(
    "/api/annotation/:id",
    [validatedRequest],
    async (req, res) => {
      try {
        const { id: annotationId } = req.params;
        const user = await userFromSession(req);
        
        const { success, error } = await MessageAnnotations.delete(
          parseInt(annotationId),
          user.id
        );
        
        if (!success) {
          return res.status(403).json({ error });
        }
        
        res.json({ success: true });
      } catch (error) {
        console.error("Delete annotation error:", error);
        res.status(500).json({ error: "Failed to delete annotation" });
      }
    }
  );
  
  /**
   * Phase 3: Get unread annotation count
   * GET /api/annotations/unread
   */
  app.get(
    "/api/annotations/unread",
    [validatedRequest],
    async (req, res) => {
      try {
        const user = await userFromSession(req);
        
        const count = await MessageAnnotations.countUnread(user.id);
        
        res.json({ count });
      } catch (error) {
        console.error("Get unread count error:", error);
        res.status(500).json({ error: "Failed to get unread count" });
      }
    }
  );
  
  /**
   * Phase 3: Mark thread as seen
   * POST /api/workspace/thread/:id/seen
   */
  app.post(
    "/api/workspace/thread/:id/seen",
    [validatedRequest],
    async (req, res) => {
      try {
        const { id: threadId } = req.params;
        const user = await userFromSession(req);
        
        await ThreadParticipants.updateLastSeen(threadId, user.id);
        
        res.json({ success: true });
      } catch (error) {
        console.error("Mark seen error:", error);
        res.status(500).json({ error: "Failed to mark as seen" });
      }
    }
  );
  
  /**
   * Phase 4: Get thread participants (for UI)
   * GET /api/workspace/thread/:id/participants
   */
  app.get(
    "/api/workspace/thread/:id/participants",
    async (req, res) => {
      try {
        const { id: threadId } = req.params;
        
        const participants = await ThreadParticipants.forThread(parseInt(threadId));
        
        res.json({ participants });
      } catch (error) {
        console.error("Get participants error:", error);
        res.status(500).json({ error: "Failed to get participants" });
      }
    }
  );
  
  /**
   * Health check for collaboration features
   * GET /api/collaboration/status
   */
  app.get("/api/collaboration/status", async (req, res) => {
    res.json({
      enabled: process.env.ENABLE_COLLABORATION === 'true',
      features: {
        sharing: process.env.ENABLE_SHARING !== 'false',
        annotations: process.env.ENABLE_ANNOTATIONS !== 'false',
        realtime: process.env.ENABLE_REALTIME === 'true',
        notifications: process.env.ENABLE_NOTIFICATIONS === 'true'
      },
      version: '1.0.0'
    });
  });
}

module.exports = { collaborationEndpoints };