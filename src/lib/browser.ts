/** True in Safari (desktop or iPhone), and not in the Chromium, Firefox or Edge browsers that also say "Safari" in their user agent. */
export function isSafari(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  return /Safari/.test(ua) && !/Chrome|Chromium|CriOS|FxiOS|EdgiOS|OPR|Android/.test(ua);
}
