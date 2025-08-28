# 🎯 AI-Moderated Collaboration: Complete Implementation Roadmap

## Vision Architecture
```
┌─────────────────────────────────────────────────────────┐
│                    MCP Tools Layer                        │
│  (Calendar, Email, GitHub, Slack, Database Queries)      │
└────────────────────┬───────────────────────────────────┘
                     │ Triggers & Data
┌────────────────────▼───────────────────────────────────┐
│              AI Moderator Brain                         │
│  • Analyzes MCP data for collaboration needs           │
│  • Detects when team discussion needed                 │
│  • Facilitates productive conversations                │
└────────────────────┬───────────────────────────────────┘
                     │ Actions
┌────────────────────▼───────────────────────────────────┐
│          Collaborative Thread System                    │
│  • Workspace-level threads (no owner)                  │
│  • Equal participants                                  │
│  • Real-time messaging                                 │
└─────────────────────────────────────────────────────────┘
```

## 📋 Phase 1: Foundation (Week 1)
**Goal:** Transform threads from user-owned to workspace-collaborative

### Step 1.1: Database Schema Changes
```sql
-- Add collaboration support to existing threads
ALTER TABLE workspace_threads
ADD COLUMN thread_type ENUM('personal', 'collaborative') DEFAULT 'personal',
ADD COLUMN ai_role ENUM('assistant', 'moderator') DEFAULT 'assistant',
ADD COLUMN created_by_ai BOOLEAN DEFAULT FALSE,
ADD COLUMN collaboration_config JSON;

-- Create participants table (many-to-many)
CREATE TABLE collaborative_participants (
  id SERIAL PRIMARY KEY,
  thread_id INT REFERENCES workspace_threads(id),
  user_id INT REFERENCES users(id),
  joined_at TIMESTAMP DEFAULT NOW(),
  last_seen TIMESTAMP,
  is_active BOOLEAN DEFAULT TRUE,
  UNIQUE KEY (thread_id, user_id)
);

-- AI moderation metadata
CREATE TABLE ai_moderation_state (
  thread_id INT PRIMARY KEY REFERENCES workspace_threads(id),
  current_phase ENUM('discovery', 'discussion', 'synthesis', 'decision', 'action'),
  consensus_level FLOAT DEFAULT 0,
  next_facilitation_at TIMESTAMP,
  context JSON,
  created_at TIMESTAMP DEFAULT NOW()
);

-- MCP trigger events
CREATE TABLE mcp_triggers (
  id SERIAL PRIMARY KEY,
  source VARCHAR(50), -- 'calendar', 'github', 'slack', 'database'
  event_type VARCHAR(100),
  event_data JSON,
  processed BOOLEAN DEFAULT FALSE,
  thread_created INT REFERENCES workspace_threads(id),
  created_at TIMESTAMP DEFAULT NOW()
);
```

### Step 1.2: Update Thread Model
```javascript
// server/models/collaborativeThread.js
const CollaborativeThread = {
  // Create collaborative thread (no owner!)
  createCollaborative: async function(workspace, config = {}) {
    const thread = await prisma.workspace_threads.create({
      data: {
        workspace_id: workspace.id,
        thread_type: 'collaborative',
        ai_role: 'moderator',
        created_by_ai: config.ai_initiated || false,
        name: config.name || 'Team Discussion',
        slug: uuidv4(),
        collaboration_config: {
          max_participants: config.max_participants || 10,
          decision_type: config.decision_type || 'consensus',
          time_boxed: config.time_limit || null,
          mcp_tools_enabled: config.mcp_tools || []
        }
      }
    });
    
    // Initialize AI moderation state
    await prisma.ai_moderation_state.create({
      data: {
        thread_id: thread.id,
        current_phase: 'discovery',
        context: { topic: config.topic }
      }
    });
    
    return thread;
  },
  
  // Add participants (all equal!)
  addParticipants: async function(threadId, userIds) {
    const participants = await prisma.$transaction(
      userIds.map(userId => 
        prisma.collaborative_participants.create({
          data: {
            thread_id: threadId,
            user_id: userId,
            is_active: true
          }
        })
      )
    );
    
    return participants;
  }
};
```

