import React, { useEffect, useState } from "react";
import { default as WorkspaceChatContainer } from "@/components/WorkspaceChat";
import Sidebar from "@/components/Sidebar";
import { useParams } from "react-router-dom";
import Workspace from "@/models/workspace";
import PasswordModal, { usePasswordModal } from "@/components/Modals/Password";
import { isMobile } from "react-device-detect";
import { FullScreenLoader } from "@/components/Preloader";

export default function WorkspaceChat() {
  const { loading, requiresAuth, mode } = usePasswordModal();

  if (loading) return <FullScreenLoader />;
  if (requiresAuth !== false) {
    return <>{requiresAuth !== null && <PasswordModal mode={mode} />}</>;
  }

  return <ShowWorkspaceChat />;
}

function ShowWorkspaceChat() {
  const { slug } = useParams();
  const [workspace, setWorkspace] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function getWorkspace() {
      if (!slug) return;
      const _workspace = await Workspace.bySlug(slug);
      if (!_workspace) {
        setLoading(false);
        return;
      }
      const suggestedMessages = await Workspace.getSuggestedMessages(slug);
      const pfpUrl = await Workspace.fetchPfp(slug);
      setWorkspace({
        ..._workspace,
        suggestedMessages,
        pfpUrl,
      });
      setLoading(false);
    }
    getWorkspace();
  }, []);

  return (
    <>
      <div className="w-screen h-screen overflow-hidden bg-gradient-to-br from-purple-50 via-white to-ai-50 flex relative">
        {/* Animated gradient background */}
        <div className="absolute inset-0 opacity-30">
          <div className="absolute top-0 left-1/4 w-96 h-96 bg-purple-300 rounded-full blur-3xl animate-float" />
          <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-ai-300 rounded-full blur-3xl animate-float" style={{ animationDelay: '2s' }} />
        </div>
        
        {/* Glass morphism sidebar for desktop */}
        {!isMobile && (
          <div className="relative z-10">
            <div className="absolute inset-0 bg-white/60 backdrop-blur-xl" />
            <Sidebar />
          </div>
        )}
        
        {/* Main chat with glass effect */}
        <div className="flex-1 relative z-10">
          <WorkspaceChatContainer loading={loading} workspace={workspace} />
        </div>
        
        {/* Mobile bottom navigation */}
        {isMobile && (
          <div className="fixed bottom-0 left-0 right-0 bg-white/80 backdrop-blur-xl border-t border-purple-100 z-50">
            <div className="grid grid-cols-4 gap-1 p-2">
              <button className="p-3 rounded-xl hover:bg-purple-50 transition-all">
                <span className="text-2xl">💬</span>
              </button>
              <button className="p-3 rounded-xl hover:bg-purple-50 transition-all">
                <span className="text-2xl">🤖</span>
              </button>
              <button className="p-3 rounded-xl hover:bg-purple-50 transition-all">
                <span className="text-2xl">📚</span>
              </button>
              <button className="p-3 rounded-xl hover:bg-purple-50 transition-all">
                <span className="text-2xl">⚙️</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
