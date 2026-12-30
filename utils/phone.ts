/**
 * Normalizes Nigerian phone numbers entered or pasted by the user.
 * Automatically converts leading "+234" or "234" to "0" (e.g. +2349012345678 -> 09012345678).
 */
export function normalizeNigerianPhone(value: string): string {
  if (!value) return '';
  let cleaned = value.replace(/[\s\-()]/g, '');
  if (cleaned.startsWith('+234')) {
    cleaned = '0' + cleaned.slice(4);
  } else if (cleaned.startsWith('234')) {
    cleaned = '0' + cleaned.slice(3);
  }
  // Collapse accidental "+234090..." or "234090..." into "090..."
  if (cleaned.startsWith('00') && cleaned.length > 2 && /[789]/.test(cleaned[2])) {
    cleaned = cleaned.slice(1);
  }
  // Cap standard Nigerian local numbers at 11 digits
  if (/^0\d{11,}$/.test(cleaned)) {
    cleaned = cleaned.slice(0, 11);
  }
  return cleaned;
}
