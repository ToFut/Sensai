# MCP Implementation Plan for AnythingLLM

## Goal
Enable users to connect their business systems (NetSuite, Shopify, QuickBooks, etc.) through Zapier MCP without complexity.

## Current State
- ✅ MCP framework working
- ✅ Zapier MCP tested and functional
- ✅ Agent can call MCP tools
- ❌ Single shared MCP config for all users
- ❌ No UI for users to add their own connections
- ❌ No per-workspace MCP configurations

## Implementation Strategy

### Phase 1: MVP - Zapier MCP Self-Service (Week 1)
**Goal**: Users can add their own Zapier MCP URL in workspace settings

#### 1.1 Database Schema
```sql
-- Store MCP configurations per workspace
CREATE TABLE workspace_mcp_configs (
  id UUID PRIMARY KEY,
  workspace_id UUID REFERENCES workspaces(id),
  service_name VARCHAR(255), -- 'zapier', 'googledrive', etc.
  config_json TEXT, -- Encrypted MCP configuration
  enabled BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

#### 1.2 Backend API
```javascript
// POST /api/workspace/:slug/mcp-config
// Save user's Zapier MCP URL
{
  "service": "zapier",
  "url": "https://mcp.zapier.com/api/mcp/s/[user-token]/mcp"
}

// GET /api/workspace/:slug/mcp-config
// Get workspace's MCP configurations
```

#### 1.3 Frontend UI
- Add "Integrations" tab in Workspace Settings
- Simple form: "Paste your Zapier MCP URL"
- Instructions with link to get Zapier MCP URL
- Show connected status

#### 1.4 MCP Loading Logic
```javascript
// Modified MCPCompatibilityLayer
async loadWorkspaceMCPServers(workspaceId) {
  // 1. Load global MCP servers (if any)
  // 2. Load workspace-specific MCP servers
  // 3. Merge and initialize
}
```

### Phase 2: Guided Zapier Setup (Week 2)
**Goal**: Help users get their Zapier MCP URL easily

#### 2.1 Zapier Setup Wizard
```javascript
// Step-by-step guide in UI
1. "Create free Zapier account" → Link
2. "Connect your apps in Zapier" → Instructions
3. "Get your MCP URL" → Direct link to Zapier MCP page
4. "Paste URL here" → Input field
5. "Test connection" → Verify it works
```

#### 2.2 Connection Tester
```javascript
// POST /api/workspace/:slug/mcp-test
// Test if MCP URL is valid and what tools are available
{
  "url": "https://mcp.zapier.com/...",
  "testTool": "google_calendar_find_events"
}
```

#### 2.3 Available Tools Display
- Show list of available tools after connection
- Group by service (Google Calendar, Shopify, etc.)
- Show example commands for agent

### Phase 3: Multi-Service Support (Week 3)
**Goal**: Support multiple MCP servers per workspace

#### 3.1 Extended Configuration
```javascript
// Support multiple MCP servers
{
  "mcpServers": {
    "zapier": {
      "url": "https://mcp.zapier.com/...",
      "type": "streamable"
    },
    "custom_shopify": {
      "command": "npx",
      "args": ["@modelcontextprotocol/server-shopify"],
      "env": {
        "SHOPIFY_API_KEY": "encrypted_key"
      }
    }
  }
}
```

#### 3.2 Service Catalog
- Pre-configured templates for common services
- User just adds API keys
- Auto-generate MCP configuration

### Phase 4: Enterprise Features (Week 4)
**Goal**: Admin controls and monitoring

#### 4.1 Admin Dashboard
- See all workspace MCP connections
- Monitor usage per workspace
- Set limits/quotas

#### 4.2 Audit Logging
```javascript
// Log all MCP tool usage
{
  workspace_id: "xxx",
  user_id: "xxx",
  tool: "shopify_create_product",
  timestamp: "2024-01-01",
  success: true,
  duration_ms: 1234
}
```

#### 4.3 Security
- Encrypt MCP URLs/tokens at rest
- Rate limiting per workspace
- Tool allowlisting/blocklisting

## Technical Architecture

```
┌─────────────┐     ┌──────────────┐     ┌─────────────┐
│   Frontend  │────▶│   Backend    │────▶│     MCP     │
│   Settings  │     │   API        │     │  Hypervisor │
└─────────────┘     └──────────────┘     └─────────────┘
                            │                     │
                            ▼                     ▼
                    ┌──────────────┐     ┌─────────────┐
                    │   Database   │     │   Zapier    │
                    │ (MCP Config) │     │   MCP API   │
                    └──────────────┘     └─────────────┘
```

## User Journey

### New User Setup
1. Create workspace in AnythingLLM
2. Go to Workspace Settings → Integrations
3. Click "Connect with Zapier"
4. Follow wizard to get Zapier MCP URL
5. Paste URL and save
6. Test with agent: "@agent what calendar events do I have?"

### Existing Zapier User
1. Already has Zapier with connected apps
2. Gets MCP URL from Zapier (one click)
3. Adds to AnythingLLM workspace
4. Immediately can use all connected services

## Success Metrics
- Time to first MCP connection: < 5 minutes
- Success rate of connections: > 90%
- Number of MCP tools used per workspace
- User retention after connecting MCP

## Risk Mitigation
- **Risk**: Zapier API changes
  - **Mitigation**: Version lock MCP SDK, monitor for updates
  
- **Risk**: User enters wrong URL
  - **Mitigation**: Validation and testing before saving
  
- **Risk**: Performance with many MCP servers
  - **Mitigation**: Lazy loading, connection pooling

## MVP Deliverables (Priority Order)

1. **Database table** for workspace MCP configs ✓
2. **API endpoints** to save/retrieve MCP configs ✓
3. **Basic UI** in workspace settings to add Zapier URL ✓
4. **Modified MCP loader** to use workspace configs ✓
5. **Documentation** for users ✓

## Next Steps
1. Choose implementation phase (recommend Phase 1 MVP)
2. Create database migration
3. Build API endpoints
4. Add UI components
5. Test with real Zapier account
6. Deploy and monitor

## Questions to Answer
1. Should we support multiple MCP servers per workspace? (Yes, Phase 3)
2. Should configs be per-workspace or per-user? (Per-workspace for collaboration)
3. How to handle MCP server failures? (Graceful degradation)
4. Billing implications? (Usage tracking in Phase 4)