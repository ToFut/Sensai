import { useState, useEffect, useCallback } from 'react';
import { useSupabaseAuth as useSupabaseAuthContext } from '@/contexts/SupabaseAuthContext';
import { supabaseAuth } from '@/utils/supabase';

/**
 * Custom hook for Supabase authentication
 * Provides convenient methods and state for authentication operations
 * This can be used as an alternative to the context API or for specific authentication needs
 */
export const useSupabaseAuth = () => {
  // Return the context if available
  return useSupabaseAuthContext();
};

/**
 * Hook for authentication status checking
 * Provides minimal authentication state without full context
 */
export const useSupabaseAuthStatus = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    const checkAuthStatus = async () => {
      try {
        const { data: { session }, error } = await supabaseAuth.getCurrentSession();
        
        if (mounted) {
          if (error) {
            console.error('Error checking auth status:', error);
            setIsAuthenticated(false);
            setUser(null);
          } else {
            setIsAuthenticated(!!session);
            setUser(session?.user || null);
          }
          setLoading(false);
        }
      } catch (error) {
        if (mounted) {
          console.error('Error in auth status check:', error);
          setIsAuthenticated(false);
          setUser(null);
          setLoading(false);
        }
      }
    };

    checkAuthStatus();

    return () => {
      mounted = false;
    };
  }, []);

  return { isAuthenticated, user, loading };
};

/**
 * Hook for managing authentication forms
 * Provides form state and validation helpers
 */
