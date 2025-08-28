const { getSupabaseClient, isSupabaseConfigured } = require("./client");
const { User } = require("../../models/user");
const jwt = require("jsonwebtoken");

/**
 * Supabase authentication utilities for server-side operations
 */
class SupabaseAuth {
  constructor() {
    this.client = getSupabaseClient();
  }

  /**
   * Verify Supabase JWT token and extract user information
   * @param {string} token - The JWT token from Supabase
   * @returns {Promise<Object>} User information or error
   */
  async verifyToken(token) {
    if (!this.client || !isSupabaseConfigured()) {
      return { user: null, error: "Supabase not configured" };
    }

    try {
      const { data: { user }, error } = await this.client.auth.getUser(token);
      
      if (error) {
        console.error("Supabase token verification failed:", error.message);
        return { user: null, error: error.message };
      }

      if (!user) {
        return { user: null, error: "Invalid token" };
      }

      return { user, error: null };
    } catch (error) {
      console.error("Token verification error:", error.message);
      return { user: null, error: error.message };
    }
  }

  /**
   * Sign up a new user with Supabase
   * @param {string} email - User's email
   * @param {string} password - User's password
   * @param {Object} metadata - Additional user metadata
   * @returns {Promise<Object>} Signup result
   */
  async signUpUser(email, password, metadata = {}) {
    if (!this.client || !isSupabaseConfigured()) {
      return { user: null, error: "Supabase not configured" };
    }

    try {
      const { data, error } = await this.client.auth.signUp({
        email,
        password,
        options: {
          data: {
            ...metadata,
            created_at: new Date().toISOString(),
          },
        },
      });

      if (error) {
        console.error("Supabase signup failed:", error.message);
        return { user: null, session: null, error: error.message };
      }

      return { 
        user: data.user, 
        session: data.session, 
        error: null,
        needsEmailConfirmation: !data.session 
      };
    } catch (error) {
      console.error("Signup error:", error.message);
      return { user: null, session: null, error: error.message };
    }
  }

