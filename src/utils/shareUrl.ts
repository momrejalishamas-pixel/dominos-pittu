/**
 * Returns a shareable public/preview origin instead of the developer-only
 * `ais-dev-*` preview URL, which returns HTTP 403 for other users.
 */
export function getShareableOrigin(): string {
  if (typeof window === 'undefined') return '';
  const origin = window.location.origin;
  if (origin.startsWith('https://ais-dev-')) {
    return origin.replace('https://ais-dev-', 'https://ais-pre-');
  }
  return origin;
}
