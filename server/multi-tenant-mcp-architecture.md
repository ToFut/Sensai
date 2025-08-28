# Multi-Tenant MCP Architecture with Third-Party OAuth

## Architecture Overview
Your Zapier MCP server acts as a central hub that routes requests to different user accounts based on their OAuth connections to third-party services.

```
User → AnythingLLM → Your MCP Server → Zapier → User's NetSuite/Shopify/etc.
```

## Implementation Strategy

### 1. User Authentication Flow

```javascript
// When user wants to connect NetSuite
app.get('/connect/netsuite/:userId', async (req, res) => {
  const { userId } = req.params;
  
  // Generate state token for security
  const state = generateStateToken(userId);
  
  // NetSuite OAuth URL
  const authUrl = new URL('https://system.netsuite.com/app/login/oauth2/authorize.nl');
  authUrl.searchParams.append('client_id', process.env.NETSUITE_CLIENT_ID);
  authUrl.searchParams.append('redirect_uri', 'https://yourapp.com/callback/netsuite');
  authUrl.searchParams.append('response_type', 'code');
  authUrl.searchParams.append('scope', 'rest_webservices');
  authUrl.searchParams.append('state', state);
  
  res.redirect(authUrl.toString());
});

// OAuth Callback
app.get('/callback/netsuite', async (req, res) => {
  const { code, state } = req.query;
  const userId = validateStateToken(state);
  
  // Exchange code for tokens
  const tokens = await exchangeNetSuiteCode(code);
  
  // Store encrypted tokens for user
  await storeUserTokens(userId, 'netsuite', {
    access_token: encrypt(tokens.access_token),
    refresh_token: encrypt(tokens.refresh_token),
    account_id: tokens.account_id,
    expires_at: tokens.expires_at
  });
  
  res.redirect('/settings?connected=netsuite');
});
```

### 2. Dynamic MCP Tool Registration

```javascript
class MultiTenantMCPHandler {
  constructor() {
    this.zapierMCP = new ZapierMCPClient(process.env.ZAPIER_MCP_URL);
  }
  
  async getUserTools(userId) {
    // Get user's connected services
    const connections = await getUserConnections(userId);
    const tools = [];
    
    for (const connection of connections) {
      switch(connection.service) {
        case 'netsuite':
          tools.push(...this.getNetSuiteTools(connection));
          break;
        case 'shopify':
          tools.push(...this.getShopifyTools(connection));
          break;
        case 'quickbooks':
          tools.push(...this.getQuickBooksTools(connection));
          break;
      }
    }
    
    return tools;
  }
  
  getNetSuiteTools(connection) {
    return [
      {
        name: 'netsuite_create_invoice',
        description: 'Create an invoice in NetSuite',
        handler: async (args) => {
          // Inject user's credentials into Zapier call
          return await this.zapierMCP.callTool('netsuite_create_invoice', {
            ...args,
            auth: {
              account_id: connection.account_id,
              token: await decrypt(connection.access_token)
            }
          });
        }
      },
      {
        name: 'netsuite_get_customer',
        description: 'Get customer details from NetSuite',
        handler: async (args) => {
          return await this.zapierMCP.callTool('netsuite_get_customer', {
            ...args,
            auth: {
              account_id: connection.account_id,
              token: await decrypt(connection.access_token)
            }
          });
        }
      }
    ];
  }
}
```

### 3. Zapier Configuration

In Zapier, create Zaps that accept dynamic authentication:

```javascript
// Zapier Code Step (in your Zap)
const performRequest = async (z, bundle) => {
  const { auth, ...data } = bundle.inputData;
  
  // Use provided auth to make API call
  const response = await z.request({
    url: `https://${auth.account_id}.suitetalk.api.netsuite.com/services/rest/record/v1/invoice`,
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${auth.token}`,
      'Content-Type': 'application/json'
    },
    body: data
  });
  
  return response.json;
};
```

### 4. Modified MCP Integration for AnythingLLM

