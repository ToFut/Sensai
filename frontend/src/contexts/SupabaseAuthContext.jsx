import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabaseAuth, onSupabaseAuthStateChange, isSupabaseConfigured } from '@/utils/supabase';
import { useToast } from '@/hooks/useToast';
import Paths from '@/utils/paths';

/**
 * Supabase Authentication Context
 * Provides centralized authentication state management for Supabase users
 */
const SupabaseAuthContext = createContext({
  // Auth state
  user: null,
  session: null,
  loading: true,
  isAuthenticated: false,
  isConfigured: false,
  
  // Auth actions
  signUp: async () => ({ data: null, error: 'Not implemented' }),
  signIn: async () => ({ data: null, error: 'Not implemented' }),
  signOut: async () => ({ error: 'Not implemented' }),
  signInWithOAuth: async () => ({ data: null, error: 'Not implemented' }),
  resetPassword: async () => ({ error: 'Not implemented' }),
  updatePassword: async () => ({ data: null, error: 'Not implemented' }),
  refreshSession: async () => ({ data: null, error: 'Not implemented' }),
  
  // Profile actions
  updateProfile: async () => ({ data: null, error: 'Not implemented' }),
  getProfile: async () => ({ data: null, error: 'Not implemented' }),
});

/**
 * Hook to use Supabase auth context
 * @returns {Object} Auth context value
 */
export const useSupabaseAuth = () => {
  const context = useContext(SupabaseAuthContext);
  if (context === undefined) {
    throw new Error('useSupabaseAuth must be used within a SupabaseAuthProvider');
  }
  return context;
};

/**
 * Supabase Authentication Provider Component
 * @param {Object} props - Component props
 * @param {React.ReactNode} props.children - Child components
 * @returns {JSX.Element} Provider component
 */
