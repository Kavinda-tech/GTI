import asyncHandler from "express-async-handler";
import Setting from "../models/Setting.js";
import { DEFAULT_FACEBOOK_POST_URLS } from "../data/facebookPosts.js";
import { normalizeFacebookPostUrls } from "../utils/facebookPostUrl.js";

const normalizeHeroSlides = (value) => {
  if (!Array.isArray(value)) return undefined;
  return value
    .slice(0, 4)
    .map((slide) => ({
      image: String(slide?.image || "").trim(),
      mobileImage: String(slide?.mobileImage || "").trim(),
      alt: String(slide?.alt || "").trim()
    }))
    .filter((slide) => slide.image || slide.mobileImage);
};

const normalizeFacebookPageUrl = (value) => {
  const raw = String(value || "").trim();
  if (!raw) return "https://www.facebook.com/Gticomputers1t";
  try {
    const url = new URL(raw);
    if (!/^https?:$/.test(url.protocol)) return null;
    return url.toString();
  } catch {
    return null;
  }
};

// @desc    Get settings
// @route   GET /api/settings
// @access  Public
export const getSettings = asyncHandler(async (req, res) => {
  let settings = await Setting.findOne();
  if (!settings) {
    settings = await Setting.create({
      shippingFee: 500,
      freeShippingThreshold: 15000,
      websiteShippingCost: 0,
      proformaShippingCost: 0,
      categoryCosts: {},
      productCosts: {},
      heroSlides: [],
      facebookPageUrl: "https://www.facebook.com/Gticomputers1t",
      facebookPostUrls: [...DEFAULT_FACEBOOK_POST_URLS]
    });
  }
  const payload = settings.toObject();
  if (!Array.isArray(payload.facebookPostUrls) || payload.facebookPostUrls.length === 0) {
    payload.facebookPostUrls = [...DEFAULT_FACEBOOK_POST_URLS];
  }
  res.json(payload);
});

// @desc    Update settings
// @route   PUT /api/settings
// @access  Private/Admin
export const updateSettings = asyncHandler(async (req, res) => {
  const { shippingFee, freeShippingThreshold, websiteShippingCost, proformaShippingCost, categoryCosts, productCosts, heroSlides, facebookPageUrl, facebookPostUrls } = req.body;

  if (
    shippingFee === undefined &&
    freeShippingThreshold === undefined &&
    websiteShippingCost === undefined &&
    proformaShippingCost === undefined &&
    categoryCosts === undefined &&
    productCosts === undefined &&
    heroSlides === undefined &&
    facebookPageUrl === undefined &&
    facebookPostUrls === undefined
  ) {
    res.status(400);
    throw new Error("Please provide at least one setting to update");
  }

  let settings = await Setting.findOne();
  if (!settings) {
    settings = new Setting();
  }

  if (shippingFee !== undefined) settings.shippingFee = Math.max(0, Number(shippingFee) || 0);
  if (freeShippingThreshold !== undefined) settings.freeShippingThreshold = Math.max(0, Number(freeShippingThreshold) || 0);
  if (websiteShippingCost !== undefined) settings.websiteShippingCost = Math.max(0, Number(websiteShippingCost) || 0);
  if (proformaShippingCost !== undefined) settings.proformaShippingCost = Math.max(0, Number(proformaShippingCost) || 0);
  if (categoryCosts !== undefined) settings.categoryCosts = categoryCosts;
  if (productCosts !== undefined) settings.productCosts = productCosts;
  if (heroSlides !== undefined) settings.heroSlides = normalizeHeroSlides(heroSlides) ?? [];
  if (facebookPageUrl !== undefined) {
    const normalized = normalizeFacebookPageUrl(facebookPageUrl);
    if (!normalized) {
      res.status(400);
      throw new Error("Facebook page URL must be a valid http(s) URL");
    }
    settings.facebookPageUrl = normalized;
  }
  if (facebookPostUrls !== undefined) {
    const normalized = normalizeFacebookPostUrls(facebookPostUrls);
    if (normalized === null) {
      res.status(400);
      throw new Error("Facebook post URLs must be public Facebook post, reel, or video links");
    }
    settings.facebookPostUrls = normalized;
  }

  const updatedSettings = await settings.save();
  res.json(updatedSettings);
});