```javascript
// utils/MCP/multi-tenant.js
class MultiTenantMCPCompatibilityLayer extends MCPCompatibilityLayer {
  async convertServerToolsToPlugins(name, aibitat, userId) {
    const mcp = this.mcps[name];
    if (!mcp) return null;
    
    // Get user-specific tools based on their OAuth connections
    const userConnections = await getUserConnections(userId);
    const tools = await this.filterToolsByUserPermissions(
      await mcp.listTools(),
      userConnections
    );
    
    const plugins = [];
    for (const tool of tools.tools) {
      plugins.push({
        name: `${name}-${tool.name}`,
        description: tool.description,
        plugin: function() {
          return {
            name: `${name}-${tool.name}`,
            setup: (aibitat) => {
              aibitat.function({
                name: `${name}-${tool.name}`,
                description: tool.description,
                parameters: tool.inputSchema,
                handler: async function(args = {}) {
                  // Inject user context
                  const enrichedArgs = await enrichArgsWithUserAuth(
                    args,
                    tool.name,
                    userId
                  );
                  
                  const result = await mcp.callTool({
                    name: tool.name,
                    arguments: enrichedArgs
                  });
                  
                  return result;
                }
              });
            }
          };
        }
      });
    }
    
    return plugins;
  }
}

async function enrichArgsWithUserAuth(args, toolName, userId) {
  // Determine which service this tool belongs to
  const service = getServiceFromToolName(toolName);
  
  // Get user's OAuth tokens for this service
  const tokens = await getUserTokens(userId, service);
  
  // Add auth context to arguments
  return {
    ...args,
    __auth: {
      service,
      credentials: tokens
    }
  };
}
```

### 5. Database Schema

```sql
-- Store user OAuth connections
CREATE TABLE user_oauth_connections (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES users(id),
  service VARCHAR(50), -- 'netsuite', 'shopify', 'quickbooks'
  access_token TEXT, -- Encrypted
  refresh_token TEXT, -- Encrypted
  account_id VARCHAR(255),
  company_id VARCHAR(255),
  store_url VARCHAR(255), -- For Shopify
  expires_at TIMESTAMP,
  metadata JSONB,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Track API usage per user
CREATE TABLE api_usage_logs (
  id UUID PRIMARY KEY,
  user_id UUID,
  service VARCHAR(50),
  tool_name VARCHAR(255),
  request_data JSONB,
  response_data JSONB,
  status VARCHAR(50),
  error_message TEXT,
  timestamp TIMESTAMP DEFAULT NOW()
);
```

### 6. Security & Token Management

```javascript
class TokenManager {
  async getValidToken(userId, service) {
    const connection = await db.query(
      'SELECT * FROM user_oauth_connections WHERE user_id = $1 AND service = $2',
      [userId, service]
    );
    
    if (!connection) {
      throw new Error(`No ${service} connection for user`);
    }
    
    // Check if token is expired
    if (new Date(connection.expires_at) < new Date()) {
      // Refresh the token
      const newTokens = await this.refreshToken(service, connection.refresh_token);
      
      // Update database
      await db.query(
        'UPDATE user_oauth_connections SET access_token = $1, expires_at = $2 WHERE id = $3',
        [encrypt(newTokens.access_token), newTokens.expires_at, connection.id]
      );
      
      return newTokens.access_token;
    }
    
    return decrypt(connection.access_token);
  }
  
  async refreshToken(service, refreshToken) {
    switch(service) {
      case 'netsuite':
        return await refreshNetSuiteToken(refreshToken);
      case 'shopify':
        return await refreshShopifyToken(refreshToken);
      case 'quickbooks':
        return await refreshQuickBooksToken(refreshToken);
    }
  }
}
```

### 7. User Experience Flow

```javascript
// Frontend component
const ConnectServices = () => {
  const [connections, setConnections] = useState([]);
  
  const services = [
    { id: 'netsuite', name: 'NetSuite', icon: '📊' },
    { id: 'shopify', name: 'Shopify', icon: '🛍️' },
    { id: 'quickbooks', name: 'QuickBooks', icon: '💰' },
    { id: 'xero', name: 'Xero', icon: '📈' },
    { id: 'salesforce', name: 'Salesforce', icon: '☁️' }
  ];
  
  const connectService = (serviceId) => {
    window.location.href = `/api/connect/${serviceId}`;
  };
  
  return (
    <div>
      <h2>Connect Your Business Systems</h2>
      {services.map(service => (
        <div key={service.id}>
          <span>{service.icon} {service.name}</span>
          {connections.includes(service.id) ? (
            <button disabled>✓ Connected</button>
          ) : (
            <button onClick={() => connectService(service.id)}>
              Connect
            </button>
          )}
        </div>
      ))}
    </div>
  );
};
```

## Benefits of This Architecture

1. **Single Zapier Account**: You maintain one Zapier account with all the integrations
2. **User Privacy**: Users' credentials are only used when needed, stored encrypted
3. **Scalability**: Add new services without users reconfiguring
4. **Control**: You can monitor usage, implement quotas, billing
5. **Security**: Centralized token management and refresh

## Example Agent Interaction

```
User: "@agent create an invoice for customer John Doe for $1,500"

Agent sees available tools based on user's connections:
- netsuite_create_invoice (because user connected NetSuite)
- quickbooks_create_invoice (because user connected QuickBooks)

Agent picks the appropriate one based on context or asks user.
```