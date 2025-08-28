const { supabaseAuth } = require("../supabase/auth");
const { isSupabaseConfigured } = require("../supabase/client");
const { SystemSettings } = require("../../models/systemSettings");

/**
 * Middleware to validate Supabase authentication sessions
 * This middleware checks for a valid Supabase session and syncs the user with local database
 * @param {Object} request - Express request object
 * @param {Object} response - Express response object
 * @param {Function} next - Express next function
 */
async function validSupabaseSession(request, response, next) {
  // Check if Supabase is configured
  if (!isSupabaseConfigured()) {
    response.status(503).json({
      error: "Supabase authentication is not configured",
      configured: false
    });
    return;
  }

  // Check system settings for Supabase auth enablement
  const multiUserMode = await SystemSettings.isMultiUserMode();
  const supabaseEnabled = await SystemSettings.get({ label: "supabase_auth_enabled" });
  
  response.locals.multiUserMode = multiUserMode;
  response.locals.supabaseEnabled = supabaseEnabled?.value === "true";

  if (!response.locals.supabaseEnabled) {
    response.status(503).json({
      error: "Supabase authentication is not enabled",
      enabled: false
    });
    return;
  }

  // Extract token from Authorization header
  const auth = request.header("Authorization");
  const bearerToken = auth ? auth.split(" ")[1] : null;

  if (!bearerToken) {
    response.status(401).json({
      error: "No authentication token provided",
      authenticated: false
    });
    return;
  }

  try {
    // Verify the Supabase token
    const { user: supabaseUser, error: verifyError } = await supabaseAuth.verifyToken(bearerToken);
    
    if (verifyError || !supabaseUser) {
      response.status(401).json({
        error: verifyError || "Invalid authentication token",
        authenticated: false
      });
      return;
    }

    // Sync Supabase user with local database
    const { user: localUser, error: syncError } = await supabaseAuth.syncWithLocalUser(supabaseUser);
    
    if (syncError || !localUser) {
      response.status(500).json({
        error: syncError || "Failed to sync user data",
        authenticated: false
      });
      return;
    }

    // Check if user is suspended
    if (localUser.suspended) {
      response.status(403).json({
        error: "User account is suspended",
        authenticated: false,
        suspended: true
      });
      return;
    }

    // Attach user information to request for use in subsequent handlers
    request.user = localUser;
    request.supabaseUser = supabaseUser;
    request.authToken = bearerToken;
    
    // Add user info to response locals
    response.locals.user = localUser;
    response.locals.supabaseUser = supabaseUser;
    response.locals.authenticated = true;

    next();
  } catch (error) {
    console.error("Supabase authentication middleware error:", error.message);
    response.status(500).json({
      error: "Authentication verification failed",
      authenticated: false
    });
  }
}

/**
 * Optional Supabase authentication middleware
 * This middleware validates Supabase authentication if provided, but doesn't require it
 * Useful for endpoints that can work with or without authentication
 * @param {Object} request - Express request object
 * @param {Object} response - Express response object
 * @param {Function} next - Express next function
 */
async function optionalSupabaseSession(request, response, next) {
  // Check if Supabase is configured
  if (!isSupabaseConfigured()) {
    response.locals.supabaseConfigured = false;
    next();
    return;
  }

  const multiUserMode = await SystemSettings.isMultiUserMode();
  const supabaseEnabled = await SystemSettings.get({ label: "supabase_auth_enabled" });
  
  response.locals.multiUserMode = multiUserMode;
  response.locals.supabaseEnabled = supabaseEnabled?.value === "true";
  response.locals.supabaseConfigured = true;

  if (!response.locals.supabaseEnabled) {
    next();
    return;
  }

  // Extract token from Authorization header
  const auth = request.header("Authorization");
  const bearerToken = auth ? auth.split(" ")[1] : null;

  if (!bearerToken) {
    // No token provided, continue without authentication
    response.locals.authenticated = false;
    next();
    return;
  }

  try {
    // Verify the Supabase token
    const { user: supabaseUser, error: verifyError } = await supabaseAuth.verifyToken(bearerToken);
    
    if (verifyError || !supabaseUser) {
      // Invalid token, continue without authentication
      response.locals.authenticated = false;
      next();
      return;
    }

    // Sync Supabase user with local database
    const { user: localUser, error: syncError } = await supabaseAuth.syncWithLocalUser(supabaseUser);
    
    if (syncError || !localUser) {
      // Sync failed, continue without authentication
      response.locals.authenticated = false;
      next();
      return;
    }

    // Check if user is suspended
    if (localUser.suspended) {
      response.locals.authenticated = false;
      response.locals.suspended = true;
      next();
      return;
    }

    // Attach user information to request for use in subsequent handlers
    request.user = localUser;
    request.supabaseUser = supabaseUser;
    request.authToken = bearerToken;
    
    // Add user info to response locals
    response.locals.user = localUser;
    response.locals.supabaseUser = supabaseUser;
    response.locals.authenticated = true;

    next();
  } catch (error) {
    console.error("Optional Supabase authentication middleware error:", error.message);
    // Continue without authentication on error
    response.locals.authenticated = false;
    next();
  }
}

/**
 * Middleware to check for admin role with Supabase authentication
 * @param {Object} request - Express request object
 * @param {Object} response - Express response object
 * @param {Function} next - Express next function
 */
async function requireSupabaseAdmin(request, response, next) {
  // First check for valid session
  await validSupabaseSession(request, response, (error) => {
    if (error) return;

    // Check if user has admin role
    if (!request.user || request.user.role !== "admin") {
      response.status(403).json({
        error: "Admin access required",
        authenticated: true,
        authorized: false
      });
      return;
    }

    next();
  });
}

/**
 * Middleware to check for manager or admin role with Supabase authentication
 * @param {Object} request - Express request object
 * @param {Object} response - Express response object
 * @param {Function} next - Express next function
 */
async function requireSupabaseManagerOrAdmin(request, response, next) {
  // First check for valid session
  await validSupabaseSession(request, response, (error) => {
    if (error) return;

    // Check if user has manager or admin role
    const allowedRoles = ["admin", "manager"];
    if (!request.user || !allowedRoles.includes(request.user.role)) {
      response.status(403).json({
        error: "Manager or Admin access required",
        authenticated: true,
        authorized: false
      });
      return;
    }

    next();
  });
}

/**
 * Hybrid middleware that accepts both traditional API keys and Supabase sessions
 * @param {Object} request - Express request object
 * @param {Object} response - Express response object
 * @param {Function} next - Express next function
 */
async function validApiKeyOrSupabaseSession(request, response, next) {
  const { validApiKey } = require("./validApiKey");
  
  // Try API key validation first
  const auth = request.header("Authorization");
  const bearerToken = auth ? auth.split(" ")[1] : null;
  
  if (bearerToken) {
    // Try to validate as API key first
    const { ApiKey } = require("../../models/apiKeys");
    const apiKey = await ApiKey.get({ secret: bearerToken });
    
    if (apiKey) {
      // Valid API key, use traditional auth
      return validApiKey(request, response, next);
    }
  }

  // If not a valid API key, try Supabase authentication
  return optionalSupabaseSession(request, response, (error) => {
    if (error) return;

    if (!response.locals.authenticated) {
      response.status(401).json({
        error: "Valid API key or Supabase session required",
        authenticated: false
      });
      return;
    }

    next();
  });
}

module.exports = {
  validSupabaseSession,
  optionalSupabaseSession,
  requireSupabaseAdmin,
  requireSupabaseManagerOrAdmin,
  validApiKeyOrSupabaseSession,
};