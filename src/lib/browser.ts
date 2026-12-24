/** True in Safari (desktop or iPhone), and not in the Chromium, Firefox or Edge browsers that also say "Safari" in their user agent. */
export function isSafari(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  return /Safari/.test(ua) && !/Chrome|Chromium|CriOS|FxiOS|EdgiOS|OPR|Android/.test(ua);
}

/** Safari on iPhone or iPad (not Chrome, Firefox or Edge on iOS, which use other engines' names in the UA). */
export function isIosSafari(): boolean {
  if (typeof navigator === 'undefined') return false;
  return isSafari() && /iPhone|iPad|iPod/.test(navigator.userAgent);
}
