import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { getCurrentUser } from "@/lib/server/session";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Cookie có thể còn nhưng phiên đã hết hạn / bị xóa → về trang đăng nhập.
  if (!(await getCurrentUser())) redirect("/login");
  return <AppShell>{children}</AppShell>;
}
