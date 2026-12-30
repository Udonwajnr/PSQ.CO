const BROWSERS = [
  [/Edg\//, "Edge"],
  [/OPR\/|Opera/, "Opera"],
  [/SamsungBrowser\//, "Samsung Internet"],
  [/Firefox\/|FxiOS\//, "Firefox"],
  [/Chrome\/|CriOS\//, "Chrome"],
  [/Safari\//, "Safari"],
];
const SYSTEMS = [
  [/iPhone/, "iPhone"],
  [/iPad/, "iPad"],
  [/Android/, "Android"],
  [/Windows/, "Windows"],
  [/Mac OS X|Macintosh/, "Mac"],
  [/Linux/, "Linux"],
];
const match = (list, text) => list.find(([pattern]) => pattern.test(text))?.[1];

/** "Chrome on Mac". A rough description for recognizing one's own devices, never for security. */
export function deviceName(userAgent) {
  const browser = match(BROWSERS, userAgent) ?? "Browser";
  const system = match(SYSTEMS, userAgent);
  return system ? `${browser} on ${system}` : browser;
}
