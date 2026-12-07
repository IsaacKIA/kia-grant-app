/**
 * Validates and sanitizes external URLs to prevent javascript:, data:, or vbscript: XSS.
 * Only http:// and https:// URLs are permitted.
 */
export function sanitizeExternalUrl(rawUrl, fallback = '#') {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return fallback;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export function isSafeHttpUrl(rawUrl) {
  return sanitizeExternalUrl(rawUrl, '') !== '';
}
