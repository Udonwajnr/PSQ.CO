import {
  BoxesIcon,
  ChartLineIcon,
  FileTextIcon,
  HistoryIcon,
  LayersIcon,
  LayoutDashboardIcon,
  MailIcon,
  PackageIcon,
  ReceiptTextIcon,
  SettingsIcon,
  ShieldCheckIcon,
  StarIcon,
  TagIcon,
  TruckIcon,
  Undo2Icon,
  UsersIcon,
} from "lucide-react";

/**
 * `ready: false` renders as a disabled item until that module's phase ships.
 * `permission` hides an item from staff who cannot open it; the page itself checks again.
 */
const item = (label, href, icon, permission, ready = true) => ({ label, href, icon, permission, ready });

export const adminNav = [
  {
    title: "Store",
    items: [
      item("Overview", "/admin", LayoutDashboardIcon),
      item("Orders", "/admin/orders", ReceiptTextIcon, "orders.read"),
      item("Shipments", "/admin/shipments", TruckIcon, "orders.read"),
      item("Returns", "/admin/returns", Undo2Icon, "returns.read"),
      item("Customers", "/admin/customers", UsersIcon, "customers.read"),
      item("Analytics", "/admin/analytics", ChartLineIcon, "analytics.read"),
    ],
  },
  {
    title: "Catalogue",
    items: [
      item("Products", "/admin/products", PackageIcon, "products.read"),
      item("Categories", "/admin/categories", LayersIcon, "products.read"),
      item("Inventory", "/admin/inventory", BoxesIcon, "inventory.read"),
      item("Reviews", "/admin/reviews", StarIcon, "customers.read", false),
      item("Discounts", "/admin/discounts", TagIcon, "settings.manage", false),
      item("Website content", "/admin/content", FileTextIcon, "settings.manage", false),
    ],
  },
  {
    title: "Administration",
    items: [
      item("Messages", "/admin/messages", MailIcon, "orders.read"),
      item("Staff", "/admin/staff", ShieldCheckIcon, "staff.manage"),
      item("Audit log", "/admin/audit-log", HistoryIcon, "staff.manage"),
      item("Settings", "/admin/settings", SettingsIcon, "settings.manage", false),
    ],
  },
];
