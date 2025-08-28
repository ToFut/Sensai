import React, { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import Admin from "@/models/admin";
import System from "@/models/system";
import { 
  Users, 
  Settings, 
  Shield, 
  Bell, 
  Zap, 
  Globe, 
  Activity,
  Lock,
  Eye,
  MessageCircle,
  Share2,
  UserPlus,
  Hash,
  Smile,
  CheckCircle,
  Edit3,
  Upload,
  Search,
  Layers,
  Database,
  AlertTriangle,
  Info
} from "react-feather";
import { toast } from "react-toastify";

/**
 * Enterprise Collaboration Settings Panel
 * High-level configuration interface for collaboration features
 */
export default function CollaborationSettings() {
  const { t } = useTranslation();
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState("general");
  const [hasChanges, setHasChanges] = useState(false);

  // Collaboration modes
  const COLLABORATION_MODES = {
    disabled: { 
      label: "Disabled", 
      description: "No collaboration features", 
      icon: "🚫",
      color: "gray"
    },
    basic: { 
      label: "Basic", 
      description: "View-only shared threads", 
      icon: "📖",
      color: "blue"
    },
    standard: { 
      label: "Standard", 
      description: "Full chat collaboration", 
      icon: "💬",
      color: "green"
    },
    enterprise: { 
      label: "Enterprise", 
      description: "Advanced features with audit", 
      icon: "🏢",
      color: "purple"
    },
    custom: { 
      label: "Custom", 
      description: "Fully customizable configuration", 
      icon: "⚙️",
      color: "orange"
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      setLoading(true);
      const response = await Admin.getCollaborationSettings();
      setSettings(response.settings || getDefaultSettings());
    } catch (error) {
      console.error("Failed to load collaboration settings:", error);
      toast.error("Failed to load settings");
      setSettings(getDefaultSettings());
    } finally {
      setLoading(false);
    }
  };

  const getDefaultSettings = () => ({
    enabled: false,
    mode: "disabled",
    realtime: {
      enabled: false,
      adapter: "memory",
      scaling: { enabled: false }
    },
    features: {},
    permissions: {},
    limits: {},
    notifications: { enabled: false },
    audit: { enabled: false },
    integrations: {}
  });

  const handleSettingChange = (path, value) => {
    const newSettings = { ...settings };
    const keys = path.split('.');
    let current = newSettings;
    
    for (let i = 0; i < keys.length - 1; i++) {
      if (!current[keys[i]]) current[keys[i]] = {};
      current = current[keys[i]];
    }
    
    current[keys[keys.length - 1]] = value;
    setSettings(newSettings);
    setHasChanges(true);
  };

  const handleModeChange = (mode) => {
    if (mode === settings.mode) return;
    
    const confirmation = window.confirm(
      `Switching to ${COLLABORATION_MODES[mode].label} mode will apply preset configurations. Continue?`
    );
    
    if (confirmation) {
      handleSettingChange('mode', mode);
      
      // Apply mode presets
      if (mode !== 'custom') {
        applyModePresets(mode);
      }
    }
  };

  const applyModePresets = (mode) => {
    // This would fetch and apply mode-specific presets
    toast.info(`Applied ${COLLABORATION_MODES[mode].label} mode presets`);
  };

  const saveSettings = async () => {
    try {
      setSaving(true);
      await Admin.updateCollaborationSettings(settings);
      toast.success("Collaboration settings saved successfully");
      setHasChanges(false);
    } catch (error) {
      console.error("Failed to save settings:", error);
      toast.error("Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  const resetSettings = () => {
    if (window.confirm("Reset all collaboration settings to defaults?")) {
      setSettings(getDefaultSettings());
      setHasChanges(true);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  const tabs = [
    { id: "general", label: "General", icon: Settings },
    { id: "features", label: "Features", icon: Layers },
    { id: "permissions", label: "Permissions", icon: Shield },
    { id: "notifications", label: "Notifications", icon: Bell },
    { id: "realtime", label: "Real-time", icon: Zap },
    { id: "integrations", label: "Integrations", icon: Globe },
    { id: "limits", label: "Limits & Quotas", icon: Activity },
    { id: "audit", label: "Audit & Compliance", icon: Lock },
    { id: "advanced", label: "Advanced", icon: Database }
  ];

  return (
    <div className="w-full h-full p-6 bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
              <Users className="w-8 h-8" />
              Collaboration Settings
            </h1>
            <p className="text-gray-600 dark:text-gray-400 mt-2">
              Configure enterprise-grade collaboration features for your workspace
            </p>
          </div>
          
          <div className="flex gap-3">
            <button
              onClick={resetSettings}
              className="px-4 py-2 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
            >
              Reset to Defaults
            </button>
            <button
              onClick={saveSettings}
              disabled={!hasChanges || saving}
              className={`px-6 py-2 rounded-lg font-medium transition-colors ${
                hasChanges && !saving
                  ? 'bg-blue-600 text-white hover:bg-blue-700'
                  : 'bg-gray-300 text-gray-500 cursor-not-allowed'
              }`}
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>

        {/* Master Enable Toggle */}
        <div className="bg-white dark:bg-gray-800 rounded-lg p-4 flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-4">
            <div className={`p-3 rounded-lg ${settings.enabled ? 'bg-green-100 dark:bg-green-900' : 'bg-gray-100 dark:bg-gray-700'}`}>
              <Users className={`w-6 h-6 ${settings.enabled ? 'text-green-600 dark:text-green-400' : 'text-gray-600 dark:text-gray-400'}`} />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                Collaboration System
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                {settings.enabled ? 'Collaboration features are active' : 'Collaboration features are disabled'}
              </p>
            </div>
          </div>
          
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={settings.enabled}
              onChange={(e) => handleSettingChange('enabled', e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-14 h-7 bg-gray-300 peer-focus:outline-none rounded-full peer dark:bg-gray-600 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-green-600"></div>
          </label>
        </div>
      </div>

      {/* Collaboration Mode Selector */}
      {settings.enabled && (
        <div className="mb-8">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
            Collaboration Mode
          </h2>
          <div className="grid grid-cols-5 gap-4">
            {Object.entries(COLLABORATION_MODES).map(([key, mode]) => (
              <button
                key={key}
                onClick={() => handleModeChange(key)}
                className={`p-4 rounded-lg border-2 transition-all ${
                  settings.mode === key
                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                    : 'border-gray-300 dark:border-gray-600 hover:border-gray-400 dark:hover:border-gray-500'
                }`}
              >
                <div className="text-3xl mb-2">{mode.icon}</div>
                <div className="font-semibold text-gray-900 dark:text-white">
                  {mode.label}
                </div>
                <div className="text-xs text-gray-600 dark:text-gray-400 mt-1">
                  {mode.description}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Settings Tabs */}
      {settings.enabled && (
        <div className="flex gap-8">
          {/* Sidebar Navigation */}
          <div className="w-64 flex-shrink-0">
            <nav className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-2">
              {tabs.map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                    activeTab === tab.id
                      ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400'
                      : 'hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300'
                  }`}
                >
                  <tab.icon className="w-5 h-5" />
                  <span className="font-medium">{tab.label}</span>
                </button>
              ))}
            </nav>
          </div>

          {/* Settings Content */}
          <div className="flex-1">
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6">
              {/* General Settings Tab */}
              {activeTab === "general" && (
                <GeneralSettingsTab settings={settings} onChange={handleSettingChange} />
              )}

              {/* Features Tab */}
              {activeTab === "features" && (
                <FeaturesTab settings={settings} onChange={handleSettingChange} />
              )}

              {/* Permissions Tab */}
              {activeTab === "permissions" && (
                <PermissionsTab settings={settings} onChange={handleSettingChange} />
              )}

              {/* Notifications Tab */}
              {activeTab === "notifications" && (
                <NotificationsTab settings={settings} onChange={handleSettingChange} />
              )}

              {/* Real-time Tab */}
              {activeTab === "realtime" && (
                <RealtimeTab settings={settings} onChange={handleSettingChange} />
              )}

              {/* Integrations Tab */}
              {activeTab === "integrations" && (
                <IntegrationsTab settings={settings} onChange={handleSettingChange} />
              )}

              {/* Limits Tab */}
              {activeTab === "limits" && (
                <LimitsTab settings={settings} onChange={handleSettingChange} />
              )}

              {/* Audit Tab */}
              {activeTab === "audit" && (
                <AuditTab settings={settings} onChange={handleSettingChange} />
              )}

              {/* Advanced Tab */}
              {activeTab === "advanced" && (
                <AdvancedTab settings={settings} onChange={handleSettingChange} />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Individual Tab Components

function GeneralSettingsTab({ settings, onChange }) {
  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">
        General Settings
      </h2>
      
      <div className="space-y-6">
        {/* Thread Settings */}
        <div className="border rounded-lg p-4 dark:border-gray-700">
          <h3 className="font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
            <MessageCircle className="w-5 h-5" />
            Thread Configuration
          </h3>
          
          <div className="space-y-4">
            <ToggleSetting
              label="Enable Shared Threads"
              description="Allow users to create and participate in shared conversation threads"
              checked={settings.features?.sharedThreads?.enabled || false}
              onChange={(value) => onChange('features.sharedThreads.enabled', value)}
            />
            
            <NumberSetting
              label="Max Participants per Thread"
              description="Maximum number of users that can join a single thread"
              value={settings.features?.sharedThreads?.maxParticipantsPerThread || 50}
              onChange={(value) => onChange('features.sharedThreads.maxParticipantsPerThread', value)}
              min={2}
              max={500}
            />
            
            <ToggleSetting
              label="Require Invitation"
              description="Users must be invited to join threads"
              checked={settings.features?.sharedThreads?.requireInvitation || false}
              onChange={(value) => onChange('features.sharedThreads.requireInvitation', value)}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function FeaturesTab({ settings, onChange }) {
  const features = [
    {
      id: 'presence',
      icon: Eye,
      title: 'Presence Detection',
      description: 'Show online status and activity indicators'
    },
    {
      id: 'typing',
      icon: Edit3,
      title: 'Typing Indicators',
      description: 'Show when users are typing messages'
    },
    {
      id: 'mentions',
      icon: Hash,
      title: '@Mentions',
      description: 'Allow users to mention and notify others'
    },
    {
      id: 'reactions',
      icon: Smile,
      title: 'Message Reactions',
      description: 'Add emoji reactions to messages'
    },
    {
      id: 'readReceipts',
      icon: CheckCircle,
      title: 'Read Receipts',
      description: 'Show when messages have been read'
    },
    {
      id: 'fileSharing',
      icon: Upload,
      title: 'File Sharing',
      description: 'Share files and media in conversations'
    },
    {
      id: 'search',
      icon: Search,
      title: 'Message Search',
      description: 'Search through conversation history'
    }
  ];

  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">
        Collaboration Features
      </h2>
      
      <div className="grid grid-cols-2 gap-4">
        {features.map(feature => (
          <div key={feature.id} className="border rounded-lg p-4 dark:border-gray-700">
            <div className="flex items-start justify-between">
              <div className="flex items-start gap-3">
                <div className="p-2 bg-blue-100 dark:bg-blue-900/20 rounded-lg">
                  <feature.icon className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <h4 className="font-semibold text-gray-900 dark:text-white">
                    {feature.title}
                  </h4>
                  <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                    {feature.description}
                  </p>
                </div>
              </div>
              
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.features?.[feature.id]?.enabled || false}
                  onChange={(e) => onChange(`features.${feature.id}.enabled`, e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-gray-300 peer-focus:outline-none rounded-full peer dark:bg-gray-600 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
              </label>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Helper Components

function ToggleSetting({ label, description, checked, onChange }) {
  return (
    <div className="flex items-center justify-between">
      <div>
        <div className="font-medium text-gray-900 dark:text-white">{label}</div>
        <div className="text-sm text-gray-600 dark:text-gray-400">{description}</div>
      </div>
      <label className="relative inline-flex items-center cursor-pointer">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="sr-only peer"
        />
        <div className="w-11 h-6 bg-gray-300 peer-focus:outline-none rounded-full peer dark:bg-gray-600 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
      </label>
    </div>
  );
}

function NumberSetting({ label, description, value, onChange, min, max }) {
  return (
    <div className="flex items-center justify-between">
      <div>
        <div className="font-medium text-gray-900 dark:text-white">{label}</div>
        <div className="text-sm text-gray-600 dark:text-gray-400">{description}</div>
      </div>
      <input
        type="number"
        value={value}
        onChange={(e) => onChange(parseInt(e.target.value))}
        min={min}
        max={max}
        className="w-24 px-3 py-1 border rounded-lg dark:border-gray-600 dark:bg-gray-700 text-gray-900 dark:text-white"
      />
    </div>
  );
}

// Stub implementations for other tabs
function PermissionsTab({ settings, onChange }) {
  return <div>Permissions configuration...</div>;
}

function NotificationsTab({ settings, onChange }) {
  return <div>Notifications configuration...</div>;
}

function RealtimeTab({ settings, onChange }) {
  return <div>Real-time configuration...</div>;
}

function IntegrationsTab({ settings, onChange }) {
  return <div>Integrations configuration...</div>;
}

function LimitsTab({ settings, onChange }) {
  return <div>Limits and quotas configuration...</div>;
}

function AuditTab({ settings, onChange }) {
  return <div>Audit and compliance configuration...</div>;
}

function AdvancedTab({ settings, onChange }) {
  return <div>Advanced settings...</div>;
}