## 📋 Phase 2: AI Moderator Brain (Week 2)
**Goal:** Implement AI that actively facilitates discussions

### Step 2.1: Core AI Moderator Service
```javascript
// server/services/AIModerator.js
class AIModerator {
  constructor() {
    this.phases = {
      DISCOVERY: 'discovery',
      DISCUSSION: 'discussion', 
      SYNTHESIS: 'synthesis',
      DECISION: 'decision',
      ACTION: 'action'
    };
  }
  
  // Main processing engine
  async processThreadActivity(threadId, newMessage = null) {
    const thread = await this.getThreadWithContext(threadId);
    const state = await this.getModeration State(threadId);
    const participants = await this.getParticipants(threadId);
    
    // Analyze current situation
    const analysis = await this.analyzeDiscussion(thread, state, participants);
    
    // Determine AI action
    const action = await this.determineAction(analysis);
    
    // Execute action
    if (action.type !== 'wait') {
      await this.executeAction(threadId, action);
    }
    
    return action;
  }
  
  // Analyze discussion state
  async analyzeDiscussion(thread, state, participants) {
    const recentMessages = thread.messages.slice(-10);
    
    // Use LLM to analyze
    const prompt = `
      Analyze this team discussion:
      Topic: ${state.context.topic}
      Phase: ${state.current_phase}
      Recent messages: ${JSON.stringify(recentMessages)}
      Participants: ${participants.map(p => p.name).join(', ')}
      
      Determine:
      1. Is the discussion productive?
      2. Has anyone been quiet too long?
      3. Are there unresolved conflicts?
      4. Is consensus emerging?
      5. What phase should we be in?
      6. What facilitation is needed?
    `;
    
    const analysis = await this.llm.analyze(prompt);
    
    return {
      ...analysis,
      quietParticipants: this.findQuietParticipants(participants, recentMessages),
      consensusLevel: this.calculateConsensus(recentMessages),
      shouldTransition: state.current_phase !== analysis.recommended_phase
    };
  }
  
  // Determine what action AI should take
  async determineAction(analysis) {
    // Priority order of actions
    
    if (analysis.hasConflict) {
      return {
        type: 'mediate',
        message: await this.generateMediation(analysis)
      };
    }
    
    if (analysis.quietParticipants.length > 0) {
      return {
        type: 'invite_participation',
        message: await this.inviteQuietUser(analysis.quietParticipants[0])
      };
    }
    
    if (analysis.shouldTransition) {
      return {
        type: 'transition_phase',
        message: await this.transitionPhase(analysis)
      };
    }
    
    if (analysis.needsClarification) {
      return {
        type: 'clarify',
        message: await this.askClarification(analysis)
      };
    }
    
    if (analysis.consensusLevel > 0.8) {
      return {
        type: 'drive_decision',
        message: await this.proposeDecision(analysis)
      };
    }
    
    // No action needed right now
    return { type: 'wait' };
  }
  
  // Execute the determined action
  async executeAction(threadId, action) {
    // Save AI message
    await WorkspaceChats.create({
      workspaceId: thread.workspace_id,
      thread_id: threadId,
      sender_type: 'ai_moderator',
      response: action.message,
      metadata: {
        action_type: action.type,
        phase: state.current_phase
      }
    });
    
    // Broadcast to participants
    this.broadcastToThread(threadId, {
      type: 'ai_facilitation',
      message: action.message,
      action: action.type
    });
    
    // Update moderation state
    await this.updateModerationState(threadId, action);
  }
}
```

