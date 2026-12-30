import {
  BoxesIcon,
  ChartLineIcon,
  HistoryIcon,
  InboxIcon,
  LayersIcon,
  LayoutDashboardIcon,
  MailIcon,
  PackageIcon,
  ReceiptTextIcon,
  ShieldCheckIcon,
  TruckIcon,
  Undo2Icon,
  UsersIcon,
} from "lucide-react";

/**
 * `permission` hides an item from staff who cannot open it; the page itself checks again.
 */
const item = (label, href, icon, permission) => ({ label, href, icon, permission });

export const adminNav = [
  {
    title: "Store",
    items: [
      item("Overview", "/admin", LayoutDashboardIcon),
      item("Orders", "/admin/orders", ReceiptTextIcon, "orders.read"),
      item("Shipments", "/admin/shipments", TruckIcon, "orders.read"),
      item("Returns", "/admin/returns", Undo2Icon, "returns.read"),
      item("Customers", "/admin/customers", UsersIcon, "customers.read"),
      item("Inbox", "/admin/inbox", InboxIcon, "customers.read"),
      item("Analytics", "/admin/analytics", ChartLineIcon, "analytics.read"),
    ],
  },
  {
    title: "Catalogue",
    items: [
      item("Products", "/admin/products", PackageIcon, "products.read"),
      item("Categories", "/admin/categories", LayersIcon, "products.read"),
      item("Inventory", "/admin/inventory", BoxesIcon, "inventory.read"),
    ],
  },
  {
    title: "Administration",
    items: [
      item("Sent emails", "/admin/messages", MailIcon, "orders.read"),
      item("Staff", "/admin/staff", ShieldCheckIcon, "staff.manage"),
      item("Audit log", "/admin/audit-log", HistoryIcon, "staff.manage"),
    ],
  },
];
