import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/server/session";

/** Đã đăng nhập thì vào thẳng chuyến đi, không hỏi lại. */
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  if (await getCurrentUser()) redirect("/");
  return children;
}