  /**
   * Sign in a user with Supabase
   * @param {string} email - User's email
   * @param {string} password - User's password
   * @returns {Promise<Object>} Signin result
   */
  async signInUser(email, password) {
    if (!this.client || !isSupabaseConfigured()) {
      return { user: null, session: null, error: "Supabase not configured" };
    }

    try {
      const { data, error } = await this.client.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        console.error("Supabase signin failed:", error.message);
        return { user: null, session: null, error: error.message };
      }

      return { user: data.user, session: data.session, error: null };
    } catch (error) {
      console.error("Signin error:", error.message);
      return { user: null, session: null, error: error.message };
    }
  }

  /**
   * Sign out the current user
   * @param {string} token - The access token to sign out
   * @returns {Promise<Object>} Signout result
   */
  async signOutUser(token) {
    if (!this.client || !isSupabaseConfigured()) {
      return { error: "Supabase not configured" };
    }

    try {
      // Set the session for this client instance
      await this.client.auth.setSession({
        access_token: token,
        refresh_token: "", // We might not have this on server
      });

      const { error } = await this.client.auth.signOut();
      
      if (error) {
        console.error("Supabase signout failed:", error.message);
        return { error: error.message };
      }

      return { error: null };
    } catch (error) {
      console.error("Signout error:", error.message);
      return { error: error.message };
    }
  }

  /**
   * Get user session from token
   * @param {string} token - The access token
   * @returns {Promise<Object>} Session information
   */
  async getSession(token) {
    if (!this.client || !isSupabaseConfigured()) {
      return { session: null, error: "Supabase not configured" };
    }

    try {
      const { data: { user }, error } = await this.client.auth.getUser(token);
      
      if (error || !user) {
        return { session: null, error: error?.message || "Invalid session" };
      }

      // Create a session-like object with available information
      const session = {
        user,
        access_token: token,
        token_type: "bearer",
        expires_at: user.email_confirmed_at,
      };

      return { session, error: null };
    } catch (error) {
      console.error("Get session error:", error.message);
      return { session: null, error: error.message };
    }
  }

  /**
   * Send password reset email
   * @param {string} email - User's email
   * @returns {Promise<Object>} Reset result
   */
  async resetPassword(email) {
    if (!this.client || !isSupabaseConfigured()) {
      return { error: "Supabase not configured" };
    }

    try {
      const { error } = await this.client.auth.resetPasswordForEmail(email, {
        redirectTo: `${process.env.SERVER_HOST || 'http://localhost:3001'}/auth/reset-password`,
      });

      if (error) {
        console.error("Password reset failed:", error.message);
        return { error: error.message };
      }

      return { error: null };
    } catch (error) {
      console.error("Reset password error:", error.message);
      return { error: error.message };
    }
  }

  /**
   * Update user password
   * @param {string} token - Current access token
   * @param {string} newPassword - New password
   * @returns {Promise<Object>} Update result
   */
  async updatePassword(token, newPassword) {
    if (!this.client || !isSupabaseConfigured()) {
      return { error: "Supabase not configured" };
    }

    try {
      // Set the session for this client instance
      await this.client.auth.setSession({
        access_token: token,
        refresh_token: "", // We might not have this on server
      });

      const { data, error } = await this.client.auth.updateUser({
        password: newPassword,
      });

      if (error) {
        console.error("Password update failed:", error.message);
        return { user: null, error: error.message };
      }

      return { user: data.user, error: null };
    } catch (error) {
      console.error("Update password error:", error.message);
      return { user: null, error: error.message };
    }
  }

  /**
   * Sync Supabase user with local database
   * @param {Object} supabaseUser - The Supabase user object
   * @returns {Promise<Object>} Sync result with local user
   */
  async syncWithLocalUser(supabaseUser) {
    if (!supabaseUser) {
      return { user: null, error: "No Supabase user provided" };
    }

    try {
      // Check if user exists in local database by email or Supabase ID
      let localUser = await User.get({ 
        $or: [
          { email: supabaseUser.email },
          { supabase_id: supabaseUser.id }
        ]
      });

      if (!localUser) {
        // Create new local user from Supabase user
        const username = supabaseUser.email?.split('@')[0] || `user_${Date.now()}`;
        const userData = {
          username,
          email: supabaseUser.email,
          supabase_id: supabaseUser.id,
          role: "default",
          provider: "supabase",
          // No password needed for Supabase users
          password: null,
          email_verified: supabaseUser.email_confirmed_at ? true : false,
          created_via_supabase: true,
        };

        // Note: We'll need to modify the User.create method to handle Supabase users
        const createResult = await this.createLocalSupabaseUser(userData);
        if (createResult.error) {
          return { user: null, error: createResult.error };
        }
        localUser = createResult.user;
      } else if (!localUser.supabase_id) {
        // Update existing local user with Supabase ID
        await User._update(localUser.id, { 
          supabase_id: supabaseUser.id,
          provider: "supabase",
          email_verified: supabaseUser.email_confirmed_at ? true : false,
        });
        localUser = await User.get({ id: localUser.id });
      }

      return { user: localUser, error: null };
    } catch (error) {
      console.error("Error syncing Supabase user with local database:", error.message);
      return { user: null, error: error.message };
    }
  }

  /**
   * Create local user for Supabase authentication
   * This is a helper method that works with Supabase users who don't have passwords
   * @param {Object} userData - User data from Supabase
   * @returns {Promise<Object>} Creation result
   */
  async createLocalSupabaseUser(userData) {
    try {
      // We need to create a user without password validation for Supabase users
      const user = await prisma.users.create({
        data: {
          username: userData.username,
          email: userData.email,
          supabase_id: userData.supabase_id,
          role: userData.role || "default",
          provider: userData.provider || "supabase",
          email_verified: userData.email_verified || false,
          created_via_supabase: true,
          // For Supabase users, we don't store passwords
          password: null,
        },
      });
      
      return { user: User.filterFields(user), error: null };
    } catch (error) {
      console.error("Failed to create Supabase user in local database:", error.message);
      return { user: null, error: error.message };
    }
  }

  /**
   * Sign in with OAuth provider
   * @param {string} provider - OAuth provider (google, github, etc.)
   * @param {Object} options - Additional options
   * @returns {Promise<Object>} OAuth signin result
   */
  async signInWithOAuth(provider, options = {}) {
    if (!this.client || !isSupabaseConfigured()) {
      return { data: null, error: "Supabase not configured" };
    }

    try {
      const { data, error } = await this.client.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${process.env.SERVER_HOST || 'http://localhost:3001'}/auth/callback`,
          ...options,
        },
      });

      if (error) {
        console.error(`OAuth signin with ${provider} failed:`, error.message);
        return { data: null, error: error.message };
      }

      return { data, error: null };
    } catch (error) {
      console.error("OAuth signin error:", error.message);
      return { data: null, error: error.message };
    }
  }

  /**
   * Handle OAuth callback and extract session
   * @param {string} url - The callback URL with auth parameters
   * @returns {Promise<Object>} Session extraction result
   */
  async handleOAuthCallback(url) {
    if (!this.client || !isSupabaseConfigured()) {
      return { session: null, error: "Supabase not configured" };
    }

    try {
      const { data, error } = await this.client.auth.getSessionFromUrl(url);
      
      if (error) {
        console.error("OAuth callback failed:", error.message);
        return { session: null, error: error.message };
      }

      return { session: data.session, error: null };
    } catch (error) {
      console.error("OAuth callback error:", error.message);
      return { session: null, error: error.message };
    }
  }
}

// Create singleton instance
const supabaseAuth = new SupabaseAuth();

module.exports = {
  SupabaseAuth,
  supabaseAuth,
};