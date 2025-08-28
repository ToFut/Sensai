const { createClient } = require("@supabase/supabase-js");

/**
 * Supabase client configuration and initialization
 */
class SupabaseClient {
  constructor() {
    this.client = null;
    this.initialized = false;
  }

  /**
   * Initialize Supabase client with environment variables
   * @returns {Object} Supabase client instance
   */
  init() {
    if (this.initialized && this.client) {
      return this.client;
    }

    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseAnonKey) {
      console.warn("Supabase configuration missing. Please set SUPABASE_URL and SUPABASE_ANON_KEY environment variables.");
      return null;
    }

    try {
      this.client = createClient(supabaseUrl, supabaseAnonKey, {
        auth: {
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
        },
        db: {
          schema: "public",
        },
      });

      this.initialized = true;
      console.log("Supabase client initialized successfully");
      return this.client;
    } catch (error) {
      console.error("Failed to initialize Supabase client:", error.message);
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
    return !!(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY);
  }

  /**
   * Get Supabase configuration status
   * @returns {Object} Configuration status object
   */
  getConfigStatus() {
    return {
      configured: this.isConfigured(),
      initialized: this.initialized,
      url: process.env.SUPABASE_URL ? "Set" : "Not set",
      anonKey: process.env.SUPABASE_ANON_KEY ? "Set" : "Not set",
    };
  }
}

// Create singleton instance
const supabaseClient = new SupabaseClient();

module.exports = {
  SupabaseClient,
  getSupabaseClient: () => supabaseClient.getClient(),
  isSupabaseConfigured: () => supabaseClient.isConfigured(),
  getSupabaseConfigStatus: () => supabaseClient.getConfigStatus(),
};