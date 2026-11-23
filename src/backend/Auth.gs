/**
 * NICT STUDENT360 – AI-POWERED STUDENT ADMISSION AND FEE MANAGEMENT SYSTEM
 * Nilachala Institute of Computer Technology (NICT)
 *
 * Auth.gs - Authentication, Password Hashing, Session Management & RBAC
 */

/**
 * Computes SHA-256 hash of password + salt using Google Apps Script Utilities
 */
function hashPassword(password, salt) {
  var raw = password + salt;
  var signature = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, raw, Utilities.Charset.UTF_8);
  var hash = "";
  for (var i = 0; i < signature.length; i++) {
    var byteVal = signature[i];
    if (byteVal < 0) byteVal += 256;
    var byteHex = byteVal.toString(16);
    if (byteHex.length === 1) byteHex = "0" + byteHex;
    hash += byteHex;
  }
  return hash;
}

/**
 * Authenticates user credentials against the Users sheet
 */
function authenticateUser(username, password) {
  if (!username || !password) {
    return { success: false, message: "Username and password are required." };
  }

  var users = getSheetData(CONFIG.SHEETS.USERS);
  var matchedUser = null;

  for (var i = 0; i < users.length; i++) {
    if (users[i].Username.toLowerCase() === username.trim().toLowerCase()) {
      matchedUser = users[i];
      break;
    }
  }

  if (!matchedUser) {
    logAudit("SYSTEM", username, "LOGIN_FAILED", "User", username, "Invalid username", "Failed");
    return { success: false, message: "Invalid username or password." };
  }

  if (matchedUser.Status !== "Active") {
    return { success: false, message: "User account is inactive. Please contact administrator." };
  }

  var computedHash = hashPassword(password, matchedUser.Salt);
  if (computedHash !== matchedUser.PasswordHash) {
    logAudit(matchedUser.UserID, matchedUser.Username, "LOGIN_FAILED", "User", matchedUser.UserID, "Incorrect password", "Failed");
    return { success: false, message: "Invalid username or password." };
  }

  // Update LastLogin timestamp
  var now = new Date().toISOString();
  updateRowData(CONFIG.SHEETS.USERS, "UserID", matchedUser.UserID, { LastLogin: now });

  // Generate lightweight session token
  var tokenPayload = matchedUser.UserID + ":" + matchedUser.Username + ":" + matchedUser.Role + ":" + Date.now();
  var token = Utilities.base64Encode(tokenPayload);

  logAudit(matchedUser.UserID, matchedUser.Username, "LOGIN_SUCCESS", "User", matchedUser.UserID, "User logged in successfully", "Success");

  return {
    success: true,
    token: token,
    user: {
      userId: matchedUser.UserID,
      username: matchedUser.Username,
      fullName: matchedUser.FullName,
      email: matchedUser.Email,
      role: matchedUser.Role
    }
  };
}

/**
 * Validates a session token
 */
function validateSessionToken(token) {
  if (!token) return { valid: false, message: "No token provided." };

  try {
    var decoded = Utilities.newBlob(Utilities.base64Decode(token)).getDataAsString();
    var parts = decoded.split(":");
    if (parts.length < 4) return { valid: false, message: "Malformed token." };

    var userId = parts[0];
    var username = parts[1];
    var role = parts[2];
    var timestamp = parseInt(parts[3], 10);

    // 24 hours expiry
    if (Date.now() - timestamp > 24 * 60 * 60 * 1000) {
      return { valid: false, message: "Session expired. Please log in again." };
    }

    return {
      valid: true,
      userId: userId,
      username: username,
      role: role
    };
  } catch (e) {
    return { valid: false, message: "Invalid token: " + e.message };
  }
}

/**
 * Checks if user has required role
 */
function requireRole(token, allowedRoles) {
  var session = validateSessionToken(token);
  if (!session.valid) throw new Error("Unauthorized: " + session.message);

  if (!allowedRoles || allowedRoles.length === 0) return session;

  if (allowedRoles.indexOf(session.role) === -1) {
    throw new Error("Forbidden: Insufficient privileges for role '" + session.role + "'.");
  }

  return session;
}
