// Everything after "#" is a Sub-Store argument (noFlow, cacheKey, age keys) and must not leave in a QR code.
export const subQrLinks = (url?: string): string[] =>
  String(url || "")
    .split(/[\r\n]+/)
    .map((line) => line.split("#")[0].trim())
    .filter((line) => /^https?:\/\//i.test(line));
