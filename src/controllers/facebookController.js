import asyncHandler from "express-async-handler";
import Setting from "../models/Setting.js";
import {
  DEFAULT_FACEBOOK_POST_URLS,
  FACEBOOK_POST_URL_LIMIT
} from "../data/facebookPosts.js";
import { normalizeFacebookPostUrl } from "../utils/facebookPostUrl.js";

const CACHE_TTL_MS = 10 * 60 * 1000;
const FETCH_TIMEOUT_MS = 12_000;
const FACEBOOK_PAGE_URL = "https://www.facebook.com/Gticomputers1t";
const GRAPH_VERSION = "v21.0";

const BROWSER_HEADERS = {
  "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "accept-language": "en-US,en;q=0.9"
};

let cache = { key: "", at: 0, data: null };

const fetchWithTimeout = async (url, options = {}, timeout = FETCH_TIMEOUT_MS) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
};

const decodeHtml = (value) => {
  const named = {
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'",
    nbsp: " "
  };

  return String(value || "").replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, code) => {
    if (code[0] === "#") {
      const isHex = code[1]?.toLowerCase() === "x";
      const numeric = Number.parseInt(code.slice(isHex ? 2 : 1), isHex ? 16 : 10);
      return Number.isFinite(numeric) ? String.fromCodePoint(numeric) : match;
    }
    return named[code.toLowerCase()] ?? match;
  });
};

const stripHtml = (value) => decodeHtml(
  String(value || "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6])>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
)
  .replace(/[ \t]+/g, " ")
  .replace(/\n\s*\n+/g, "\n")
  .trim();

const parsePluginPost = (html, url) => {
  const messageTag = html.match(/data-testid="post_message"[^>]*>/i);
  let message = "";

  if (messageTag) {
    const start = messageTag.index + messageTag[0].length;
    const end = html.indexOf('class="_2162', start);
    const block = html.slice(start, end > start ? end : start + 24_000);
    message = stripHtml(block)
      .replace(/\bsee more\b[\s\S]*$/i, "")
      .replace(/<[a-z!/][^>]*$/i, "")
      .replace(/\s*\.\.\.\s*/g, " ")
      .replace(/[ \t]+/g, " ")
      .trim();
  }

  // The first scontent image is the post/video cover. Profile pictures use a
  // different URL shape and are skipped.
  const images = [...html.matchAll(/<img\b[^>]*\bsrc="([^"]+)"[^>]*>/gi)]
    .map((match) => decodeHtml(match[1]))
    .filter((src) => /^https:\/\/scontent/i.test(src))
    .filter((src) => !src.includes("t39.30808-1") && !src.includes("_2qgu"));

  const likes = Number(html.match(/embeddedLikeButton[\s\S]{0,800}?(\d+)\s*<\/div>/i)?.[1]) || 0;
  const comments = Number(html.match(/title="Comment"[\s\S]{0,800}?(\d+)\s*<\/div>/i)?.[1]) || 0;

  return {
    id: url,
    url,
    message,
    image: images[0] || "",
    createdTime: "",
    likes,
    comments,
    shares: 0,
    source: "embed"
  };
};

const fetchEmbeddedPost = async (url, referer) => {
  const pluginUrl =
    "https://www.facebook.com/plugins/post.php" +
    `?href=${encodeURIComponent(url)}` +
    "&width=500&show_text=true&height=650&locale=en_US";

  const response = await fetchWithTimeout(pluginUrl, {
    headers: { ...BROWSER_HEADERS, referer }
  });

  if (!response.ok) {
    throw new Error(`Facebook embed responded with ${response.status}`);
  }

  return parsePluginPost(await response.text(), url);
};

const mapGraphPost = (post) => {
  const attachments = Array.isArray(post.attachments?.data) ? post.attachments.data : [];
  const attachmentImage = attachments
    .flatMap((attachment) => [attachment?.media?.image?.src, ...(attachment?.subattachments?.data || []).map((item) => item?.media?.image?.src)])
    .find(Boolean);

  return {
    id: post.id,
    url: post.permalink_url || `https://www.facebook.com/${post.id}`,
    message: String(post.message || "").trim(),
    image: post.full_picture || attachmentImage || "",
    createdTime: post.created_time || "",
    likes: post.likes?.summary?.total_count || 0,
    comments: post.comments?.summary?.total_count || 0,
    shares: post.shares?.count || 0,
    source: "graph"
  };
};

const fetchGraphPosts = async (pageId, token) => {
  const fields = [
    "id",
    "message",
    "created_time",
    "permalink_url",
    "full_picture",
    "attachments{media,subattachments}",
    "likes.summary(true)",
    "comments.summary(true)",
    "shares"
  ].join(",");

  const graphUrl =
    `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(pageId)}/posts` +
    `?fields=${encodeURIComponent(fields)}` +
    `&limit=${FACEBOOK_POST_URL_LIMIT}` +
    `&access_token=${encodeURIComponent(token)}`;

  const response = await fetchWithTimeout(graphUrl, {
    headers: { ...BROWSER_HEADERS, accept: "application/json" }
  });

  if (!response.ok) {
    throw new Error(`Facebook Graph API responded with ${response.status}`);
  }

  const payload = await response.json();
  return Array.isArray(payload.data) ? payload.data.map(mapGraphPost) : [];
};

// @desc    Real Facebook posts for the home page slider
// @route   GET /api/facebook/posts
// @access  Public
export const getFacebookPosts = asyncHandler(async (req, res) => {
  const settings = await Setting.findOne();

  const pageUrl = String(settings?.facebookPageUrl || FACEBOOK_PAGE_URL).trim() || FACEBOOK_PAGE_URL;
  const configured = Array.isArray(settings?.facebookPostUrls)
    ? settings.facebookPostUrls
    : [];

  const urls = (configured.length ? configured : DEFAULT_FACEBOOK_POST_URLS)
    .map(normalizeFacebookPostUrl)
    .filter(Boolean)
    .slice(0, FACEBOOK_POST_URL_LIMIT);

  const token = String(process.env.FACEBOOK_PAGE_ACCESS_TOKEN || "").trim();
  const pageId = String(process.env.FACEBOOK_PAGE_ID || "").trim();
  const useGraph = Boolean(token && pageId);
  const cacheKey = JSON.stringify({ urls, pageId: useGraph ? pageId : "" });

  if (cache.data && cache.key === cacheKey && Date.now() - cache.at < CACHE_TTL_MS) {
    return res.json(cache.data);
  }

  let posts = [];
  let source = "embed";

  if (useGraph) {
    try {
      posts = await fetchGraphPosts(pageId, token);
      if (posts.length) source = "graph";
    } catch (error) {
      console.warn("Facebook Graph API fallback:", error.message);
    }
  }

  if (!posts.length && urls.length) {
    const results = await Promise.allSettled(
      urls.map((url) => fetchEmbeddedPost(url, pageUrl))
    );

    posts = results
      .filter((result) => result.status === "fulfilled")
      .map((result) => result.value)
      .filter((post) => post.image || post.message);
    source = "embed";
  }

  const data = {
    pageUrl: pageUrl.startsWith("http") ? pageUrl : FACEBOOK_PAGE_URL,
    source,
    configured: posts.length > 0,
    updatedAt: new Date().toISOString(),
    posts
  };

  cache = { key: cacheKey, at: Date.now(), data };
  res.json(data);
});
