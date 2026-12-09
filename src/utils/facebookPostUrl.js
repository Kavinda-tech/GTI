const FACEBOOK_HOSTS = new Set([
  "facebook.com",
  "www.facebook.com",
  "web.facebook.com",
  "m.facebook.com",
  "fb.watch"
]);

const KEPT_QUERY_KEYS = ["story_fbid", "id", "v", "fbid"];

// Accept only public Facebook post-style URLs. This keeps the server-side
// embed fetch from being usable as a generic URL proxy.
export const normalizeFacebookPostUrl = (value) => {
  const raw = String(value || "").trim();
  if (!raw) return null;

  try {
    const url = new URL(raw);
    if (!/^https?:$/.test(url.protocol)) return null;
    const host = url.hostname.toLowerCase();
    if (!FACEBOOK_HOSTS.has(host)) return null;

    if (host === "fb.watch") {
      return `${url.origin}${url.pathname}`.replace(/\/+$/, "/");
    }

    if (!/\/(posts|reel|videos|watch|permalink\.php|story\.php|share)\b/i.test(url.pathname)) {
      return null;
    }

    const params = new URLSearchParams();
    KEPT_QUERY_KEYS.forEach((key) => {
      const param = url.searchParams.get(key);
      if (param) params.set(key, param);
    });
    const query = params.toString();

    return `https://www.facebook.com${url.pathname}${query ? `?${query}` : ""}`;
  } catch {
    return null;
  }
};

export const normalizeFacebookPostUrls = (value) => {
  if (!Array.isArray(value)) return null;
  const urls = value
    .map((item) => String(item || "").trim())
    .filter(Boolean);

  const normalized = urls.map(normalizeFacebookPostUrl);
  if (normalized.some((url) => !url)) return null;

  return [...new Set(normalized)];
};

export const isFacebookPageUrl = (value) => {
  const raw = String(value || "").trim();
  if (!raw) return false;
  try {
    const url = new URL(raw);
    return /^https?:$/.test(url.protocol) && FACEBOOK_HOSTS.has(url.hostname.toLowerCase());
  } catch {
    return false;
  }
};
