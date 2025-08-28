/**
 * Default Collaboration Settings
 * Enterprise-grade configurable collaboration system
 * @module CollaborationDefaults
 */

const CollaborationModes = {
  DISABLED: 'disabled',
  BASIC: 'basic',
  STANDARD: 'standard',
  ENTERPRISE: 'enterprise',
  CUSTOM: 'custom'
};

const defaultSettings = {
  // Master enable/disable switch
  enabled: false,
  
  // Collaboration mode
  mode: CollaborationModes.DISABLED,
  
  // Real-time configuration
  realtime: {
    enabled: false,
    provider: 'socket.io',
    adapter: 'memory', // 'memory' | 'redis' | 'custom'
    redis: {
      host: process.env.REDIS_HOST || 'localhost',
      port: process.env.REDIS_PORT || 6379,
      password: process.env.REDIS_PASSWORD || '',
      db: process.env.REDIS_DB || 0
    },
    scaling: {
      enabled: false,
      maxConnectionsPerServer: 10000,
      stickySession: true,
      heartbeatInterval: 25000,
      heartbeatTimeout: 60000
    },
    reconnection: {
      enabled: true,
      maxAttempts: 5,
      delay: 1000,
      maxDelay: 5000,
      randomization: 0.5
    }
  },
  
  // Feature toggles
  features: {
    sharedThreads: {
      enabled: false,
      maxParticipantsPerThread: 50,
      allowGuestAccess: false,
      requireInvitation: true,
      autoJoinOnInvite: false,
      allowThreadTransfer: true,
      threadTypes: ['private', 'shared', 'public']
    },
    presence: {
      enabled: false,
      showOnlineStatus: true,
      showLastSeen: true,
      showActiveThread: false,
      updateInterval: 30000,
      inactivityTimeout: 300000,
      statusOptions: ['online', 'away', 'busy', 'offline']
    },
    typing: {
      enabled: false,
      timeout: 3000,
      showTypingUsers: true,
      maxTypingUsersShown: 3,
      debounceInterval: 500
    },
    mentions: {
      enabled: false,
      allowAll: false,
      allowThreadParticipants: true,
      allowWorkspaceMembers: false,
      notificationTypes: ['in-app'],
      mentionSymbol: '@',
      autoComplete: true
    },
    reactions: {
      enabled: false,
      defaultEmojis: ['👍', '❤️', '😊', '🎉', '🤔', '👀'],
      customEmojis: false,
      maxReactionsPerMessage: 10,
      maxReactionsPerUser: 1,
      animateReactions: true
    },
    readReceipts: {
      enabled: false,
      deliveryReceipts: false,
      readReceipts: false,
      typingReceipts: false,
      privacyMode: false // Hide read status from others
    },
    messageEditing: {
      enabled: false,
      timeLimit: 900000, // 15 minutes
      showEditHistory: false,
      allowDelete: false,
      trackChanges: true
    },
    fileSharing: {
      enabled: false,
      maxFileSize: 104857600, // 100MB
      maxFilesPerMessage: 10,
      allowedTypes: ['image/*', 'application/pdf', 'text/*'],
      virusScan: false,
      generateThumbnails: true
    },
    threading: {
      enabled: false,
      maxReplyDepth: 5,
      collapseLongThreads: true,
      showThreadPreview: true
    },
    search: {
      enabled: false,
      fullTextSearch: false,
      searchHistory: true,
      maxResults: 100,
      highlightResults: true
    }
  },
  
  // Permission configuration
  permissions: {
    threadCreation: {
      allowedRoles: ['admin', 'manager', 'user'],
      requireApproval: false,
      moderationQueue: false
    },
    threadInvitation: {
      allowedRoles: ['admin', 'manager', 'owner'],
      maxInvitesPerUser: 100,
      inviteExpiration: 604800000 // 7 days
    },
    threadModeration: {
      allowedRoles: ['admin', 'manager'],
      actions: ['pin', 'lock', 'archive', 'delete']
    },
    messageManagement: {
      editing: {
        allowedRoles: ['admin', 'manager', 'author'],
        timeLimit: 900000,
        showHistory: true
      },
      deletion: {
        allowedRoles: ['admin', 'manager', 'author'],
        softDelete: true,
        retentionPeriod: 2592000000 // 30 days
      }
    },
    userManagement: {
      kick: ['admin', 'manager', 'owner'],
      ban: ['admin', 'manager'],
      mute: ['admin', 'manager', 'owner'],
      promote: ['admin', 'owner']
    }
  },
  
  // Usage limits
  limits: {
    threads: {
      maxPerUser: 100,
      maxPerWorkspace: 1000,
      maxNameLength: 100,
      maxDescriptionLength: 500
    },
    messages: {
      maxPerMinute: 30,
      maxPerHour: 500,
      maxLength: 5000,
      maxMentions: 10,
      maxReactions: 20
    },
    participants: {
      maxPerThread: 50,
      maxPendingInvites: 20,
      maxBlockedUsers: 100
    },
    storage: {
      maxPerUser: 10737418240, // 10GB
      maxPerWorkspace: 107374182400, // 100GB
      maxFileSize: 104857600 // 100MB
    }
  },
  
  // Notification settings
  notifications: {
    enabled: false,
    channels: {
      inApp: {
        enabled: true,
        showDesktop: false,
        playSound: false,
        soundFile: 'default'
      },
      email: {
        enabled: false,
        provider: 'smtp', // 'smtp' | 'sendgrid' | 'aws-ses'
        templates: 'default',
        throttle: 300000, // 5 minutes
        batchDelay: 60000, // 1 minute
        fromAddress: process.env.EMAIL_FROM || 'noreply@futurix-native-llc.com'
      },
      push: {
        enabled: false,
        provider: 'firebase', // 'firebase' | 'onesignal' | 'custom'
        vapidKey: process.env.VAPID_KEY || '',
        showPreview: true
      },
      webhook: {
        enabled: false,
        endpoints: [],
        retryAttempts: 3,
        retryDelay: 5000,
        timeout: 30000,
        headers: {}
      },
      sms: {
        enabled: false,
        provider: 'twilio', // 'twilio' | 'aws-sns'
        fromNumber: process.env.SMS_FROM || '',
        rateLimit: 10 // per day per user
      }
    },
    preferences: {
      mentions: ['inApp', 'email', 'push'],
      replies: ['inApp', 'push'],
      threads: ['inApp'],
      reactions: ['inApp'],
      invitations: ['inApp', 'email'],
      digest: {
        enabled: false,
        frequency: 'daily', // 'daily' | 'weekly'
        time: '09:00'
      }
    }
  },
  
  // Audit and compliance
  audit: {
    enabled: false,
    logLevel: 'basic', // 'basic' | 'detailed' | 'verbose'
    retention: 90, // days
    storage: 'database', // 'database' | 'file' | 's3'
    encryption: false,
    events: [
      'thread.created',
      'thread.deleted',
      'user.invited',
      'user.joined',
      'user.removed',
      'message.sent',
      'message.edited',
      'message.deleted',
      'settings.changed',
      'permission.changed'
    ],
    compliance: {
      gdpr: false,
      hipaa: false,
      dataRetention: true,
      rightToForget: true,
      exportFormat: 'json' // 'json' | 'csv' | 'xml'
    }
  },
  
  // External integrations
  integrations: {
    slack: {
      enabled: false,
      appId: process.env.SLACK_APP_ID || '',
      clientId: process.env.SLACK_CLIENT_ID || '',
      clientSecret: process.env.SLACK_CLIENT_SECRET || '',
      webhookUrl: process.env.SLACK_WEBHOOK_URL || '',
      channelMapping: {},
      syncMessages: false,
      syncUsers: false
    },
    teams: {
      enabled: false,
      tenantId: process.env.TEAMS_TENANT_ID || '',
      clientId: process.env.TEAMS_CLIENT_ID || '',
      clientSecret: process.env.TEAMS_CLIENT_SECRET || '',
      channelMapping: {},
      syncMessages: false,
      syncUsers: false
    },
    discord: {
      enabled: false,
      botToken: process.env.DISCORD_BOT_TOKEN || '',
      clientId: process.env.DISCORD_CLIENT_ID || '',
      guildId: process.env.DISCORD_GUILD_ID || '',
      channelMapping: {},
      syncMessages: false,
      syncUsers: false
    },
    zapier: {
      enabled: false,
      apiKey: process.env.ZAPIER_API_KEY || '',
      triggers: [],
      actions: []
    },
    custom: {
      enabled: false,
      endpoints: [],
      authentication: 'bearer', // 'bearer' | 'basic' | 'apikey'
      headers: {}
    }
  },
  
  // Advanced settings
  advanced: {
    encryption: {
      enabled: false,
      algorithm: 'aes-256-gcm',
      keyRotation: false,
      rotationInterval: 2592000000 // 30 days
    },
    cache: {
      enabled: true,
      provider: 'memory', // 'memory' | 'redis'
      ttl: 300000, // 5 minutes
      maxSize: 1000,
      strategy: 'lru' // 'lru' | 'lfu' | 'fifo'
    },
    performance: {
      lazyLoading: true,
      pagination: {
        enabled: true,
        defaultSize: 50,
        maxSize: 200
      },
      virtualization: true,
      debouncing: true,
      throttling: true
    },
    security: {
      csrfProtection: true,
      xssProtection: true,
      contentFiltering: true,
      linkScanning: false,
      ipWhitelist: [],
      ipBlacklist: [],
      geoBlocking: {
        enabled: false,
        allowedCountries: [],
        blockedCountries: []
      }
    },
    experimental: {
      aiModeration: false,
      autoTranslation: false,
      voiceMessages: false,
      videoChat: false,
      screenSharing: false,
      codeCollaboration: false,
      virtualWhiteboard: false
    }
  }
};

