/** Plain names for roles and permissions. What each role may hold is decided in server/auth/permissions.js. */
export const roleLabels = {
  OWNER: "Owner",
  ADMIN: "Administrator",
  MANAGER: "Manager",
  STAFF: "Staff",
  CUSTOMER: "Customer",
};

export const permissionLabels = {
  "products.read": "See products, drafts included",
  "products.create": "Add products",
  "products.update": "Edit products and prices",
  "products.delete": "Archive products",
  "categories.manage": "Manage categories",
  "inventory.read": "See stock levels",
  "inventory.receive": "Receive new stock",
  "inventory.update": "Set low-stock levels",
  "inventory.adjust": "Correct stock and record damage or loss",
  "inventory.history.read": "See the stock history",
  "orders.read": "See orders and payments",
  "orders.update": "Write order notes and check payments",
  "orders.fulfil": "Prepare, ship and deliver orders",
  "orders.cancel": "Cancel orders",
  "returns.read": "See returns",
  "returns.manage": "Decide on returns and restock them",
  "customers.read": "See customers",
  "analytics.read": "See sales figures",
  "settings.manage": "Change store settings",
  "staff.manage": "Manage the team",
};

export const statusLabels = { active: "Active", suspended: "Suspended" };
