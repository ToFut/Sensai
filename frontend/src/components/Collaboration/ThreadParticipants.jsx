import React, { useState, useEffect } from "react";
import { Users, UserPlus, Crown, Eye, Edit, X, Copy, Check, Share2 } from "react-feather";
import { toast } from "react-toastify";
import { useUser } from "@/hooks/useUser";

/**
 * Thread Participants Component
 * Shows and manages participants in a shared thread
 */
export default function ThreadParticipants({ 
  thread, 
  isOwner, 
  onInvite,
  className = "" 
}) {
  const { user } = useUser();
  const [participants, setParticipants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showShareModal, setShowShareModal] = useState(false);
  const [shareUrl, setShareUrl] = useState("");
  const [copied, setCopied] = useState(false);

  // Role configurations
  const roleConfig = {
    owner: { 
      label: "Owner", 
      icon: Crown, 
      color: "text-yellow-600 dark:text-yellow-400",
      bgColor: "bg-yellow-50 dark:bg-yellow-900/20"
    },
    contributor: { 
      label: "Contributor", 
      icon: Edit, 
      color: "text-blue-600 dark:text-blue-400",
      bgColor: "bg-blue-50 dark:bg-blue-900/20"
    },
    viewer: { 
      label: "Viewer", 
      icon: Eye, 
      color: "text-gray-600 dark:text-gray-400",
      bgColor: "bg-gray-50 dark:bg-gray-900/20"
    }
  };

  // Fetch participants
  const fetchParticipants = async () => {
    if (!thread?.id) return;
    
    try {
      const response = await fetch(`/api/workspace/thread/${thread.id}/participants`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("futurix_native_llc_authToken")}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setParticipants(data.participants || []);
      }
    } catch (error) {
      console.error("Failed to fetch participants:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchParticipants();
    
    // Refresh participants every 30 seconds
    const interval = setInterval(fetchParticipants, 30000);
    
    // Listen for Socket.IO updates if available
    if (window.socket?.connected) {
      window.socket.on("participant-joined", fetchParticipants);
      window.socket.on("participant-left", fetchParticipants);
    }
    
    return () => {
      clearInterval(interval);
      if (window.socket) {
        window.socket.off("participant-joined");
        window.socket.off("participant-left");
      }
    };
  }, [thread?.id]);

  // Share thread
  const handleShareThread = async () => {
    try {
      const response = await fetch(`/api/workspace/thread/${thread.slug}/share`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("futurix_native_llc_authToken")}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setShareUrl(data.shareUrl);
        setShowShareModal(true);
      } else {
        toast.error("Failed to generate share link");
      }
    } catch (error) {
      console.error("Failed to share thread:", error);
      toast.error("Failed to share thread");
    }
  };

  // Copy share URL
  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast.success("Share link copied!");
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      toast.error("Failed to copy link");
    }
  };

  // Update participant role
  const handleUpdateRole = async (participantId, newRole) => {
    if (!isOwner) return;
    
    try {
      const response = await fetch(`/api/workspace/thread/${thread.id}/participant/${participantId}/role`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("futurix_native_llc_authToken")}`
        },
        body: JSON.stringify({ role: newRole })
      });
      
      if (response.ok) {
        toast.success("Role updated");
        fetchParticipants();
      } else {
        toast.error("Failed to update role");
      }
    } catch (error) {
      console.error("Failed to update role:", error);
      toast.error("Failed to update role");
    }
  };

  // Remove participant
  const handleRemoveParticipant = async (participantId) => {
    if (!isOwner) return;
    
    if (!window.confirm("Remove this participant from the thread?")) return;
    
    try {
      const response = await fetch(`/api/workspace/thread/${thread.id}/participant/${participantId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("futurix_native_llc_authToken")}`
        }
      });
      
      if (response.ok) {
        toast.success("Participant removed");
        fetchParticipants();
      } else {
        toast.error("Failed to remove participant");
      }
    } catch (error) {
      console.error("Failed to remove participant:", error);
      toast.error("Failed to remove participant");
    }
  };

  // Render participant
  const renderParticipant = (participant) => {
    const config = roleConfig[participant.role] || roleConfig.viewer;
    const Icon = config.icon;
    const isCurrentUser = participant.user_id === user?.id;
    const isOnline = participant.online || false;
    
    return (
      <div
        key={participant.id}
        className="flex items-center justify-between p-3 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-lg group"
      >
        <div className="flex items-center gap-3">
          {/* Avatar with online indicator */}
          <div className="relative">
            <div className="w-10 h-10 bg-gray-200 dark:bg-gray-700 rounded-full flex items-center justify-center">
              {participant.user?.pfpFilename ? (
                <img
                  src={`/api/user/pfp/${participant.user.pfpFilename}`}
                  alt={participant.user.username}
                  className="w-full h-full rounded-full object-cover"
                />
              ) : (
                <span className="text-sm font-medium text-gray-600 dark:text-gray-400">
                  {participant.user?.username?.charAt(0)?.toUpperCase() || "?"}
                </span>
              )}
            </div>
            
            {isOnline && (
              <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-white dark:border-gray-800 rounded-full"></div>
            )}
          </div>
          
          {/* User info */}
          <div>
            <div className="flex items-center gap-2">
              <span className="font-medium text-gray-900 dark:text-white">
                {participant.user?.username || "Unknown User"}
              </span>
              {isCurrentUser && (
                <span className="text-xs text-gray-500 dark:text-gray-400">(You)</span>
              )}
            </div>
            
            <div className={`flex items-center gap-1 ${config.color}`}>
              <Icon className="w-3 h-3" />
              <span className="text-xs">{config.label}</span>
            </div>
          </div>
        </div>
        
        {/* Actions (for owner) */}
        {isOwner && !isCurrentUser && participant.role !== 'owner' && (
          <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
            {/* Role selector */}
            <select
              value={participant.role}
              onChange={(e) => handleUpdateRole(participant.id, e.target.value)}
              className="text-xs px-2 py-1 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded"
            >
              <option value="viewer">Viewer</option>
              <option value="contributor">Contributor</option>
            </select>
            
            {/* Remove button */}
            <button
              onClick={() => handleRemoveParticipant(participant.id)}
              className="p-1 hover:bg-red-50 dark:hover:bg-red-900/20 rounded text-red-600 dark:text-red-400"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    );
  };

  if (!thread?.is_shared) {
    return null;
  }

  return (
    <>
      <div className={`bg-white/80 backdrop-blur-xl rounded-2xl shadow-xl shadow-purple-500/10 border border-white/50 animate-slide-in-right ${className}`}>
        {/* Header */}
        <div className="p-4 border-b border-purple-100/50">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-gradient-to-br from-purple-400 to-ai-400 rounded-xl">
                <Users className="w-5 h-5 text-white" />
              </div>
              <h3 className="font-semibold text-gray-900 dark:text-white">
                Participants
              </h3>
              {participants.length > 0 && (
                <span className="px-2 py-0.5 text-xs bg-gradient-to-r from-purple-100 to-ai-100 text-purple-700 rounded-full font-medium">
                  {participants.length}
                </span>
              )}
            </div>
            
            {/* Share button */}
            {isOwner && (
              <button
                onClick={handleShareThread}
                className="flex items-center gap-2 px-3 py-1.5 bg-primary text-white rounded-lg hover:bg-primary-dark transition-colors text-sm"
              >
                <Share2 className="w-4 h-4" />
                <span>Share</span>
              </button>
            )}
          </div>
        </div>
        
        {/* Participants list */}
        <div className="p-2">
          {loading ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
            </div>
          ) : participants.length === 0 ? (
            <div className="text-center py-8">
              <Users className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
              <p className="text-gray-500 dark:text-gray-400">
                No participants yet
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              {participants.map(renderParticipant)}
            </div>
          )}
        </div>
        
        {/* Invite hint */}
        {isOwner && participants.length === 1 && (
          <div className="p-4 border-t border-gray-200 dark:border-gray-700">
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Share this thread with your team to collaborate on AI responses
            </p>
          </div>
        )}
      </div>
      
      {/* Share Modal */}
      {showShareModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 max-w-md w-full mx-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                Share Thread
              </h3>
              <button
                onClick={() => setShowShareModal(false)}
                className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
              >
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>
            
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
              Anyone with this link can view and comment on this thread
            </p>
            
            <div className="flex gap-2">
              <input
                type="text"
                value={shareUrl}
                readOnly
                className="flex-1 px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-sm"
              />
              
              <button
                onClick={handleCopyUrl}
                className={`px-4 py-2 rounded-lg transition-colors flex items-center gap-2 ${
                  copied
                    ? "bg-green-500 text-white"
                    : "bg-primary text-white hover:bg-primary-dark"
                }`}
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}