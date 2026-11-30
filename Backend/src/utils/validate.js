import AppError from './AppError.js';

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const PHONE_RE = /^\+[1-9]\d{7,14}$/;

/** Normalises a phone number: strips spaces, dashes and brackets. */
export const normalizePhone = (p) => (p ? String(p).replace(/[\s\-()]/g, '') : p);

/** At least 8 chars, with a letter and a number. */
export function assertStrongPassword(pw, field = 'password') {
  if (typeof pw !== 'string' || pw.length < 8 || !/[A-Za-z]/.test(pw) || !/\d/.test(pw)) {
    throw new AppError('Password must be at least 8 characters and include a letter and a number.', 400, {
      [field]: 'Too weak',
    });
  }
}

/** Builds a Mongo query for "email or phone" login identifiers. */
export function identifierQuery(identifier) {
  const value = String(identifier ?? '').trim();
  if (!value) throw new AppError('Please enter your email or phone number.', 400);
  if (EMAIL_RE.test(value)) return { email: value.toLowerCase() };
  const phone = normalizePhone(value);
  if (PHONE_RE.test(phone)) return { phone };
  throw new AppError('Enter a valid email address or a phone number like +94771234567.', 400);
}
