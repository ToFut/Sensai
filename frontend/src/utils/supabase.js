import { createClient } from '@supabase/supabase-js';

/**
 * Frontend Supabase client configuration and utilities
 */
class SupabaseClientManager {
  constructor() {
    this.client = null;
    this.initialized = false;
    this.authCallbacks = new Set();
  }

  /**
   * Initialize Supabase client with environment variables
   * @returns {Object} Supabase client instance
   */
  init() {
    if (this.initialized && this.client) {
      return this.client;
    }

    // Try to get Supabase config from environment or window object
    const supabaseUrl = 
      import.meta.env.VITE_SUPABASE_URL || 
      window?.SUPABASE_URL;
    
    const supabaseAnonKey = 
      import.meta.env.VITE_SUPABASE_ANON_KEY || 
      window?.SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseAnonKey) {
      console.warn('Supabase configuration missing. Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY environment variables.');
      return null;
    }

    try {
      this.client = createClient(supabaseUrl, supabaseAnonKey, {
        auth: {
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: true,
          flowType: 'pkce'
        },
        db: {
          schema: 'public'
        },
        global: {
          headers: {
            'X-Client-Info': 'anything-llm-frontend'
          }
        }
      });

      // Set up auth state change listener
      this.client.auth.onAuthStateChange((event, session) => {
        console.log('Supabase auth state changed:', event, session?.user?.email);
        
        // Notify all registered callbacks
        this.authCallbacks.forEach(callback => {
          try {
            callback(event, session);
          } catch (error) {
            console.error('Error in auth callback:', error);
          }
        });
      });

      this.initialized = true;
      console.log('Supabase client initialized successfully');
      return this.client;
    } catch (error) {
      console.error('Failed to initialize Supabase client:', error.message);
      return null;
    }
  }

  /**
   * Get the initialized client instance
   * @returns {Object|null} Supabase client or null if not initialized
   */
  getClient() {
    if (!this.initialized) {
      return this.init();
    }
    return this.client;
  }

  /**
   * Check if Supabase is properly configured
   * @returns {boolean} True if configured, false otherwise
   */
  isConfigured() {
    const supabaseUrl = 
      import.meta.env.VITE_SUPABASE_URL || 
      window?.SUPABASE_URL;
    
    const supabaseAnonKey = 
      import.meta.env.VITE_SUPABASE_ANON_KEY || 
      window?.SUPABASE_ANON_KEY;

    return !!(supabaseUrl && supabaseAnonKey);
  }

  /**
   * Add auth state change callback
   * @param {Function} callback - Function to call on auth state change
   */
  onAuthStateChange(callback) {
    this.authCallbacks.add(callback);
    
    // Return unsubscribe function
    return () => {
      this.authCallbacks.delete(callback);
    };
  }

  /**
   * Get current session
   * @returns {Promise<Object>} Current session
   */
  async getCurrentSession() {
    const client = this.getClient();
    if (!client) return { data: { session: null }, error: 'Supabase not configured' };

    try {
      return await client.auth.getSession();
    } catch (error) {
      console.error('Error getting current session:', error);
      return { data: { session: null }, error: error.message };
    }
  }

  /**
   * Sign up with email and password
   * @param {string} email - User email
   * @param {string} password - User password
   * @param {Object} options - Additional options
   * @returns {Promise<Object>} Signup result
   */
  async signUp(email, password, options = {}) {
    const client = this.getClient();
    if (!client) return { data: null, error: 'Supabase not configured' };

    try {
      return await client.auth.signUp({
        email,
        password,
        options: {
          data: options.metadata || {},
          emailRedirectTo: options.emailRedirectTo
        }
      });
    } catch (error) {
      console.error('Signup error:', error);
      return { data: null, error: error.message };
    }
  }

  /**
   * Sign in with email and password
   * @param {string} email - User email
   * @param {string} password - User password
   * @returns {Promise<Object>} Signin result
   */
  async signIn(email, password) {
    const client = this.getClient();
    if (!client) return { data: null, error: 'Supabase not configured' };

    try {
      return await client.auth.signInWithPassword({
        email,
        password
      });
    } catch (error) {
      console.error('Signin error:', error);
      return { data: null, error: error.message };
    }
  }

  /**
   * Sign in with OAuth provider
   * @param {string} provider - OAuth provider (google, github, etc.)
   * @param {Object} options - Additional options
   * @returns {Promise<Object>} OAuth signin result
   */
  async signInWithOAuth(provider, options = {}) {
    const client = this.getClient();
    if (!client) return { data: null, error: 'Supabase not configured' };

    try {
      return await client.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
          ...options
        }
      });
    } catch (error) {
      console.error('OAuth signin error:', error);
      return { data: null, error: error.message };
    }
  }

  /**
   * Sign out current user
   * @returns {Promise<Object>} Signout result
   */
  async signOut() {
    const client = this.getClient();
    if (!client) return { error: 'Supabase not configured' };

    try {
      return await client.auth.signOut();
    } catch (error) {
      console.error('Signout error:', error);
      return { error: error.message };
    }
  }

  /**
   * Reset password
   * @param {string} email - User email
   * @returns {Promise<Object>} Reset result
   */
  async resetPassword(email) {
    const client = this.getClient();
    if (!client) return { error: 'Supabase not configured' };

    try {
      return await client.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/reset-password`
      });
    } catch (error) {
      console.error('Password reset error:', error);
      return { error: error.message };
    }
  }

  /**
   * Update user password
   * @param {string} password - New password
   * @returns {Promise<Object>} Update result
   */
  async updatePassword(password) {
    const client = this.getClient();
    if (!client) return { data: null, error: 'Supabase not configured' };

    try {
      return await client.auth.updateUser({ password });
    } catch (error) {
      console.error('Password update error:', error);
      return { data: null, error: error.message };
    }
  }

  /**
   * Update user metadata
   * @param {Object} data - User metadata to update
   * @returns {Promise<Object>} Update result
   */
  async updateUser(data) {
    const client = this.getClient();
    if (!client) return { data: null, error: 'Supabase not configured' };

    try {
      return await client.auth.updateUser({ data });
    } catch (error) {
      console.error('User update error:', error);
      return { data: null, error: error.message };
    }
  }

  /**
   * Refresh current session
   * @returns {Promise<Object>} Refresh result
   */
  async refreshSession() {
    const client = this.getClient();
    if (!client) return { data: null, error: 'Supabase not configured' };

    try {
      return await client.auth.refreshSession();
    } catch (error) {
      console.error('Session refresh error:', error);
      return { data: null, error: error.message };
    }
  }

  /**
   * Get user profile from database
   * @returns {Promise<Object>} User profile data
   */
  async getUserProfile() {
    const client = this.getClient();
    if (!client) return { data: null, error: 'Supabase not configured' };

    try {
      const { data: { session }, error: sessionError } = await client.auth.getSession();
      if (sessionError || !session) {
        return { data: null, error: sessionError?.message || 'No active session' };
      }

      const { data, error } = await client
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .single();

      return { data, error: error?.message };
    } catch (error) {
      console.error('Get user profile error:', error);
      return { data: null, error: error.message };
    }
  }

  /**
   * Update user profile in database
   * @param {Object} updates - Profile updates
   * @returns {Promise<Object>} Update result
   */
  async updateUserProfile(updates) {
    const client = this.getClient();
    if (!client) return { data: null, error: 'Supabase not configured' };

    try {
      const { data: { session }, error: sessionError } = await client.auth.getSession();
      if (sessionError || !session) {
        return { data: null, error: sessionError?.message || 'No active session' };
      }

      const { data, error } = await client
        .from('profiles')
        .upsert({ 
          id: session.user.id, 
          updated_at: new Date().toISOString(),
          ...updates 
        })
        .select()
        .single();

      return { data, error: error?.message };
    } catch (error) {
      console.error('Update user profile error:', error);
      return { data: null, error: error.message };
    }
  }
}

// Create singleton instance
const supabaseManager = new SupabaseClientManager();

// Export both the manager and convenient functions
export const supabase = supabaseManager.getClient();
export const isSupabaseConfigured = () => supabaseManager.isConfigured();
export const onSupabaseAuthStateChange = (callback) => supabaseManager.onAuthStateChange(callback);

// Auth utility functions
export const supabaseAuth = {
  getCurrentSession: () => supabaseManager.getCurrentSession(),
  signUp: (email, password, options) => supabaseManager.signUp(email, password, options),
  signIn: (email, password) => supabaseManager.signIn(email, password),
  signInWithOAuth: (provider, options) => supabaseManager.signInWithOAuth(provider, options),
  signOut: () => supabaseManager.signOut(),
  resetPassword: (email) => supabaseManager.resetPassword(email),
  updatePassword: (password) => supabaseManager.updatePassword(password),
  updateUser: (data) => supabaseManager.updateUser(data),
  refreshSession: () => supabaseManager.refreshSession(),
  getUserProfile: () => supabaseManager.getUserProfile(),
  updateUserProfile: (updates) => supabaseManager.updateUserProfile(updates)
};

export default supabaseManager;