export const SupabaseAuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const { showToast } = useToast();

  const isConfigured = isSupabaseConfigured();
  const isAuthenticated = !!(session && user);

  /**
   * Initialize auth state on component mount
   */
  useEffect(() => {
    if (!isConfigured) {
      setLoading(false);
      return;
    }

    // Get initial session
    const initializeAuth = async () => {
      try {
        const { data: { session: currentSession }, error } = await supabaseAuth.getCurrentSession();
        
        if (error) {
          console.error('Error getting initial session:', error);
        } else if (currentSession) {
          setSession(currentSession);
          setUser(currentSession.user);
          await loadUserProfile(currentSession.user.id);
        }
      } catch (error) {
        console.error('Error initializing auth:', error);
      } finally {
        setLoading(false);
      }
    };

    initializeAuth();

    // Set up auth state change listener
    const unsubscribe = onSupabaseAuthStateChange(async (event, session) => {
      console.log('Auth state changed:', event, session?.user?.email);
      
      setSession(session);
      setUser(session?.user || null);
      
      if (session?.user) {
        await loadUserProfile(session.user.id);
      } else {
        setProfile(null);
      }
      
      setLoading(false);

      // Handle auth events
      switch (event) {
        case 'SIGNED_IN':
          showToast('Successfully signed in!', 'success');
          break;
        case 'SIGNED_OUT':
          showToast('Signed out successfully', 'success');
          break;
        case 'TOKEN_REFRESHED':
          console.log('Session token refreshed');
          break;
        case 'USER_UPDATED':
          showToast('Profile updated successfully', 'success');
          break;
        case 'PASSWORD_RECOVERY':
          showToast('Password recovery email sent', 'success');
          break;
        default:
          break;
      }
    });

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [isConfigured, showToast]);

  /**
   * Load user profile from database
   * @param {string} userId - User ID
   */
  const loadUserProfile = async (userId) => {
    if (!userId) return;

    try {
      const { data: profileData, error } = await supabaseAuth.getUserProfile();
      if (error) {
        console.warn('Could not load user profile:', error);
      } else {
        setProfile(profileData);
      }
    } catch (error) {
      console.error('Error loading user profile:', error);
    }
  };

  /**
   * Sign up a new user
   * @param {string} email - User email
   * @param {string} password - User password
   * @param {Object} options - Additional options
   * @returns {Promise<Object>} Signup result
   */
  const signUp = async (email, password, options = {}) => {
    if (!isConfigured) {
      return { data: null, error: 'Supabase is not configured' };
    }

    setLoading(true);
    
    try {
      const result = await supabaseAuth.signUp(email, password, {
        metadata: options.metadata,
        emailRedirectTo: options.emailRedirectTo || `${window.location.origin}/auth/verify`
      });

      if (result.error) {
        showToast(result.error, 'error');
      } else if (result.data && !result.data.session) {
        showToast('Please check your email to confirm your account', 'success');
      }

      return result;
    } catch (error) {
      const errorMessage = 'An unexpected error occurred during signup';
      showToast(errorMessage, 'error');
      return { data: null, error: errorMessage };
    } finally {
      setLoading(false);
    }
  };

  /**
   * Sign in a user
   * @param {string} email - User email
   * @param {string} password - User password
   * @returns {Promise<Object>} Signin result
   */
  const signIn = async (email, password) => {
    if (!isConfigured) {
      return { data: null, error: 'Supabase is not configured' };
    }

    setLoading(true);

    try {
      const result = await supabaseAuth.signIn(email, password);

      if (result.error) {
        let errorMessage = result.error;
        
        // Provide user-friendly error messages
        if (result.error.includes('Invalid login credentials')) {
          errorMessage = 'Invalid email or password';
        } else if (result.error.includes('Email not confirmed')) {
          errorMessage = 'Please confirm your email address before signing in';
        }

        showToast(errorMessage, 'error');
      }

      return result;
    } catch (error) {
      const errorMessage = 'An unexpected error occurred during signin';
      showToast(errorMessage, 'error');
      return { data: null, error: errorMessage };
    } finally {
      setLoading(false);
    }
  };

  /**
   * Sign in with OAuth provider
   * @param {string} provider - OAuth provider
   * @param {Object} options - Additional options
   * @returns {Promise<Object>} OAuth signin result
   */
  const signInWithOAuth = async (provider, options = {}) => {
    if (!isConfigured) {
      return { data: null, error: 'Supabase is not configured' };
    }

    try {
      const result = await supabaseAuth.signInWithOAuth(provider, options);

      if (result.error) {
        showToast(`OAuth signin failed: ${result.error}`, 'error');
      }

      return result;
    } catch (error) {
      const errorMessage = `An error occurred during ${provider} signin`;
      showToast(errorMessage, 'error');
      return { data: null, error: errorMessage };
    }
  };

  /**
   * Sign out the current user
   * @returns {Promise<Object>} Signout result
   */
  const signOut = async () => {
    if (!isConfigured) {
      return { error: 'Supabase is not configured' };
    }

    setLoading(true);

    try {
      const result = await supabaseAuth.signOut();

      if (result.error) {
        showToast(`Sign out failed: ${result.error}`, 'error');
      } else {
        // Clear local state
        setUser(null);
        setSession(null);
        setProfile(null);
        
        // Redirect to home or login page
        window.location.href = Paths.home();
      }

      return result;
    } catch (error) {
      const errorMessage = 'An error occurred during sign out';
      showToast(errorMessage, 'error');
      return { error: errorMessage };
    } finally {
      setLoading(false);
    }
  };

  /**
   * Reset user password
   * @param {string} email - User email
   * @returns {Promise<Object>} Reset result
   */
  const resetPassword = async (email) => {
    if (!isConfigured) {
      return { error: 'Supabase is not configured' };
    }

    try {
      const result = await supabaseAuth.resetPassword(email);

      if (result.error) {
        showToast(`Password reset failed: ${result.error}`, 'error');
      } else {
        showToast('Password reset email sent successfully', 'success');
      }

      return result;
    } catch (error) {
      const errorMessage = 'An error occurred while sending password reset email';
      showToast(errorMessage, 'error');
      return { error: errorMessage };
    }
  };

  /**
   * Update user password
   * @param {string} password - New password
   * @returns {Promise<Object>} Update result
   */
  const updatePassword = async (password) => {
    if (!isConfigured) {
      return { data: null, error: 'Supabase is not configured' };
    }

    try {
      const result = await supabaseAuth.updatePassword(password);

      if (result.error) {
        showToast(`Password update failed: ${result.error}`, 'error');
      } else {
        showToast('Password updated successfully', 'success');
      }

      return result;
    } catch (error) {
      const errorMessage = 'An error occurred while updating password';
      showToast(errorMessage, 'error');
      return { data: null, error: errorMessage };
    }
  };

  /**
   * Refresh the current session
   * @returns {Promise<Object>} Refresh result
   */
  const refreshSession = async () => {
    if (!isConfigured) {
      return { data: null, error: 'Supabase is not configured' };
    }

    try {
      const result = await supabaseAuth.refreshSession();

      if (result.error) {
        console.error('Session refresh failed:', result.error);
      }

      return result;
    } catch (error) {
      console.error('Error refreshing session:', error);
      return { data: null, error: error.message };
    }
  };

  /**
   * Update user profile
   * @param {Object} updates - Profile updates
   * @returns {Promise<Object>} Update result
   */
  const updateProfile = async (updates) => {
    if (!isConfigured) {
      return { data: null, error: 'Supabase is not configured' };
    }

    try {
      const result = await supabaseAuth.updateUserProfile(updates);

      if (result.error) {
        showToast(`Profile update failed: ${result.error}`, 'error');
      } else {
        setProfile(result.data);
        showToast('Profile updated successfully', 'success');
      }

      return result;
    } catch (error) {
      const errorMessage = 'An error occurred while updating profile';
      showToast(errorMessage, 'error');
      return { data: null, error: errorMessage };
    }
  };

  /**
   * Get user profile
   * @returns {Promise<Object>} Profile data
   */
  const getProfile = async () => {
    if (!isConfigured) {
      return { data: null, error: 'Supabase is not configured' };
    }

    try {
      const result = await supabaseAuth.getUserProfile();

      if (result.data) {
        setProfile(result.data);
      }

      return result;
    } catch (error) {
      console.error('Error getting profile:', error);
      return { data: null, error: error.message };
    }
  };

  // Context value
  const contextValue = {
    // Auth state
    user,
    session,
    profile,
    loading,
    isAuthenticated,
    isConfigured,
    
    // Auth actions
    signUp,
    signIn,
    signOut,
    signInWithOAuth,
    resetPassword,
    updatePassword,
    refreshSession,
    
    // Profile actions
    updateProfile,
    getProfile,
  };

  return (
    <SupabaseAuthContext.Provider value={contextValue}>
      {children}
    </SupabaseAuthContext.Provider>
  );
};

export default SupabaseAuthContext;