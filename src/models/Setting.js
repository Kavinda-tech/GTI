import mongoose from "mongoose";
import { DEFAULT_FACEBOOK_POST_URLS } from "../data/facebookPosts.js";

const settingSchema = new mongoose.Schema(
  {
    shippingFee: {
      type: Number,
      required: true,
      default: 500
    },
    freeShippingThreshold: {
      type: Number,
      required: true,
      default: 15000
    },
    websiteShippingCost: {
      type: Number,
      required: true,
      default: 0
    },
    proformaShippingCost: {
      type: Number,
      required: true,
      default: 0
    },
    categoryCosts: {
      type: Map,
      of: {
        fruitCost: { type: Number, default: 0 },
        packingCost: { type: Number, default: 0 },
        stickerCost: { type: Number, default: 0 }
      },
      default: {}
    },
    productCosts: {
      type: Map,
      of: {
        fruitCost: { type: Number, default: 0 },
        packingCost: { type: Number, default: 0 },
        stickerCost: { type: Number, default: 0 }
      },
      default: {}
    },
    heroSlides: {
      type: [
        {
          image: { type: String, default: "" },
          mobileImage: { type: String, default: "" },
          alt: { type: String, default: "" }
        }
      ],
      default: []
    },
    facebookPageUrl: {
      type: String,
      default: "https://www.facebook.com/Gticomputers1t"
    },
    facebookPostUrls: {
      type: [String],
      default: () => [...DEFAULT_FACEBOOK_POST_URLS]
    }
  },
  { timestamps: true }
);

export default mongoose.model("Setting", settingSchema);
