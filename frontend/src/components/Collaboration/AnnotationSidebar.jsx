import React, { useState, useEffect, useRef } from "react";
import { MessageCircle, AlertTriangle, CheckCircle, Info, Send, X, Users } from "react-feather";
import { formatDistanceToNow } from "date-fns";
import { useUser } from "@/hooks/useUser";
import { toast } from "react-toastify";

/**
 * Annotation Sidebar Component
 * Displays and manages annotations/comments on AI messages
 */
export default function AnnotationSidebar({ 
  message, 
  threadId,
  isShared,
  onClose 
}) {
  const { user } = useUser();
  const [annotations, setAnnotations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newAnnotation, setNewAnnotation] = useState("");
  const [annotationType, setAnnotationType] = useState("comment");
  const [sending, setSending] = useState(false);
  const inputRef = useRef(null);
  const pollInterval = useRef(null);

  // Annotation types with styles
  const annotationTypes = {
    comment: { 
      icon: MessageCircle, 
      color: "blue", 
      label: "Comment",
      bgColor: "bg-blue-50 dark:bg-blue-900/20",
      borderColor: "border-blue-200 dark:border-blue-800"
    },
    correction: { 
      icon: AlertTriangle, 
      color: "yellow", 
      label: "Correction",
      bgColor: "bg-yellow-50 dark:bg-yellow-900/20",
      borderColor: "border-yellow-200 dark:border-yellow-800"
    },
    decision: { 
      icon: CheckCircle, 
      color: "green", 
      label: "Decision",
      bgColor: "bg-green-50 dark:bg-green-900/20",
      borderColor: "border-green-200 dark:border-green-800"
    },
    warning: { 
      icon: Info, 
      color: "red", 
      label: "Warning",
      bgColor: "bg-red-50 dark:bg-red-900/20",
      borderColor: "border-red-200 dark:border-red-800"
    }
  };

  // Fetch annotations
  const fetchAnnotations = async () => {
    try {
      const response = await fetch(`/api/message/${message.id}/annotations`);
      if (response.ok) {
        const data = await response.json();
        setAnnotations(data.annotations || []);
      }
    } catch (error) {
      console.error("Failed to fetch annotations:", error);
    } finally {
      setLoading(false);
    }
  };

  // Poll for new annotations (if thread is shared)
  useEffect(() => {
    fetchAnnotations();
    
    if (isShared) {
      // Poll every 5 seconds for new annotations
      pollInterval.current = setInterval(fetchAnnotations, 5000);
    }
    
    return () => {
      if (pollInterval.current) {
        clearInterval(pollInterval.current);
      }
    };
  }, [message.id, isShared]);

  // Add new annotation
  const handleAddAnnotation = async (e) => {
    e.preventDefault();
    
    if (!newAnnotation.trim() || sending) return;
    
    setSending(true);
    
    try {
      const response = await fetch(`/api/message/${message.id}/annotate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("futurix_native_llc_authToken")}`
        },
        body: JSON.stringify({
          annotation: newAnnotation.trim(),
          type: annotationType
        })
      });
      
      if (response.ok) {
        const data = await response.json();
        setAnnotations([...annotations, data.annotation]);
        setNewAnnotation("");
        toast.success("Annotation added");
        
        // Emit Socket.IO event if available
        if (window.socket?.connected) {
          window.socket.emit("annotation-added", {
            threadId,
            messageId: message.id,
            annotation: data.annotation
          });
        }
      } else {
        toast.error("Failed to add annotation");
      }
    } catch (error) {
      console.error("Failed to add annotation:", error);
      toast.error("Failed to add annotation");
    } finally {
      setSending(false);
    }
  };

  // Delete annotation
  const handleDeleteAnnotation = async (annotationId) => {
    if (!window.confirm("Delete this annotation?")) return;
    
    try {
      const response = await fetch(`/api/annotation/${annotationId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("futurix_native_llc_authToken")}`
        }
      });
      
      if (response.ok) {
        setAnnotations(annotations.filter(a => a.id !== annotationId));
        toast.success("Annotation deleted");
      } else {
        toast.error("Failed to delete annotation");
      }
    } catch (error) {
      console.error("Failed to delete annotation:", error);
      toast.error("Failed to delete annotation");
    }
  };

  // Render annotation
  const renderAnnotation = (annotation) => {
    const type = annotationTypes[annotation.type] || annotationTypes.comment;
    const Icon = type.icon;
    const isOwner = annotation.user_id === user?.id;
    
    return (
      <div
        key={annotation.id}
        className={`p-3 rounded-lg border ${type.bgColor} ${type.borderColor} group`}
      >
        <div className="flex items-start justify-between mb-2">
          <div className="flex items-center gap-2">
            <Icon className={`w-4 h-4 text-${type.color}-600`} />
            <span className="font-medium text-sm text-gray-900 dark:text-gray-100">
              {annotation.user?.username || "Unknown User"}
            </span>
            <span className="text-xs text-gray-500 dark:text-gray-400">
              {formatDistanceToNow(new Date(annotation.created_at), { addSuffix: true })}
            </span>
          </div>
          
          {isOwner && (
            <button
              onClick={() => handleDeleteAnnotation(annotation.id)}
              className="opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:bg-gray-200 dark:hover:bg-gray-700 rounded"
            >
              <X className="w-3 h-3 text-gray-500" />
            </button>
          )}
        </div>
        
        <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
          {annotation.annotation}
        </p>
      </div>
    );
  };

  return (
    <div className="w-96 h-full bg-white dark:bg-gray-800 border-l border-gray-200 dark:border-gray-700 flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MessageCircle className="w-5 h-5 text-gray-600 dark:text-gray-400" />
            <h3 className="font-semibold text-gray-900 dark:text-white">
              Annotations
            </h3>
            {annotations.length > 0 && (
              <span className="px-2 py-0.5 text-xs bg-gray-100 dark:bg-gray-700 rounded-full">
                {annotations.length}
              </span>
            )}
          </div>
          
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>
        
        {/* AI Message Preview */}
        <div className="mt-3 p-2 bg-gray-50 dark:bg-gray-900 rounded text-xs text-gray-600 dark:text-gray-400 truncate">
          {message.response?.substring(0, 100)}...
        </div>
      </div>
      
      {/* Annotations List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {loading ? (
          <div className="text-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          </div>
        ) : annotations.length === 0 ? (
          <div className="text-center py-8">
            <MessageCircle className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
            <p className="text-gray-500 dark:text-gray-400">
              No annotations yet
            </p>
            <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">
              Add the first annotation below
            </p>
          </div>
        ) : (
          annotations.map(renderAnnotation)
        )}
      </div>
      
      {/* Add Annotation Form */}
      <div className="p-4 border-t border-gray-200 dark:border-gray-700">
        {/* Type Selector */}
        <div className="flex gap-1 mb-3">
          {Object.entries(annotationTypes).map(([key, type]) => {
            const Icon = type.icon;
            return (
              <button
                key={key}
                onClick={() => setAnnotationType(key)}
                className={`flex items-center gap-1 px-2 py-1 rounded text-xs transition-colors ${
                  annotationType === key
                    ? `${type.bgColor} border ${type.borderColor}`
                    : "hover:bg-gray-100 dark:hover:bg-gray-700"
                }`}
              >
                <Icon className="w-3 h-3" />
                <span>{type.label}</span>
              </button>
            );
          })}
        </div>
        
        {/* Input Form */}
        <form onSubmit={handleAddAnnotation} className="flex gap-2">
          <input
            ref={inputRef}
            type="text"
            value={newAnnotation}
            onChange={(e) => setNewAnnotation(e.target.value)}
            placeholder="Add annotation..."
            className="flex-1 px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            disabled={sending}
          />
          
          <button
            type="submit"
            disabled={!newAnnotation.trim() || sending}
            className={`p-2 rounded-lg transition-colors ${
              newAnnotation.trim() && !sending
                ? "bg-primary text-white hover:bg-primary-dark"
                : "bg-gray-100 dark:bg-gray-700 text-gray-400 cursor-not-allowed"
            }`}
          >
            {sending ? (
              <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent" />
            ) : (
              <Send className="w-5 h-5" />
            )}
          </button>
        </form>
        
        {/* Participant Count (if shared) */}
        {isShared && (
          <div className="mt-3 pt-3 border-t border-gray-200 dark:border-gray-700">
            <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
              <div className="flex items-center gap-1">
                <Users className="w-3 h-3" />
                <span>Thread participants can see annotations</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}