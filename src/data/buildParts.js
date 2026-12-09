// Structural metadata for the Build My PC component slots.
//
// There are deliberately no products or prices here. Every option shown in
// the builder is a real Product record with a `buildCategory` value, saved
// through the admin panel. Keeping only the slot definitions in this file
// means the storefront, checkout and pre-built templates all use the same
// live catalog.

export const BUILD_CATEGORIES = [
  { id: "cpu", label: "Processor (CPU)", required: true, hint: "Intel Core Ultra or AMD Ryzen" },
  { id: "motherboard", label: "Motherboard", required: true, hint: "Compatible with your chosen CPU socket" },
  { id: "gpu", label: "Graphics Card (GPU)", required: true, hint: "High-refresh 1440p / 4K gaming power" },
  { id: "ram", label: "Memory (RAM)", required: true, hint: "Dual-channel high speed memory" },
  { id: "storage", label: "Storage (M.2 NVMe SSD)", required: true, hint: "Ultra-fast PCIe Gen4 / Gen5 storage" },
  { id: "cooler", label: "CPU Cooler", required: false, hint: "Liquid AIO or high-performance air cooler" },
  { id: "psu", label: "Power Supply (PSU)", required: true, hint: "80 Plus Gold certified reliable power" },
  { id: "case", label: "PC Case (Chassis)", required: true, hint: "Tempered glass & high airflow aesthetics" }
];

export const BUILD_CATEGORY_IDS = BUILD_CATEGORIES.map((category) => category.id);

const BUILD_CATEGORY_MAP = new Map(BUILD_CATEGORIES.map((category) => [category.id, category]));

export const buildCategoryLabel = (id) => BUILD_CATEGORY_MAP.get(String(id || ""))?.label || "Custom PC component";
