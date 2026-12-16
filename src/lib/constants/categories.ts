import {
  BedDouble,
  Bus,
  MapPin,
  Receipt,
  ShoppingBag,
  Ticket,
  Utensils,
  type LucideIcon,
} from "lucide-react";

export type CategoryMeta = { label: string; icon: LucideIcon; bg: string; color: string };

/** Danh mục dùng chung cho lịch trình, bản đồ và chi phí. */
const CATEGORIES: Record<string, CategoryMeta> = {
  transport: { label: "Di chuyển", icon: Bus, bg: "bg-[#BAE6FD]", color: "#BAE6FD" },
  accommodation: { label: "Chỗ ở", icon: BedDouble, bg: "bg-[#FED7AA]", color: "#FED7AA" },
  food: { label: "Ẩm thực", icon: Utensils, bg: "bg-[#FBCFE8]", color: "#FBCFE8" },
  activity: { label: "Hoạt động", icon: Ticket, bg: "bg-[#A7F3E4]", color: "#A7F3E4" },
  shopping: { label: "Mua sắm", icon: ShoppingBag, bg: "bg-[#FDE68A]", color: "#FDE68A" },
};

const OTHER_PLACE: CategoryMeta = { label: "Khác", icon: MapPin, bg: "bg-white", color: "#FFFFFF" };
const OTHER_EXPENSE: CategoryMeta = { ...OTHER_PLACE, icon: Receipt };

export function placeCategory(category: string): CategoryMeta {
  return CATEGORIES[category] ?? OTHER_PLACE;
}

export function expenseCategory(category: string): CategoryMeta {
  return CATEGORIES[category] ?? OTHER_EXPENSE;
}
