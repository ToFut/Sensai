const { supabaseAuth } = require("../../utils/supabase/auth");
const { isSupabaseConfigured, getSupabaseConfigStatus } = require("../../utils/supabase/client");
const { validSupabaseSession, optionalSupabaseSession } = require("../../utils/middleware/supabaseAuth");
const { SystemSettings } = require("../../models/systemSettings");
const { reqBody } = require("../../utils/http");

/**
 * Supabase authentication endpoints
 * Handles login, signup, logout, session management, and OAuth flows
 */
function supabaseAuthEndpoints(app) {
  if (!app) return;

  /**
   * Check Supabase configuration and status
   */
  app.get("/v1/auth/supabase/status", async (_, response) => {
    /*
    #swagger.tags = ['Supabase Authentication']
    #swagger.description = 'Check Supabase configuration status and availability.'
    #swagger.responses[200] = {
      description: 'Supabase status information',
      content: {
        "application/json": {
          schema: {
            type: 'object',
            example: {
              configured: true,
              enabled: true,
              status: 'ready'
            }
          }
        }           
      }
    }
    */
    try {
      const configStatus = getSupabaseConfigStatus();
      const supabaseEnabled = await SystemSettings.get({ label: "supabase_auth_enabled" });
      
      response.status(200).json({
        ...configStatus,
        enabled: supabaseEnabled?.value === "true",
        status: configStatus.configured && supabaseEnabled?.value === "true" ? "ready" : "not_ready"
      });
    } catch (error) {
      console.error("Failed to get Supabase status:", error.message);
      response.status(500).json({ error: "Failed to check Supabase status" });
    }
  });

  /**
   * Sign up a new user with email and password
   */
  app.post("/v1/auth/supabase/signup", async (request, response) => {
    /*
    #swagger.tags = ['Supabase Authentication']
    #swagger.description = 'Sign up a new user with Supabase authentication.'
    #swagger.requestBody = {
      required: true,
      content: {
        "application/json": {
          schema: {
            type: 'object',
            required: ['email', 'password'],
            properties: {
              email: { type: 'string', format: 'email' },
              password: { type: 'string', minLength: 8 },
              metadata: { type: 'object' }
            }
          }
        }
      }
    }
    #swagger.responses[200] = {
      description: 'User successfully signed up',
      content: {
        "application/json": {
          schema: {
            type: 'object',
            example: {
              success: true,
              user: { id: 'user_id', email: 'user@example.com' },
              needsEmailConfirmation: false
            }
          }
        }           
      }
    }
    #swagger.responses[400] = {
      description: 'Signup failed',
      content: {
        "application/json": {
          schema: {
            type: 'object',
            example: { error: 'Invalid email or password' }
          }
        }           
      }
    }
    */
    if (!isSupabaseConfigured()) {
      response.status(503).json({ error: "Supabase is not configured" });
      return;
    }

    const supabaseEnabled = await SystemSettings.get({ label: "supabase_auth_enabled" });
    if (supabaseEnabled?.value !== "true") {
      response.status(503).json({ error: "Supabase authentication is not enabled" });
      return;
    }

    try {
      const { email, password, metadata } = reqBody(request);

      if (!email || !password) {
        response.status(400).json({ error: "Email and password are required" });
        return;
      }

      // Email format validation
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        response.status(400).json({ error: "Invalid email format" });
        return;
      }

      // Password strength validation
      if (password.length < 8) {
        response.status(400).json({ error: "Password must be at least 8 characters long" });
        return;
      }

      const { user, session, error, needsEmailConfirmation } = await supabaseAuth.signUpUser(
        email, 
        password, 
        metadata || {}
      );

      if (error) {
        response.status(400).json({ error });
        return;
      }

      response.status(200).json({
        success: true,
        user: {
          id: user.id,
          email: user.email,
          email_confirmed: user.email_confirmed_at ? true : false,
          created_at: user.created_at
        },
        session: session ? {
          access_token: session.access_token,
          token_type: session.token_type,
          expires_at: session.expires_at
        } : null,
        needsEmailConfirmation: needsEmailConfirmation || false
      });
    } catch (error) {
      console.error("Supabase signup error:", error.message);
      response.status(500).json({ error: "Signup failed" });
    }
  });

  /**
   * Sign in a user with email and password
   */
  app.post("/v1/auth/supabase/signin", async (request, response) => {
    /*
    #swagger.tags = ['Supabase Authentication']
    #swagger.description = 'Sign in a user with Supabase authentication.'
    #swagger.requestBody = {
      required: true,
      content: {
        "application/json": {
          schema: {
            type: 'object',
            required: ['email', 'password'],
            properties: {
              email: { type: 'string', format: 'email' },
              password: { type: 'string' }
            }
          }
        }
      }
    }
    #swagger.responses[200] = {
      description: 'User successfully signed in',
      content: {
        "application/json": {
          schema: {
            type: 'object',
            example: {
              success: true,
              user: { id: 'user_id', email: 'user@example.com' },
              session: { access_token: 'token', expires_at: 1234567890 }
            }
          }
        }           
      }
    }
    #swagger.responses[401] = {
      description: 'Signin failed',
      content: {
        "application/json": {
          schema: {
            type: 'object',
            example: { error: 'Invalid credentials' }
          }
        }           
      }
    }
    */
    if (!isSupabaseConfigured()) {
      response.status(503).json({ error: "Supabase is not configured" });
      return;
    }

    const supabaseEnabled = await SystemSettings.get({ label: "supabase_auth_enabled" });
    if (supabaseEnabled?.value !== "true") {
      response.status(503).json({ error: "Supabase authentication is not enabled" });
      return;
    }

    try {
      const { email, password } = reqBody(request);

      if (!email || !password) {
        response.status(400).json({ error: "Email and password are required" });
        return;
      }

      const { user, session, error } = await supabaseAuth.signInUser(email, password);

      if (error) {
        response.status(401).json({ error });
        return;
      }

      // Sync with local database
      const { user: localUser, error: syncError } = await supabaseAuth.syncWithLocalUser(user);
      
      if (syncError) {
        console.error("Failed to sync user with local database:", syncError);
        // Continue with sign-in even if sync fails
      }

      response.status(200).json({
        success: true,
        user: {
          id: user.id,
          email: user.email,
          email_confirmed: user.email_confirmed_at ? true : false,
          last_sign_in_at: user.last_sign_in_at
        },
        localUser: localUser ? {
          id: localUser.id,
          username: localUser.username,
          role: localUser.role
        } : null,
        session: {
          access_token: session.access_token,
          token_type: session.token_type,
          expires_at: session.expires_at,
          refresh_token: session.refresh_token
        }
      });
    } catch (error) {
      console.error("Supabase signin error:", error.message);
      response.status(500).json({ error: "Signin failed" });
    }
  });

  /**
   * Sign out the current user
   */
  app.post("/v1/auth/supabase/signout", [validSupabaseSession], async (request, response) => {
    /*
    #swagger.tags = ['Supabase Authentication']
    #swagger.description = 'Sign out the current user.'
    #swagger.security = [{ BearerAuth: [] }]
    #swagger.responses[200] = {
      description: 'User successfully signed out',
      content: {
        "application/json": {
          schema: {
            type: 'object',
            example: { success: true, message: 'Signed out successfully' }
          }
        }           
      }
    }
    */
    try {
      const { error } = await supabaseAuth.signOutUser(request.authToken);

      if (error) {
        response.status(400).json({ error });
        return;
      }

      response.status(200).json({
        success: true,
        message: "Signed out successfully"
      });
    } catch (error) {
      console.error("Supabase signout error:", error.message);
      response.status(500).json({ error: "Signout failed" });
    }
  });

  /**
   * Get current user session
   */
  app.get("/v1/auth/supabase/session", [validSupabaseSession], async (request, response) => {
    /*
    #swagger.tags = ['Supabase Authentication']
    #swagger.description = 'Get current user session information.'
    #swagger.security = [{ BearerAuth: [] }]
    #swagger.responses[200] = {
      description: 'Current session information',
      content: {
        "application/json": {
          schema: {
            type: 'object',
            example: {
              authenticated: true,
              user: { id: 'user_id', email: 'user@example.com' },
              localUser: { id: 1, username: 'user', role: 'default' }
            }
          }
        }           
      }
    }
    */
    try {
      response.status(200).json({
        authenticated: true,
        user: {
          id: request.supabaseUser.id,
          email: request.supabaseUser.email,
          email_confirmed: request.supabaseUser.email_confirmed_at ? true : false,
          last_sign_in_at: request.supabaseUser.last_sign_in_at,
          created_at: request.supabaseUser.created_at
        },
        localUser: {
          id: request.user.id,
          username: request.user.username,
          role: request.user.role,
          suspended: request.user.suspended,
          dailyMessageLimit: request.user.dailyMessageLimit
        }
      });
    } catch (error) {
      console.error("Get session error:", error.message);
      response.status(500).json({ error: "Failed to get session" });
    }
  });

  /**
   * Reset password - send reset email
   */
  app.post("/v1/auth/supabase/reset-password", async (request, response) => {
    /*
    #swagger.tags = ['Supabase Authentication']
    #swagger.description = 'Send password reset email.'
    #swagger.requestBody = {
      required: true,
      content: {
        "application/json": {
          schema: {
            type: 'object',
            required: ['email'],
            properties: {
              email: { type: 'string', format: 'email' }
            }
          }
        }
      }
    }
    #swagger.responses[200] = {
      description: 'Password reset email sent',
      content: {
        "application/json": {
          schema: {
            type: 'object',
            example: { success: true, message: 'Password reset email sent' }
          }
        }           
      }
    }
    */
    if (!isSupabaseConfigured()) {
      response.status(503).json({ error: "Supabase is not configured" });
      return;
    }

    try {
      const { email } = reqBody(request);

      if (!email) {
        response.status(400).json({ error: "Email is required" });
        return;
      }

      const { error } = await supabaseAuth.resetPassword(email);

      if (error) {
        response.status(400).json({ error });
        return;
      }

      response.status(200).json({
        success: true,
        message: "If an account with that email exists, a password reset link has been sent."
      });
    } catch (error) {
      console.error("Password reset error:", error.message);
      response.status(500).json({ error: "Failed to send reset email" });
    }
  });

  /**
   * Update password
   */
  app.post("/v1/auth/supabase/update-password", [validSupabaseSession], async (request, response) => {
    /*
    #swagger.tags = ['Supabase Authentication']
    #swagger.description = 'Update user password.'
    #swagger.security = [{ BearerAuth: [] }]
    #swagger.requestBody = {
      required: true,
      content: {
        "application/json": {
          schema: {
            type: 'object',
            required: ['newPassword'],
            properties: {
              newPassword: { type: 'string', minLength: 8 }
            }
          }
        }
      }
    }
    #swagger.responses[200] = {
      description: 'Password updated successfully',
      content: {
        "application/json": {
          schema: {
            type: 'object',
            example: { success: true, message: 'Password updated successfully' }
          }
        }           
      }
    }
    */
    try {
      const { newPassword } = reqBody(request);

      if (!newPassword) {
        response.status(400).json({ error: "New password is required" });
        return;
      }

      if (newPassword.length < 8) {
        response.status(400).json({ error: "Password must be at least 8 characters long" });
        return;
      }

      const { user, error } = await supabaseAuth.updatePassword(request.authToken, newPassword);

      if (error) {
        response.status(400).json({ error });
        return;
      }

      response.status(200).json({
        success: true,
        message: "Password updated successfully",
        user: {
          id: user.id,
          email: user.email,
          updated_at: user.updated_at
        }
      });
    } catch (error) {
      console.error("Password update error:", error.message);
      response.status(500).json({ error: "Failed to update password" });
    }
  });

  /**
   * OAuth signin - initiate OAuth flow
   */
  app.post("/v1/auth/supabase/oauth", async (request, response) => {
    /*
    #swagger.tags = ['Supabase Authentication']
    #swagger.description = 'Initiate OAuth signin flow.'
    #swagger.requestBody = {
      required: true,
      content: {
        "application/json": {
          schema: {
            type: 'object',
            required: ['provider'],
            properties: {
              provider: { type: 'string', enum: ['google', 'github', 'facebook', 'twitter'] },
              redirectTo: { type: 'string' },
              scopes: { type: 'string' }
            }
          }
        }
      }
    }
    #swagger.responses[200] = {
      description: 'OAuth flow initiated',
      content: {
        "application/json": {
          schema: {
            type: 'object',
            example: {
              url: 'https://oauth-provider.com/auth',
              provider: 'google'
            }
          }
        }           
      }
    }
    */
    if (!isSupabaseConfigured()) {
      response.status(503).json({ error: "Supabase is not configured" });
      return;
    }

    try {
      const { provider, redirectTo, scopes } = reqBody(request);

      if (!provider) {
        response.status(400).json({ error: "OAuth provider is required" });
        return;
      }

      const validProviders = ["google", "github", "facebook", "twitter", "discord", "slack"];
      if (!validProviders.includes(provider)) {
        response.status(400).json({ 
          error: `Invalid provider. Supported providers: ${validProviders.join(", ")}` 
        });
        return;
      }

      const options = {};
      if (redirectTo) options.redirectTo = redirectTo;
      if (scopes) options.scopes = scopes;

      const { data, error } = await supabaseAuth.signInWithOAuth(provider, options);

      if (error) {
        response.status(400).json({ error });
        return;
      }

      response.status(200).json({
        success: true,
        url: data.url,
        provider: provider
      });
    } catch (error) {
      console.error("OAuth signin error:", error.message);
      response.status(500).json({ error: "OAuth signin failed" });
    }
  });

  /**
   * OAuth callback handler
   */
  app.get("/v1/auth/supabase/callback", async (request, response) => {
    /*
    #swagger.tags = ['Supabase Authentication']
    #swagger.description = 'Handle OAuth callback and establish session.'
    #swagger.responses[200] = {
      description: 'OAuth callback handled successfully',
      content: {
        "application/json": {
          schema: {
            type: 'object',
            example: {
              success: true,
              user: { id: 'user_id', email: 'user@example.com' },
              session: { access_token: 'token' }
            }
          }
        }           
      }
    }
    */
    if (!isSupabaseConfigured()) {
      response.status(503).json({ error: "Supabase is not configured" });
      return;
    }

    try {
      const url = `${request.protocol}://${request.get('host')}${request.originalUrl}`;
      const { session, error } = await supabaseAuth.handleOAuthCallback(url);

      if (error || !session) {
        response.status(400).json({ error: error || "OAuth callback failed" });
        return;
      }

      // Sync with local database
      const { user: localUser, error: syncError } = await supabaseAuth.syncWithLocalUser(session.user);
      
      if (syncError) {
        console.error("Failed to sync OAuth user with local database:", syncError);
      }

      response.status(200).json({
        success: true,
        user: {
          id: session.user.id,
          email: session.user.email,
          email_confirmed: session.user.email_confirmed_at ? true : false
        },
        localUser: localUser ? {
          id: localUser.id,
          username: localUser.username,
          role: localUser.role
        } : null,
        session: {
          access_token: session.access_token,
          token_type: session.token_type,
          expires_at: session.expires_at
        }
      });
    } catch (error) {
      console.error("OAuth callback error:", error.message);
      response.status(500).json({ error: "OAuth callback failed" });
    }
  });

  /**
   * Refresh session token
   */
  app.post("/v1/auth/supabase/refresh", async (request, response) => {
    /*
    #swagger.tags = ['Supabase Authentication']
    #swagger.description = 'Refresh authentication session.'
    #swagger.requestBody = {
      required: true,
      content: {
        "application/json": {
          schema: {
            type: 'object',
            required: ['refresh_token'],
            properties: {
              refresh_token: { type: 'string' }
            }
          }
        }
      }
    }
    #swagger.responses[200] = {
      description: 'Session refreshed successfully',
      content: {
        "application/json": {
          schema: {
            type: 'object',
            example: {
              success: true,
              session: { access_token: 'new_token', expires_at: 1234567890 }
            }
          }
        }           
      }
    }
    */
    if (!isSupabaseConfigured()) {
      response.status(503).json({ error: "Supabase is not configured" });
      return;
    }

    try {
      const { refresh_token } = reqBody(request);

      if (!refresh_token) {
        response.status(400).json({ error: "Refresh token is required" });
        return;
      }

      // For server-side refresh, we'd need to implement this in the supabaseAuth utility
      // For now, return an error indicating this should be handled client-side
      response.status(501).json({ 
        error: "Session refresh should be handled client-side. Use the Supabase client's session refresh functionality." 
      });
    } catch (error) {
      console.error("Session refresh error:", error.message);
      response.status(500).json({ error: "Session refresh failed" });
    }
  });
}

module.exports = { supabaseAuthEndpoints };