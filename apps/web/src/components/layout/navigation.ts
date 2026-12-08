import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  BarChart3,
  LayoutDashboard,
  type LucideIcon,
  Package,
  UserCircle,
  Users,
} from "lucide-react";

export type UserRole = "ADMIN" | "INVENTORY_STAFF";

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  allowedRoles: readonly UserRole[];
}

export interface NavGroup {
  id: string;
  label: string;
  items: readonly NavItem[];
}

export const NAV_GROUPS: readonly NavGroup[] = [
  {
    id: "main",
    label: "Main",
    items: [
      {
        label: "Dashboard",
        to: "/dashboard",
        icon: LayoutDashboard,
        allowedRoles: ["ADMIN", "INVENTORY_STAFF"],
      },
    ],
  },
  {
    id: "inventory",
    label: "Inventory",
    items: [
      {
        label: "Products",
        to: "/products",
        icon: Package,
        allowedRoles: ["ADMIN", "INVENTORY_STAFF"],
      },
      {
        label: "Stock In",
        to: "/stock-in",
        icon: ArrowDownToLine,
        allowedRoles: ["ADMIN", "INVENTORY_STAFF"],
      },
      {
        label: "Stock Out",
        to: "/stock-out",
        icon: ArrowUpFromLine,
        allowedRoles: ["ADMIN", "INVENTORY_STAFF"],
      },
    ],
  },
  {
    id: "monitoring",
    label: "Monitoring",
    items: [
      {
        label: "Low Stock",
        to: "/low-stock",
        icon: AlertTriangle,
        allowedRoles: ["ADMIN", "INVENTORY_STAFF"],
      },
      {
        label: "Reports",
        to: "/reports",
        icon: BarChart3,
        allowedRoles: ["ADMIN", "INVENTORY_STAFF"],
      },
    ],
  },
  {
    id: "administration",
    label: "Administration",
    items: [
      {
        label: "User Management",
        to: "/users",
        icon: Users,
        allowedRoles: ["ADMIN"],
      },
    ],
  },
  {
    id: "account",
    label: "Account",
    items: [
      {
        label: "My Profile",
        to: "/profile",
        icon: UserCircle,
        allowedRoles: ["ADMIN", "INVENTORY_STAFF"],
      },
    ],
  },
];

export function getVisibleNavGroups(role: UserRole): NavGroup[] {
  return NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => item.allowedRoles.includes(role)),
  })).filter((group) => group.items.length > 0);
}
