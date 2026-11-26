const FALLBACK_PATH = "/";
const BASE_ORIGIN = "https://kubifo.invalid";

export function getSafeLoginRedirect(
  value: unknown,
): string {
  if (typeof value !== "string") {
    return FALLBACK_PATH;
  }

  if (!value.startsWith("/") || value.startsWith("//")) {
    return FALLBACK_PATH;
  }

  // Check encoded separators and control characters too.
  // Limit decoding depth to reject repeatedly encoded payloads.
  let decoded = value;
  let stable = false;

  try {
    for (let i = 0; i < 5; i += 1) {
      if (
        !decoded.startsWith("/") ||
        decoded.startsWith("//") ||
        /[\u0000-\u001f\u007f\\]/.test(decoded)
      ) {
        return FALLBACK_PATH;
      }

      const nextDecoded = decodeURIComponent(decoded);

      if (nextDecoded === decoded) {
        stable = true;
        break;
      }

      decoded = nextDecoded;
    }

    if (!stable) {
      return FALLBACK_PATH;
    }

    const url = new URL(value, BASE_ORIGIN);

    if (url.origin !== BASE_ORIGIN) {
      return FALLBACK_PATH;
    }

    return value;
  } catch {
    return FALLBACK_PATH;
  }
}
