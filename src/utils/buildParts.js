import Product from "../models/Product.js";
import { BUILD_CATEGORIES, BUILD_CATEGORY_IDS, buildCategoryLabel } from "../data/buildParts.js";
import { decorateProductsWithDiscounts, getLegacySalePrice } from "./catalogPricing.js";

const isObjectId = (value) => /^[a-f\d]{24}$/i.test(String(value || ""));
const firstNumber = (value) => {
  const match = String(value || "").match(/(\d+(?:\.\d+)?)\s*W\b/i);
  return match ? Number(match[1]) || 0 : 0;
};

const specValue = (specs, labelPattern) =>
  (specs || []).find((spec) => labelPattern.test(String(spec?.label || "")))?.value || "";

// Compatibility hints come from the product's structured specs first. Legacy
// products can still participate because the product name is used as a
// fallback, but admins get the most reliable builder data from named specs
// such as "Socket", "Power Draw" and "Wattage Capacity".
const socketFor = (product) => {
  const specs = Array.isArray(product.specs) ? product.specs : [];
  const text = `${specValue(specs, /socket|cpu socket/i)} ${product.name || ""}`;
  return String(text.match(/\b(?:AM[45]|LGA\s?\d{3,5}|SP5|sTRX4)\b/i)?.[0] || "")
    .replace(/\s+/g, "")
    .toUpperCase();
};

const wattageFor = (product, categoryId) => {
  if (categoryId === "psu") return 0;
  const specs = Array.isArray(product.specs) ? product.specs : [];
  const text = [
    specValue(specs, /^(?:tdp|power draw|wattage|power consumption|thermal design power)$/i),
    ...specs.map((spec) => `${spec?.label || ""} ${spec?.value || ""}`),
    product.name || ""
  ].join(" ");
  return firstNumber(text);
};

const capacityFor = (product, categoryId) => {
  if (categoryId !== "psu") return 0;
  const specs = Array.isArray(product.specs) ? product.specs : [];
  const text = [
    specValue(specs, /^(?:wattage capacity|capacity|wattage|watts|power)$/i),
    product.name || ""
  ].join(" ");
  return firstNumber(text);
};

export const toBuildPart = (product) => {
  const categoryId = BUILD_CATEGORY_IDS.includes(product.buildCategory) ? product.buildCategory : "";
  return {
    _id: String(product._id),
    name: String(product.name || ""),
    price: Number(product.scheduledDiscountPrice ?? getLegacySalePrice(product)) || 0,
    socket: socketFor(product),
    wattage: wattageFor(product, categoryId),
    wattageCapacity: capacityFor(product, categoryId),
    warranty: String(product.unit || ""),
    brand: String(product.brand || ""),
    image: String(product.image || ""),
    condition: product.condition === "Used" ? "Used" : "Brand New",
    categoryId,
    categoryLabel: buildCategoryLabel(categoryId),
    stock: Number(product.stock) || 0
  };
};

const buildProductQuery = (ids) => ({
  active: true,
  showOnShop: { $ne: false },
  buildCategory: { $in: BUILD_CATEGORY_IDS },
  stock: { $gt: 0 },
  ...(ids ? { _id: { $in: ids } } : {})
});

/** All component options, grouped by builder slot, read from the product catalog. */
export const listBuildParts = async () => {
  const products = await Product.find(buildProductQuery())
    .sort({ category: 1, name: 1 })
    .lean();
  const decorated = await decorateProductsWithDiscounts(products);
  return BUILD_CATEGORIES.map((category) => ({
    ...category,
    options: decorated
      .filter((product) => product.buildCategory === category.id)
      .map(toBuildPart)
  }));
};

/** Resolve the product IDs stored on templates/carts into authoritative parts. */
export const getBuildPartsByIds = async (ids, { session } = {}) => {
  const uniqueIds = [...new Set((Array.isArray(ids) ? ids : [])
    .map((id) => String(id || ""))
    .filter(isObjectId))];
  if (!uniqueIds.length) return new Map();
  let query = Product.find(buildProductQuery(uniqueIds));
  if (session) query = query.session(session);
  const products = await query.lean();
  const decorated = await decorateProductsWithDiscounts(products);
  return new Map(decorated.map((product) => [String(product._id), toBuildPart(product)]));
};

export const getBuildPart = async (id, options) => (await getBuildPartsByIds([id], options)).get(String(id)) || null;