### Step 2.2: Facilitation Templates
```javascript
// server/services/facilitation/templates.js
const FacilitationTemplates = {
  // Starting discussions
  kickoff: {
    discovery: "Let's explore this together. {participant1}, could you share your initial thoughts on {topic}?",
    problem_solving: "We need to solve {problem}. {participant1}, what do you see as the main challenge here?",
    planning: "Time to plan {project}. Let's start with the end goal. {participant1}, what does success look like?"
  },
  
  // Drawing out quiet participants  
  invite_participation: {
    gentle: "@{user}, you have experience with this. What's your perspective?",
    direct: "@{user}, we haven't heard from you yet. What are your thoughts?",
    expertise: "@{user}, given your background in {area}, how do you see this?"
  },
  
  // Building consensus
  synthesis: {
    summary: "Let me summarize what I'm hearing:\n{points}\nHave I captured this correctly?",
    alignment: "I see agreement on:\n{agreements}\nWe still need to resolve:\n{disagreements}",
    proposal: "Based on our discussion, I propose:\n{proposal}\nWhat does everyone think?"
  },
  
  // Driving decisions
  decision: {
    options: "We have {count} options:\n{options}\nLet's do a quick round - {participant1}, which do you prefer?",
    deadline: "We need to decide by {time}. Given the constraints, I recommend {option}. Any objections?",
    vote: "Time to decide. Please vote:\n{options}\n(Reply with the number)"
  },
  
  // Managing conflict
  mediation: {
    acknowledge: "I see two valid perspectives here. {user1} emphasizes {point1}, while {user2} focuses on {point2}.",
    reframe: "Both points are important. How might we address {concern1} while also ensuring {concern2}?",
    common_ground: "You both agree that {common}. Let's build from there."
  }
};
```

## 📋 Phase 3: MCP Integration (Week 3)
**Goal:** AI triggers discussions based on external tools

### Step 3.1: MCP Monitor Service
```javascript
// server/services/MCPMonitor.js
class MCPMonitor {
  constructor() {
    this.monitors = new Map();
    this.setupMonitors();
  }
  
  setupMonitors() {
    // Calendar monitor
    this.monitors.set('calendar', {
      check: async () => {
        const upcomingMeetings = await this.mcp.calendar.getUpcoming(7); // Next 7 days
        
        for (const meeting of upcomingMeetings) {
          if (meeting.requiresPrep && !meeting.prepThreadCreated) {
            await this.triggerCollaboration({
              source: 'calendar',
              event: 'meeting_prep_needed',
              data: meeting,
              action: 'create_prep_thread'
            });
          }
        }
      },
      interval: 3600000 // Check hourly
    });
    
    // GitHub monitor
    this.monitors.set('github', {
      check: async () => {
        const prs = await this.mcp.github.getPullRequests();
        
        for (const pr of prs) {
          if (pr.conflicting_reviews && !pr.discussionThreadCreated) {
            await this.triggerCollaboration({
              source: 'github',
              event: 'pr_conflict',
              data: pr,
              action: 'create_review_thread'
            });
          }
        }
      },
      interval: 1800000 // Every 30 min
    });
    
    // Slack monitor
    this.monitors.set('slack', {
      check: async () => {
        const messages = await this.mcp.slack.getImportantMessages();
        
        for (const msg of messages) {
          if (msg.needs_team_input && !msg.threadCreated) {
            await this.triggerCollaboration({
              source: 'slack',
              event: 'team_input_needed',
              data: msg,
              action: 'create_discussion_thread'
            });
          }
        }
      },
      interval: 600000 // Every 10 min
    });
    
    // Database monitor
    this.monitors.set('database', {
      check: async () => {
        // Check for business metrics that need attention
        const metrics = await this.mcp.database.query(`
          SELECT * FROM business_metrics 
          WHERE alert_level = 'high' 
          AND discussed = false
        `);
        
        for (const metric of metrics) {
          await this.triggerCollaboration({
            source: 'database',
            event: 'metric_alert',
            data: metric,
            action: 'create_response_thread'
          });
        }
      },
      interval: 900000 // Every 15 min
    });
  }
  
  async triggerCollaboration(trigger) {
    // Save trigger
    const saved = await prisma.mcp_triggers.create({
      data: {
        source: trigger.source,
        event_type: trigger.event,
        event_data: trigger.data
      }
    });
    
    // Create collaborative thread
    const thread = await this.createTriggeredThread(trigger);
    
    // Update trigger with thread reference
    await prisma.mcp_triggers.update({
      where: { id: saved.id },
      data: { 
        thread_created: thread.id,
        processed: true 
      }
    });
    
    return thread;
  }
  
  async createTriggeredThread(trigger) {
    // Determine participants based on trigger
    const participants = await this.determineParticipants(trigger);
    
    // Create thread with AI as initiator
    const thread = await CollaborativeThread.createCollaborative(workspace, {
      name: this.generateThreadName(trigger),
      topic: this.generateTopic(trigger),
      ai_initiated: true,
      mcp_tools: [trigger.source]
    });
    
    // Add participants
    await CollaborativeThread.addParticipants(thread.id, participants);
    
    // Send initial AI message
    await this.sendInitialMessage(thread, trigger);
    
    // Notify participants
    await this.notifyParticipants(thread, participants, trigger);
    
    return thread;
  }
  
  generateThreadName(trigger) {
    const templates = {
      meeting_prep_needed: "Prep for: {meeting.title}",
      pr_conflict: "Review: {pr.title}",
      team_input_needed: "Discuss: {msg.subject}",
      metric_alert: "Alert: {metric.name} needs attention"
    };
    
    return this.fillTemplate(templates[trigger.event], trigger.data);
  }
  
  async sendInitialMessage(thread, trigger) {
    const messages = {
      meeting_prep_needed: `
        📅 We have a meeting coming up: **${trigger.data.title}**
        Date: ${trigger.data.date}
        
        I've brought you together to prepare. Let's make sure we're aligned on:
        1. Meeting objectives
        2. Key talking points
        3. Decisions needed
        
        @${trigger.data.organizer}, could you start by sharing the main goal?
      `,
      
      pr_conflict: `
        🔍 We have conflicting reviews on PR #${trigger.data.number}: **${trigger.data.title}**
        
        ${trigger.data.reviewer1} requests changes
        ${trigger.data.reviewer2} approved
        
        Let's resolve this together. @${trigger.data.author}, could you explain the main purpose of this PR?
      `,
      
      metric_alert: `
        🚨 Alert: **${trigger.data.metric_name}** is ${trigger.data.value} (threshold: ${trigger.data.threshold})
        
        This needs immediate attention. I've brought together the relevant team.
        
        @${trigger.data.owner}, what's your initial assessment of the situation?
      `
    };
    
    await WorkspaceChats.create({
      thread_id: thread.id,
      sender_type: 'ai_moderator',
      response: messages[trigger.event]
    });
  }
}
```