export const useSupabaseAuthForm = (initialState = {}) => {
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    ...initialState
  });
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  /**
   * Update form field value
   */
  const updateField = useCallback((name, value) => {
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    
    // Clear error when user starts typing
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  }, [errors]);

  /**
   * Handle form input changes
   */
  const handleInputChange = useCallback((e) => {
    const { name, value } = e.target;
    updateField(name, value);
  }, [updateField]);

  /**
   * Validate email format
   */
  const validateEmail = useCallback((email) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }, []);

  /**
   * Validate password strength
   */
  const validatePassword = useCallback((password) => {
    const minLength = 8;
    const hasLowerCase = /[a-z]/.test(password);
    const hasUpperCase = /[A-Z]/.test(password);
    const hasNumbers = /\d/.test(password);
    
    return {
      isValid: password.length >= minLength && hasLowerCase && hasUpperCase && hasNumbers,
      minLength: password.length >= minLength,
      hasLowerCase,
      hasUpperCase,
      hasNumbers
    };
  }, []);

  /**
   * Validate login form
   */
  const validateLoginForm = useCallback(() => {
    const newErrors = {};
    
    if (!formData.email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!validateEmail(formData.email)) {
      newErrors.email = 'Please enter a valid email address';
    }
    
    if (!formData.password.trim()) {
      newErrors.password = 'Password is required';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, [formData.email, formData.password, validateEmail]);

  /**
   * Validate signup form
   */
  const validateSignupForm = useCallback((includeConfirmPassword = true) => {
    const newErrors = {};
    
    if (!formData.email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!validateEmail(formData.email)) {
      newErrors.email = 'Please enter a valid email address';
    }
    
    if (!formData.password.trim()) {
      newErrors.password = 'Password is required';
    } else {
      const passwordValidation = validatePassword(formData.password);
      if (!passwordValidation.isValid) {
        newErrors.password = 'Password must be at least 8 characters long and contain uppercase, lowercase, and numbers';
      }
    }
    
    if (includeConfirmPassword) {
      if (!formData.confirmPassword.trim()) {
        newErrors.confirmPassword = 'Please confirm your password';
      } else if (formData.password !== formData.confirmPassword) {
        newErrors.confirmPassword = 'Passwords do not match';
      }
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, [formData.email, formData.password, formData.confirmPassword, validateEmail, validatePassword]);

  /**
   * Reset form to initial state
   */
  const resetForm = useCallback(() => {
    setFormData({
      email: '',
      password: '',
      confirmPassword: '',
      ...initialState
    });
    setErrors({});
    setIsSubmitting(false);
  }, [initialState]);

  /**
   * Set form error
   */
  const setFormError = useCallback((field, message) => {
    setErrors(prev => ({
      ...prev,
      [field]: message
    }));
  }, []);

  /**
   * Clear form errors
   */
  const clearErrors = useCallback(() => {
    setErrors({});
  }, []);

  return {
    formData,
    errors,
    isSubmitting,
    setIsSubmitting,
    updateField,
    handleInputChange,
    validateEmail,
    validatePassword,
    validateLoginForm,
    validateSignupForm,
    resetForm,
    setFormError,
    clearErrors
  };
};

/**
 * Hook for OAuth authentication
 */
export const useSupabaseOAuth = () => {
  const { signInWithOAuth } = useSupabaseAuth();
  const [oauthLoading, setOauthLoading] = useState(false);
  const [oauthError, setOauthError] = useState(null);

  /**
   * Handle OAuth sign in
   */
  const handleOAuthSignIn = useCallback(async (provider, options = {}) => {
    setOauthLoading(true);
    setOauthError(null);

    try {
      const { error } = await signInWithOAuth(provider, options);
      
      if (error) {
        setOauthError(`${provider} authentication failed: ${error}`);
      }
    } catch (error) {
      setOauthError(`An error occurred during ${provider} authentication`);
    } finally {
      setOauthLoading(false);
    }
  }, [signInWithOAuth]);

  /**
   * Clear OAuth error
   */
  const clearOAuthError = useCallback(() => {
    setOauthError(null);
  }, []);

  return {
    oauthLoading,
    oauthError,
    handleOAuthSignIn,
    clearOAuthError
  };
};

/**
 * Hook for password reset functionality
 */
export const useSupabasePasswordReset = () => {
  const { resetPassword, updatePassword } = useSupabaseAuth();
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState(null);
  const [resetSuccess, setResetSuccess] = useState(false);

  /**
   * Send password reset email
   */
  const sendResetEmail = useCallback(async (email) => {
    setResetLoading(true);
    setResetError(null);
    setResetSuccess(false);

    try {
      const { error } = await resetPassword(email);
      
      if (error) {
        setResetError(error);
      } else {
        setResetSuccess(true);
      }
    } catch (error) {
      setResetError('An error occurred while sending reset email');
    } finally {
      setResetLoading(false);
    }
  }, [resetPassword]);

  /**
   * Update user password
   */
  const changePassword = useCallback(async (newPassword) => {
    setResetLoading(true);
    setResetError(null);

    try {
      const { error } = await updatePassword(newPassword);
      
      if (error) {
        setResetError(error);
        return false;
      } else {
        setResetSuccess(true);
        return true;
      }
    } catch (error) {
      setResetError('An error occurred while updating password');
      return false;
    } finally {
      setResetLoading(false);
    }
  }, [updatePassword]);

  /**
   * Clear reset state
   */
  const clearResetState = useCallback(() => {
    setResetError(null);
    setResetSuccess(false);
  }, []);

  return {
    resetLoading,
    resetError,
    resetSuccess,
    sendResetEmail,
    changePassword,
    clearResetState
  };
};

/**
 * Hook for user profile management
 */
export const useSupabaseProfile = () => {
  const { getProfile, updateProfile, user } = useSupabaseAuth();
  const [profile, setProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState(null);

  /**
   * Load user profile
   */
  const loadProfile = useCallback(async () => {
    if (!user) return;

    setProfileLoading(true);
    setProfileError(null);

    try {
      const { data, error } = await getProfile();
      
      if (error) {
        setProfileError(error);
      } else {
        setProfile(data);
      }
    } catch (error) {
      setProfileError('Failed to load profile');
    } finally {
      setProfileLoading(false);
    }
  }, [user, getProfile]);

  /**
   * Update user profile
   */
  const saveProfile = useCallback(async (updates) => {
    setProfileLoading(true);
    setProfileError(null);

    try {
      const { data, error } = await updateProfile(updates);
      
      if (error) {
        setProfileError(error);
        return false;
      } else {
        setProfile(data);
        return true;
      }
    } catch (error) {
      setProfileError('Failed to update profile');
      return false;
    } finally {
      setProfileLoading(false);
    }
  }, [updateProfile]);

  // Load profile when user changes
  useEffect(() => {
    if (user) {
      loadProfile();
    } else {
      setProfile(null);
    }
  }, [user, loadProfile]);

  return {
    profile,
    profileLoading,
    profileError,
    loadProfile,
    saveProfile
  };
};

/**
 * Hook for session management
 */
export const useSupabaseSession = () => {
  const { session, refreshSession } = useSupabaseAuth();
  const [sessionLoading, setSessionLoading] = useState(false);

  /**
   * Refresh the current session
   */
  const handleRefreshSession = useCallback(async () => {
    setSessionLoading(true);
    
    try {
      await refreshSession();
    } catch (error) {
      console.error('Session refresh failed:', error);
    } finally {
      setSessionLoading(false);
    }
  }, [refreshSession]);

  /**
   * Check if session is expired
   */
  const isSessionExpired = useCallback(() => {
    if (!session?.expires_at) return false;
    return Date.now() >= session.expires_at * 1000;
  }, [session]);

  /**
   * Get time until session expires
   */
  const getTimeUntilExpiry = useCallback(() => {
    if (!session?.expires_at) return null;
    const expiryTime = session.expires_at * 1000;
    const timeRemaining = expiryTime - Date.now();
    return Math.max(0, timeRemaining);
  }, [session]);

  return {
    session,
    sessionLoading,
    isSessionExpired,
    getTimeUntilExpiry,
    refreshSession: handleRefreshSession
  };
};

export default useSupabaseAuth;