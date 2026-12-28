export function isClerkPublishableKeyValid(value: string | undefined): boolean {
  const key = (value ?? "").trim();
  if (!key) return false;
  if (key.includes("replace") || key.includes("placeholder") || key.includes("xxx")) {
    return false;
  }
  return /^(pk_test_|pk_live_)[A-Za-z0-9+/=_-]{16,}$/.test(key);
}
