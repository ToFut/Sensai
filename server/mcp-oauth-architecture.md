# MCP OAuth Architecture for Multi-User Setup

## Overview
When deploying AnythingLLM with MCP for multiple users, each user needs their own authenticated MCP connections.

## Architecture Options

### 1. User-Managed Authentication
Each user provides their own MCP URLs:

```javascript
// Example user configuration endpoint
app.post('/api/user/mcp-config', async (req, res) => {
  const { userId } = req.user;
  const { mcpServers } = req.body;
  
  // Store user-specific MCP configurations
  await saveUserMCPConfig(userId, mcpServers);
});
```

### 2. OAuth Flow Integration
Implement OAuth directly in your app:

```javascript
// OAuth flow for Zapier
app.get('/auth/zapier', (req, res) => {
  const authUrl = `https://zapier.com/oauth/authorize?client_id=${CLIENT_ID}&redirect_uri=${REDIRECT_URI}`;
  res.redirect(authUrl);
});

app.get('/auth/zapier/callback', async (req, res) => {
  const { code } = req.query;
  // Exchange code for access token
  const tokens = await exchangeCodeForTokens(code);
  // Generate MCP URL with tokens
  const mcpUrl = await createZapierMCPEndpoint(tokens);
  // Save for user
  await saveUserMCPServer(req.user.id, 'zapier', mcpUrl);
});
```

### 3. Proxy Architecture
Create a proxy that manages authentication:

```javascript
class MCPProxy {
  constructor() {
    this.userConnections = new Map();
  }
  
  async initializeUserConnection(userId, service) {
    // Get user's stored OAuth tokens
    const tokens = await getUserTokens(userId, service);
    
    // Create MCP client with user's credentials
    const mcpClient = new MCPClient({
      url: `https://mcp.${service}.com/api`,
      auth: tokens
    });
    
    this.userConnections.set(`${userId}-${service}`, mcpClient);
  }
  
  async callTool(userId, service, tool, args) {
    const client = this.userConnections.get(`${userId}-${service}`);
    return await client.callTool(tool, args);
  }
}
```

## Implementation Steps

### For Zapier Integration:
1. User clicks "Connect Zapier" in AnythingLLM
2. Redirected to Zapier OAuth page
3. User authorizes AnythingLLM
4. Zapier returns auth code
5. Exchange code for MCP endpoint URL
6. Store encrypted URL for user

### For Direct Service Integration (Google, LinkedIn):
1. Implement OAuth for each service
2. Store refresh tokens securely
3. Create MCP adapter for each service
4. Refresh tokens as needed

## Security Considerations

1. **Token Storage**: Encrypt all OAuth tokens and MCP URLs
2. **Token Refresh**: Implement automatic token refresh
3. **Isolation**: Each user's MCP connections must be isolated
4. **Audit**: Log all MCP tool usage for security

## Database Schema

```sql
CREATE TABLE user_mcp_servers (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES users(id),
  service_name VARCHAR(255),
  mcp_url TEXT ENCRYPTED,
  oauth_tokens JSONB ENCRYPTED,
  created_at TIMESTAMP,
  updated_at TIMESTAMP
);

CREATE TABLE mcp_tool_usage (
  id UUID PRIMARY KEY,
  user_id UUID,
  service_name VARCHAR(255),
  tool_name VARCHAR(255),
  arguments JSONB,
  result JSONB,
  timestamp TIMESTAMP
);
```

## Example User Flow

```mermaid
sequenceDiagram
  User->>AnythingLLM: Connect Google Calendar
  AnythingLLM->>Google: OAuth Request
  Google->>User: Consent Screen
  User->>Google: Authorize
  Google->>AnythingLLM: Auth Code
  AnythingLLM->>Google: Exchange for Tokens
  AnythingLLM->>DB: Store Encrypted Tokens
  AnythingLLM->>User: Connected!
  User->>Agent: Create meeting tomorrow
  Agent->>AnythingLLM: Call MCP Tool
  AnythingLLM->>DB: Get User Tokens
  AnythingLLM->>MCP: Execute with User Tokens
  MCP->>Google: Create Event
  Google->>MCP: Event Created
  MCP->>AnythingLLM: Success
  AnythingLLM->>Agent: Result
  Agent->>User: Meeting created!
```