# Zapier Platform Integration - The Complete Picture

## Why This Changes Everything

### Traditional Approach (Complicated):
```
Your App → OAuth2 → Shopify
Your App → OAuth1 → Twitter  
Your App → API Key → Stripe
Your App → OAuth1 → Trello
Your App → Token → NetSuite
... (repeat for 100s of services)
```

### Zapier Platform Approach (Simple):
```
Your App → Zapier OAuth → ALL 5000+ services
```

## How to Build Your Zapier App

### Step 1: Create Your Zapier CLI App

```bash
# Install Zapier CLI
npm install -g zapier-platform-cli

# Create your app
zapier init anythingllm-integration
cd anythingllm-integration
```

### Step 2: Define Your App Authentication

```javascript
// index.js
const authentication = {
  type: 'oauth2',
  test: {
    url: 'https://api.anythingllm.com/v1/me',
    headers: {
      'Authorization': 'Bearer {{bundle.authData.access_token}}'
    }
  },
  oauth2Config: {
    authorizeUrl: {
      url: 'https://app.anythingllm.com/oauth/authorize',
      params: {
        client_id: '{{process.env.CLIENT_ID}}',
        redirect_uri: '{{bundle.inputData.redirect_uri}}',
        response_type: 'code'
      }
    },
    getAccessToken: {
      url: 'https://api.anythingllm.com/oauth/token',
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: {
        code: '{{bundle.inputData.code}}',
        client_id: '{{process.env.CLIENT_ID}}',
        client_secret: '{{process.env.CLIENT_SECRET}}',
        grant_type: 'authorization_code'
      }
    }
  }
};
```

### Step 3: Create Triggers for Your App

```javascript
// triggers/newChat.js
module.exports = {
  key: 'new_chat',
  noun: 'Chat',
  display: {
    label: 'New Chat Message',
    description: 'Triggers when a new chat message is received'
  },
  operation: {
    perform: async (z, bundle) => {
      const response = await z.request({
        url: 'https://api.anythingllm.com/v1/chats',
        params: {
          workspace_id: bundle.inputData.workspace_id
        }
      });
      return response.data;
    }
  }
};
```

### Step 4: Create Actions That Use Other Services

```javascript
// creates/executeAgent.js
module.exports = {
  key: 'execute_agent',
  noun: 'Agent Task',
  display: {
    label: 'Execute Agent Task',
    description: 'Runs an AnythingLLM agent with access to connected services'
  },
  operation: {
    inputFields: [
      {
        key: 'prompt',
        label: 'Task Description',
        type: 'text',
        required: true,
        helpText: 'What should the agent do?'
      },
      {
        key: 'connected_services',
        label: 'Use Services',
        type: 'string',
        list: true,
        dynamic: 'connected_services.id.name',
        helpText: 'Which of your connected services should the agent use?'
      }
    ],
    perform: async (z, bundle) => {
      // This is where the magic happens
      // AnythingLLM can now use ANY service the user has connected in Zapier
      
      const response = await z.request({
        url: 'https://api.anythingllm.com/v1/agent/execute',
        method: 'POST',
        body: {
          prompt: bundle.inputData.prompt,
          context: {
            // Zapier automatically provides access tokens for connected services
            available_services: bundle.inputData.connected_services,
            zapier_auth: bundle.authData
          }
        }
      });
      
      return response.data;
    }
  }
};
```

### Step 5: The Magic - Dynamic Service Discovery

```javascript
// searches/connectedServices.js
module.exports = {
  key: 'connected_services',
  noun: 'Connected Service',
  display: {
    label: 'List Connected Services',
    description: 'Lists all services the user has connected in Zapier'
  },
  operation: {
    perform: async (z, bundle) => {
      // Zapier API to get user's connected accounts
      const response = await z.request({
        url: 'https://api.zapier.com/v1/accounts',
        headers: {
          'X-Zapier-Session': bundle.authData.session_id
        }
      });
      
      // Returns: Shopify, NetSuite, Twitter, Trello, etc.
      return response.data.accounts.map(account => ({
        id: account.id,
        name: account.service_name,
        type: account.auth_type, // 'oauth2', 'oauth1', 'api_key'
        connected: true
      }));
    }
  }
};
```

## The User Experience

### 1. In AnythingLLM Settings:
```javascript
const ZapierConnect = () => {
  return (
    <div>
      <h3>Supercharge with Zapier</h3>
      <p>Connect once to access all your business tools</p>
      <button onClick={connectZapier}>
        Connect Zapier Account
      </button>
    </div>
  );
};
```

### 2. User Clicks Connect:
- Redirected to Zapier
- Logs into Zapier (or creates account)
- Authorizes AnythingLLM
- Automatically returns to AnythingLLM

### 3. Now in Agent Chat:
```
User: "@agent create invoice for John Doe in my accounting system"

Agent sees available tools:
- QuickBooks (connected via Zapier)
- NetSuite (connected via Zapier)  
- Xero (connected via Zapier)

Agent: "I'll create that in QuickBooks. Creating invoice..."
[Actually calls Zapier API which handles QuickBooks OAuth]
Agent: "✅ Invoice #1234 created for John Doe - $1,500"
```

## Why This Architecture Wins

### For Users:
1. **One connection** - Just Zapier
2. **Use existing setup** - Their Zapier already has their apps
3. **No API keys** - Zapier handles everything
4. **5000+ services** - Instantly available

### For You:
1. **One integration** - Just Zapier Platform
2. **No auth complexity** - Zapier handles OAuth1, OAuth2, API keys
3. **Automatic updates** - New services added by Zapier work instantly
4. **Enterprise ready** - Zapier handles security, compliance

## Deployment

```bash
# Deploy your Zapier app
zapier push

# Promote to public
zapier promote 1.0.0

# Users can now find "AnythingLLM" in Zapier App Directory!
```

## Cost Structure

- **Free Tier**: 100 tasks/month per user
- **Paid Tiers**: More tasks, premium apps
- **Your Revenue**: Charge for AI agent usage, not integrations

## The Bottom Line

Users connect their Zapier → All their business tools work in AnythingLLM instantly.

No OAuth dance. No API key management. No complexity.