## 📋 Phase 4: Real-Time Collaboration UI (Week 4)
**Goal:** Build the interface for equal participation

### Step 4.1: Frontend Components
```jsx
// frontend/src/components/CollaborativeThread/index.jsx
import { useEffect, useState } from 'react';
import { Brain, Users, Zap, Calendar, Github, Database } from 'react-feather';
import socketClient from '@/utils/socketClient';

export default function CollaborativeThread({ threadId }) {
  const [thread, setThread] = useState(null);
  const [messages, setMessages] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [aiState, setAiState] = useState(null);
  const [input, setInput] = useState('');
  
  useEffect(() => {
    // Join collaborative thread
    socketClient.joinCollaborativeThread(threadId);
    
    // Listen for real-time updates
    socketClient.on('message:new', (msg) => {
      setMessages(prev => [...prev, msg]);
    });
    
    socketClient.on('ai:facilitation', (data) => {
      setAiState(data);
    });
    
    socketClient.on('participant:update', (data) => {
      setParticipants(data);
    });
    
    return () => {
      socketClient.leaveThread();
    };
  }, [threadId]);
  
  const sendMessage = async (content) => {
    await fetch('/api/collaborative/message', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        threadId,
        message: content
      })
    });
    
    setInput('');
  };
  
  return (
    <div className="flex flex-col h-full bg-gray-50">
      {/* AI Moderator Header */}
      <div className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white">
        <div className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white/20 rounded-lg">
                <Brain className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-lg font-bold">{thread?.name}</h2>
                <p className="text-sm opacity-90">
                  AI Moderating • {aiState?.current_phase || 'Active'}
                </p>
              </div>
            </div>
            
            {/* MCP Source Indicator */}
            {thread?.mcp_source && (
              <div className="flex items-center gap-2 bg-white/20 px-3 py-1 rounded-full">
                {thread.mcp_source === 'calendar' && <Calendar className="w-4 h-4" />}
                {thread.mcp_source === 'github' && <Github className="w-4 h-4" />}
                {thread.mcp_source === 'database' && <Database className="w-4 h-4" />}
                <span className="text-sm">Triggered by {thread.mcp_source}</span>
              </div>
            )}
          </div>
        </div>
        
        {/* Equal Participants */}
        <div className="bg-black/20 px-4 py-2">
          <div className="flex items-center gap-4">
            <Users className="w-4 h-4" />
            <div className="flex gap-2">
              {participants.map(p => (
                <div key={p.id} className="flex items-center gap-1">
                  <div className={`w-2 h-2 rounded-full ${
                    p.is_active ? 'bg-green-400' : 'bg-gray-400'
                  }`} />
                  <span className="text-sm">{p.name}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      
      {/* Messages Area */}
      <div className="flex-1 overflow-auto p-4 space-y-4">
        {messages.map((msg, idx) => (
          <MessageBubble key={idx} message={msg} />
        ))}
      </div>
      
      {/* AI Facilitation Hints */}
      {aiState?.suggested_prompts && (
        <div className="bg-indigo-50 border-t border-indigo-200 p-3">
          <p className="text-xs text-indigo-600 mb-2">AI suggests asking:</p>
          <div className="flex gap-2 flex-wrap">
            {aiState.suggested_prompts.map(prompt => (
              <button
                onClick={() => setInput(prompt)}
                className="text-xs bg-white px-3 py-1 rounded-full border border-indigo-300 hover:bg-indigo-100"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      )}
      
      {/* Input Area - Same for Everyone */}
      <div className="bg-white border-t p-4">
        <div className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage(input);
              }
            }}
            placeholder="Share your thoughts..."
            className="flex-1 px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            onClick={() => sendMessage(input)}
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
          >
            Send
          </button>
        </div>
      </div>
    </div>
  );
}

function MessageBubble({ message }) {
  const isAI = message.sender_type === 'ai_moderator';
  
  if (isAI) {
    return (
      <div className="flex justify-center">
        <div className="max-w-2xl w-full">
          <div className="bg-gradient-to-r from-indigo-50 to-purple-50 border-l-4 border-indigo-500 p-4 rounded-lg">
            <div className="flex items-start gap-3">
              <Brain className="w-5 h-5 text-indigo-600 mt-1 flex-shrink-0" />
              <div className="flex-1">
                <p className="text-xs text-indigo-600 font-semibold mb-1">
                  AI Moderator • {message.action_type}
                </p>
                <div className="text-gray-800 space-y-2">
                  {message.content}
                </div>
                {message.options && (
                  <div className="mt-3 space-y-1">
                    {message.options.map((opt, idx) => (
                      <button className="block w-full text-left px-3 py-2 bg-white rounded border hover:bg-indigo-50">
                        {idx + 1}. {opt}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }
  
  return (
    <div className="flex items-start gap-3">
      <div className="w-8 h-8 bg-gray-300 rounded-full flex items-center justify-center">
        {message.user?.name[0]}
      </div>
      <div className="flex-1 bg-white rounded-lg p-3 shadow-sm">
        <p className="text-sm font-medium text-gray-700 mb-1">
          {message.user?.name}
        </p>
        <p className="text-gray-900">{message.content}</p>
      </div>
    </div>
  );
}
```

## 📋 Phase 5: Launch & Iterate (Week 5)

### Configuration
```javascript
// Enable in settings
{
  "collaboration": {
    "mode": "ai_moderated",
    "mcp_triggers": {
      "calendar": true,
      "github": true,
      "slack": true,
      "database": true
    },
    "auto_invite": {
      "based_on": ["expertise", "availability", "relevance"],
      "max_participants": 5
    },
    "ai_behavior": {
      "proactivity": "high",
      "decision_style": "consensus",
      "time_boxing": true
    }
  }
}
```

## 🎯 The Complete Picture

1. **MCP monitors** detect collaboration opportunities
2. **AI creates** collaborative thread automatically  
3. **AI invites** the right people
4. **Everyone joins** as equals (no owner)
5. **AI facilitates** productive discussion
6. **Decisions made** with consensus
7. **Actions created** and tracked
8. **AI follows up** on commitments

## This is a Game-Changer!

**From:** Individual AI Assistant
**To:** Team Intelligence Amplifier

The AI doesn't replace meetings - it makes them 10x better!