export function normalizeHostName(hostname: string): string {
  return hostname.trim().toLowerCase().replace(/\.+$/, "")
}

export function isSupportedPageUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === "http:" || url.protocol === "https:"
  } catch {
    return false
  }
}