/**
 * Get mode-specific preset configurations
 */
const modePresets = {
  [CollaborationModes.DISABLED]: {
    enabled: false
  },
  
  [CollaborationModes.BASIC]: {
    enabled: true,
    realtime: { enabled: false },
    features: {
      sharedThreads: { enabled: true },
      presence: { enabled: false },
      typing: { enabled: false },
      mentions: { enabled: false },
      reactions: { enabled: false },
      readReceipts: { enabled: false }
    }
  },
  
  [CollaborationModes.STANDARD]: {
    enabled: true,
    realtime: { enabled: true },
    features: {
      sharedThreads: { enabled: true },
      presence: { enabled: true },
      typing: { enabled: true },
      mentions: { enabled: true },
      reactions: { enabled: true },
      readReceipts: { enabled: false },
      messageEditing: { enabled: true }
    },
    notifications: {
      enabled: true,
      channels: {
        inApp: { enabled: true }
      }
    }
  },
  
  [CollaborationModes.ENTERPRISE]: {
    enabled: true,
    realtime: { 
      enabled: true,
      adapter: 'redis',
      scaling: { enabled: true }
    },
    features: {
      sharedThreads: { enabled: true, maxParticipantsPerThread: 100 },
      presence: { enabled: true },
      typing: { enabled: true },
      mentions: { enabled: true },
      reactions: { enabled: true },
      readReceipts: { enabled: true },
      messageEditing: { enabled: true },
      fileSharing: { enabled: true },
      threading: { enabled: true },
      search: { enabled: true }
    },
    notifications: {
      enabled: true,
      channels: {
        inApp: { enabled: true },
        email: { enabled: true },
        push: { enabled: true }
      }
    },
    audit: {
      enabled: true,
      logLevel: 'detailed'
    }
  }
};

/**
 * Apply mode preset to base configuration
 */
function applyModePreset(mode, customSettings = {}) {
  const preset = modePresets[mode] || {};
  return deepMerge(defaultSettings, preset, customSettings);
}

/**
 * Deep merge utility function
 */
function deepMerge(...objects) {
  const result = {};
  
  for (const obj of objects) {
    for (const key in obj) {
      if (obj.hasOwnProperty(key)) {
        if (typeof obj[key] === 'object' && obj[key] !== null && !Array.isArray(obj[key])) {
          result[key] = deepMerge(result[key] || {}, obj[key]);
        } else {
          result[key] = obj[key];
        }
      }
    }
  }
  
  return result;
}

module.exports = {
  defaultSettings,
  modePresets,
  applyModePreset,
  CollaborationModes
};