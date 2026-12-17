"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Mail, Lock, User, Loader2 } from "lucide-react";
import { signUpAction } from "@/app/actions/auth";
import { clearUserCache } from "@/lib/hooks/use-user";
import { registerSchema } from "@/lib/validations";
import { AuthField } from "@/components/layout/auth-field";
import { AuthScene } from "@/components/layout/auth-scene";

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
      const { error } = await signUpAction({
        email: result.data.email,
        password: result.data.password,
        confirmPassword: result.data.confirmPassword,
        displayName: result.data.displayName,
      });

      if (error) {
        setGlobalError(error.message);
        return;
      }

      clearUserCache();
      router.refresh();
      router.push("/");
    } catch {
      setGlobalError("Đã có lỗi xảy ra. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthScene title="Tạo tài khoản" tagline="Tạo tài khoản rồi rủ cả nhóm cùng lên kế hoạch.">
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {globalError ? (
          <p role="alert" className="rounded-2xl bg-white/80 px-5 py-3 text-sm font-medium text-[#9F1D12]">
            {globalError}
          </p>
        ) : null}
        <AuthField
          name="displayName"
          label="Tên hiển thị"
          icon={User}
          type="text"
          autoComplete="name"
          placeholder="Tên cả nhóm hay gọi bạn"
          value={form.displayName}
          onChange={handleChange}
          disabled={loading}
          error={errors.displayName}
        />
        <AuthField
          name="email"
          label="Email"
          icon={Mail}
          type="email"
          autoComplete="email"
          placeholder="ban@email.com"
          value={form.email}
          onChange={handleChange}
          disabled={loading}
          error={errors.email}
        />
        <AuthField
          name="password"
          label="Mật khẩu"
          icon={Lock}
          type="password"
          autoComplete="new-password"
          value={form.password}
          onChange={handleChange}
          disabled={loading}
          error={errors.password}
        />
        <AuthField
          name="confirmPassword"
          label="Nhập lại mật khẩu"
          icon={Lock}
          type="password"
          autoComplete="new-password"
          value={form.confirmPassword}
          onChange={handleChange}
          disabled={loading}
          error={errors.confirmPassword}
        />
        <button type="submit" disabled={loading} className="brutal-btn-lime !mt-6 min-h-[3.25rem] w-full gap-2 text-base">
          {loading ? <Loader2 className="size-5 animate-spin" strokeWidth={2.5} aria-hidden /> : null}
          {loading ? "Đang tạo tài khoản" : "Tạo tài khoản"}
        </button>
        <p className="text-center text-sm">
          Đã có tài khoản?
          <Link href="/login" className="-my-3 ml-1.5 inline-block py-3 font-semibold underline decoration-2 underline-offset-4">
            Đăng nhập
          </Link>
        </p>
      </form>
    </AuthScene>
  );
}
