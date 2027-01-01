/**
 * Validates an email address format.
 * @param {string} email
 * @returns {boolean}
 */
export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/**
 * Validates password strength (min 8 chars, uppercase, lowercase, digit, special).
 * @param {string} password
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validatePassword(password) {
  const errors = [];
  if (password.length < 8) errors.push('Must be at least 8 characters');
  if (!/[A-Z]/.test(password)) errors.push('Must contain an uppercase letter');
  if (!/[a-z]/.test(password)) errors.push('Must contain a lowercase letter');
  if (!/\d/.test(password)) errors.push('Must contain a digit');
  if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) errors.push('Must contain a special character');
  return { valid: errors.length === 0, errors };
}

/**
 * Validates an Indian phone number (10 digits, starting with 6-9).
 * @param {string} phone
 * @returns {boolean}
 */
export function isValidPhone(phone) {
  return /^[6-9]\d{9}$/.test(phone?.replace(/\D/g, ''));
}
