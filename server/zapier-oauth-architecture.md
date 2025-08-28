# Zapier OAuth Architecture - User Self-Service

## How It Works

Your app becomes a **Zapier App** that users can connect to their accounts. Here's the flow:

```mermaid
sequenceDiagram
    User->>AnythingLLM: Click "Connect Shopify"
    AnythingLLM->>Zapier OAuth: Redirect to Zapier OAuth
    Zapier OAuth->>User: "Connect AnythingLLM to your Zapier"
    User->>Zapier OAuth: Authorizes
    Zapier OAuth->>User: "Which Shopify account?"
    User->>Shopify: Authorizes Shopify
    Shopify->>Zapier: Token stored
    Zapier->>AnythingLLM: Webhook with connection ID
    AnythingLLM->>Database: Store user's Zapier connection
    AnythingLLM->>User: ✅ Connected!
```

## Implementation Steps

### 1. Create a Zapier App (Your Side)

```javascript
// zapier-app/index.js
const authentication = {
  type: 'oauth2',
  test: {
    url: 'https://your-app.com/api/me'
  },
  oauth2Config: {
    authorizeUrl: {
      url: 'https://your-app.com/oauth/authorize',
      params: {
        client_id: '{{process.env.CLIENT_ID}}',
        redirect_uri: '{{bundle.inputData.redirect_uri}}',
        response_type: 'code'
      }
    },
    getAccessToken: {
      url: 'https://your-app.com/oauth/token',
      method: 'POST',
      params: {
        code: '{{bundle.inputData.code}}',
        client_id: '{{process.env.CLIENT_ID}}',
        client_secret: '{{process.env.CLIENT_SECRET}}',
        grant_type: 'authorization_code'
      }
    }
  }
};
```

### 2. User Flow in AnythingLLM

```javascript
// Frontend component
const ConnectIntegrations = () => {
  const connectToZapier = () => {
    // This opens Zapier's OAuth flow
    window.location.href = 'https://zapier.com/app/login/oauth/authorize?' +
      'client_id=YOUR_ZAPIER_APP_ID&' +
      'redirect_uri=https://your-app.com/zapier/callback&' +
      'response_type=code';
  };

  return (
    <div className="integrations-panel">
      <h2>Connect Your Business Apps</h2>
      <button onClick={connectToZapier}>
        <img src="/zapier-logo.png" />
        Connect with Zapier
      </button>
      <p>This will let you connect Shopify, NetSuite, QuickBooks, and 5000+ apps</p>
    </div>
  );
};
```

### 3. OAuth Callback Handler

```javascript
// Backend - /zapier/callback
app.get('/zapier/callback', async (req, res) => {
  const { code } = req.query;
  const userId = req.session.userId;
  
  // Exchange code for access token with Zapier
  const response = await fetch('https://zapier.com/oauth/token', {
    method: 'POST',
    body: JSON.stringify({
      code,
      client_id: process.env.ZAPIER_CLIENT_ID,
      client_secret: process.env.ZAPIER_CLIENT_SECRET,
      grant_type: 'authorization_code'
    })
  });
  
  const { access_token, account_id } = await response.json();
  
  // Store user's Zapier connection
  await db.query(`
    INSERT INTO user_integrations (user_id, platform, access_token, account_id)
    VALUES ($1, 'zapier', $2, $3)
  `, [userId, encrypt(access_token), account_id]);
  
  // Now user can connect any service through Zapier
  res.redirect('/settings/integrations?success=true');
});
```

### 4. User Connects Services Through Zapier

Once connected to Zapier, users can:

```javascript
// Get user's available Zapier connections
app.get('/api/integrations/available', async (req, res) => {
  const zapierToken = await getUserZapierToken(req.user.id);
  
  // Call Zapier API to get user's connected apps
  const response = await fetch('https://api.zapier.com/v1/connected-accounts', {
    headers: {
      'Authorization': `Bearer ${zapierToken}`
    }
  });
  
  const connectedApps = await response.json();
  // Returns: ['shopify', 'netsuite', 'quickbooks', 'gmail', etc.]
  
  res.json(connectedApps);
});
```

### 5. Dynamic MCP Tool Creation

```javascript
class ZapierMCPBridge {
  async getUserTools(userId) {
    const zapierToken = await getUserZapierToken(userId);
    const connectedApps = await this.getConnectedApps(zapierToken);
    
    const tools = [];
    
    // For each connected app, create MCP tools
    for (const app of connectedApps) {
      switch(app.name) {
        case 'shopify':
          tools.push({
            name: 'shopify_list_products',
            description: 'List products from your Shopify store',
            execute: async (args) => {
              return await this.executeZapierAction(
                zapierToken,
                'shopify.list_products',
                args
              );
            }
          });
          break;
          
        case 'netsuite':
          tools.push({
            name: 'netsuite_create_invoice',
            description: 'Create invoice in NetSuite',
            execute: async (args) => {
              return await this.executeZapierAction(
                zapierToken,
                'netsuite.create_invoice',
                args
              );
            }
          });
          break;
      }
    }
    
    return tools;
  }
  
  async executeZapierAction(token, action, data) {
    // Use Zapier's API to execute actions
    const response = await fetch('https://api.zapier.com/v1/actions/execute', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        action,
        data
      })
    });
    
    return response.json();
  }
}
```

## Benefits of This Approach

### For Your Users:
1. **One Click**: "Connect with Zapier" button
2. **They Choose**: Which services to connect in Zapier
3. **Familiar Flow**: Standard OAuth they're used to
4. **5000+ Services**: Instantly available

### For You:
1. **No API Keys Management**: Zapier handles all credentials
2. **No Individual Integrations**: One Zapier integration = all services
3. **Automatic Updates**: When Zapier adds services, you get them
4. **Security**: You never see user credentials

## User Experience

```
1. User clicks "Connect with Zapier" in AnythingLLM
2. Redirected to Zapier login
3. Zapier asks: "Allow AnythingLLM to access your Zaps?"
4. User approves
5. Back in AnythingLLM: "Connected! You can now use any service you've connected in Zapier"
6. Agent automatically has access to all their connected services
```

## The Magic Part

When user says:
> "@agent create an invoice for $1,500 in my accounting system"

The agent:
1. Checks what accounting apps user has in Zapier (QuickBooks, NetSuite, Xero)
2. Uses the appropriate one
3. Creates the invoice
4. No configuration needed!

## Required Zapier Partnership Level

- **Free**: Basic OAuth for public apps
- **Partner**: White-label experience
- **Enterprise**: Custom branding, SLA

Most apps start with the free tier!