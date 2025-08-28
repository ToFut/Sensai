# Simple MCP Setup - No OAuth Complexity

## The Simple Way

### Option 1: Use Existing MCP Servers
Many services already have MCP servers that handle auth simply:

```json
{
  "mcpServers": {
    "shopify": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-shopify"],
      "env": {
        "SHOPIFY_STORE_URL": "yourstore.myshopify.com",
        "SHOPIFY_ACCESS_TOKEN": "shpat_xxxxx"
      }
    },
    "postgres-netsuite": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-postgres"],
      "env": {
        "DATABASE_URL": "postgresql://user:pass@netsuite-db:5432/db"
      }
    }
  }
}
```

Users just need to:
1. Get API key from their service (NetSuite, Shopify, etc.)
2. Add it to their MCP config
3. Done!

### Option 2: Use Zapier MCP (Even Simpler!)
Each user gets their own Zapier account:

1. Sign up for Zapier (free tier works)
2. Connect their apps in Zapier dashboard (click-click-done)
3. Get MCP URL from Zapier
4. Paste into AnythingLLM

**Total setup time: 5 minutes**

### Option 3: API Keys in Workspace Settings
Simplest for users:

```javascript
// In workspace settings, add fields for API keys
const WorkspaceIntegrations = () => {
  return (
    <div>
      <h3>Connect Your Services</h3>
      
      <div>
        <label>Shopify Store URL:</label>
        <input type="text" placeholder="mystore.myshopify.com" />
        
        <label>Shopify API Key:</label>
        <input type="password" placeholder="shpat_xxxxx" />
      </div>
      
      <div>
        <label>NetSuite Account ID:</label>
        <input type="text" placeholder="12345" />
        
        <label>NetSuite Token:</label>
        <input type="password" placeholder="token_xxxxx" />
      </div>
    </div>
  );
};
```

Then in backend, dynamically create MCP connections:

```javascript
// When user saves API keys
async function setupUserMCP(userId, apiKeys) {
  const mcpConfig = {
    mcpServers: {}
  };
  
  if (apiKeys.shopify) {
    mcpConfig.mcpServers.shopify = {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-shopify"],
      "env": {
        "SHOPIFY_STORE_URL": apiKeys.shopify.store,
        "SHOPIFY_ACCESS_TOKEN": apiKeys.shopify.token
      }
    };
  }
  
  // Save to user's config
  await saveUserMCPConfig(userId, mcpConfig);
}
```

## Which is Best?

### For Personal Use:
→ **Zapier MCP** (5 minute setup, works with everything)

### For Team/Business:
→ **API Keys in Settings** (users paste keys, you handle MCP setup)

### For Developers:
→ **Direct MCP Servers** (most control, best performance)

## Real Example: Shopify + AnythingLLM

1. User goes to Shopify Admin → Apps → Private Apps
2. Creates private app, gets API key
3. In AnythingLLM, goes to Workspace Settings
4. Pastes Shopify store URL and API key
5. Done! Agent can now:
   - List products
   - Update inventory
   - Process orders
   - Check sales

No OAuth, no complex flows, just API keys!