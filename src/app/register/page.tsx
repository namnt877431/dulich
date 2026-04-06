"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Plane, Mail, Lock, User, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { registerSchema, type RegisterInput } from "@/lib/validations";
import { cn } from "@/lib/utils";

type FormFields = {
  displayName: string;
  email: string;
  password: string;
  confirmPassword: string;
};

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState<FormFields>({
    displayName: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [errors, setErrors] = useState<Partial<Record<keyof FormFields, string>>>({});
  const [globalError, setGlobalError] = useState("");
  const [loading, setLoading] = useState(false);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
    setGlobalError("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    setGlobalError("");

    const result = registerSchema.safeParse(form);
    if (!result.success) {
      const flat = result.error.flatten();
      const fieldErrors: Partial<Record<keyof FormFields, string>> = {};
      for (const [key, messages] of Object.entries(flat.fieldErrors)) {
        if (messages && messages.length > 0) {
          fieldErrors[key as keyof FormFields] = messages[0];
        }
      }
      setErrors(fieldErrors);
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signUp({
        email: result.data.email,
        password: result.data.password,
        options: {
          data: {
            display_name: result.data.displayName,
          },
        },
      });

      if (error) {
        setGlobalError(error.message);
        return;
      }

      router.push("/");
    } catch {
      setGlobalError("Đã có lỗi xảy ra. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F3F4F6] p-3 sm:p-4">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mb-4 inline-flex items-center gap-3">
            <div className="brutal-card inline-flex items-center justify-center p-3 bg-[#60A5FA]">
              <Plane className="h-8 w-8 text-black" strokeWidth={2.5} />
            </div>
          </div>
          <h1 className="brutal-heading text-5xl text-black">DU LỊCH ZI ZU</h1>
          <p className="mt-2 text-lg font-bold text-gray-600">
            Bắt đầu hành trình
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="brutal-card space-y-5 p-8"
          noValidate
        >
          <h2 className="brutal-heading text-2xl text-black">
            TẠO TÀI KHOẢN
          </h2>

          {globalError && (
            <div className="border-[3px] border-black bg-red-100 p-3 text-sm font-bold text-red-700">
              {globalError}
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="displayName"
              className="block text-sm font-black uppercase text-black"
            >
              Tên hiển thị
            </label>
            <div className="relative">
              <User
                className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-500"
                strokeWidth={2.5}
              />
              <input
                id="displayName"
                name="displayName"
                type="text"
                value={form.displayName}
                onChange={handleChange}
                placeholder="Tên của bạn"
                className={cn(
                  "brutal-input w-full py-3 pl-11 pr-4 text-sm",
                  errors.displayName && "border-red-500"
                )}
              />
            </div>
            {errors.displayName && (
              <p className="text-sm font-bold text-red-600">
                {errors.displayName}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="email"
              className="block text-sm font-black uppercase text-black"
            >
              Email
            </label>
            <div className="relative">
              <Mail
                className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-500"
                strokeWidth={2.5}
              />
              <input
                id="email"
                name="email"
                type="email"
                value={form.email}
                onChange={handleChange}
                placeholder="email@example.com"
                className={cn(
                  "brutal-input w-full py-3 pl-11 pr-4 text-sm",
                  errors.email && "border-red-500"
                )}
              />
            </div>
            {errors.email && (
              <p className="text-sm font-bold text-red-600">{errors.email}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="password"
              className="block text-sm font-black uppercase text-black"
            >
              Mật khẩu
            </label>
            <div className="relative">
              <Lock
                className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-500"
                strokeWidth={2.5}
              />
              <input
                id="password"
                name="password"
                type="password"
                value={form.password}
                onChange={handleChange}
                placeholder="••••••••"
                className={cn(
                  "brutal-input w-full py-3 pl-11 pr-4 text-sm",
                  errors.password && "border-red-500"
                )}
              />
            </div>
            {errors.password && (
              <p className="text-sm font-bold text-red-600">
                {errors.password}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="confirmPassword"
              className="block text-sm font-black uppercase text-black"
            >
              Xác nhận mật khẩu
            </label>
            <div className="relative">
              <Lock
                className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-500"
                strokeWidth={2.5}
              />
              <input
                id="confirmPassword"
                name="confirmPassword"
                type="password"
                value={form.confirmPassword}
                onChange={handleChange}
                placeholder="••••••••"
                className={cn(
                  "brutal-input w-full py-3 pl-11 pr-4 text-sm",
                  errors.confirmPassword && "border-red-500"
                )}
              />
            </div>
            {errors.confirmPassword && (
              <p className="text-sm font-bold text-red-600">
                {errors.confirmPassword}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className={cn(
              "brutal-btn-blue w-full py-3 text-base",
              loading && "opacity-70 cursor-not-allowed"
            )}
          >
            {loading ? (
              <span className="inline-flex items-center gap-2">
                <Loader2 className="h-5 w-5 animate-spin" strokeWidth={2.5} />
                ĐANG TẠO TÀI KHOẢN...
              </span>
            ) : (
              "TẠO TÀI KHOẢN"
            )}
          </button>

          <p className="text-center text-sm font-bold text-gray-600">
            Đã có tài khoản?{" "}
            <Link
              href="/login"
              className="font-black uppercase text-black underline decoration-[3px] underline-offset-4 hover:text-[#60A5FA]"
            >
              Đăng nhập
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
