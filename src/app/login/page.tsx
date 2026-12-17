"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Mail, Lock, Loader2 } from "lucide-react";
import { signInAction } from "@/app/actions/auth";
import { clearUserCache } from "@/lib/hooks/use-user";
import { loginSchema, type LoginInput } from "@/lib/validations";
import { AuthField } from "@/components/layout/auth-field";
import { AuthScene } from "@/components/layout/auth-scene";
import { InstallLink } from "@/components/pwa/install-app";

export default function LoginPage() {
  const router = useRouter();
  const [form, setForm] = useState<LoginInput>({ email: "", password: "" });
  const [errors, setErrors] = useState<Partial<Record<keyof LoginInput, string>>>({});
  const [globalError, setGlobalError] = useState("");
  /** Keep UI busy after success until route unmounts (avoid `finally` clearing loading while RSC navigates). */
  const [phase, setPhase] = useState<"idle" | "signingIn" | "redirecting">(
    "idle"
  );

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

    const result = loginSchema.safeParse(form);
    if (!result.success) {
      const flat = result.error.flatten();
      const fieldErrors: Partial<Record<keyof LoginInput, string>> = {};
      for (const [key, messages] of Object.entries(flat.fieldErrors)) {
        if (messages && messages.length > 0) {
          fieldErrors[key as keyof LoginInput] = messages[0];
        }
      }
      setErrors(fieldErrors);
      return;
    }

    setPhase("signingIn");
    try {
      const { error } = await signInAction({
        email: result.data.email,
        password: result.data.password,
      });

      if (error) {
        setGlobalError(error.message);
        setPhase("idle");
        return;
      }

      setPhase("redirecting");
      clearUserCache();
      router.refresh();
      router.push("/");
    } catch {
      setGlobalError("Đã có lỗi xảy ra. Vui lòng thử lại.");
      setPhase("idle");
    }
  }

  const busy = phase !== "idle";

  return (
    <AuthScene title="Đăng nhập" tagline="Lịch trình, bản đồ và chi phí của cả nhóm ở cùng một chỗ.">
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {globalError ? (
          <p role="alert" className="rounded-2xl bg-white/80 px-5 py-3 text-sm font-medium text-[#9F1D12]">
            {globalError}
          </p>
        ) : null}
        <AuthField
          name="email"
          label="Email"
          icon={Mail}
          type="email"
          autoComplete="email"
          placeholder="ban@email.com"
          value={form.email}
          onChange={handleChange}
          disabled={busy}
          error={errors.email}
        />
        <AuthField
          name="password"
          label="Mật khẩu"
          icon={Lock}
          type="password"
          autoComplete="current-password"
          value={form.password}
          onChange={handleChange}
          disabled={busy}
          error={errors.password}
        />
        <button type="submit" disabled={busy} className="brutal-btn-lime !mt-6 min-h-[3.25rem] w-full gap-2 text-base">
          {busy ? <Loader2 className="size-5 animate-spin" strokeWidth={2.5} aria-hidden /> : null}
          {phase === "signingIn"
            ? "Đang đăng nhập"
            : phase === "redirecting"
              ? "Đang mở chuyến đi của bạn"
              : "Đăng nhập"}
        </button>
        <p className="text-center text-sm">
          Chưa có tài khoản?
          <Link href="/register" className="-my-3 ml-1.5 inline-block py-3 font-semibold underline decoration-2 underline-offset-4">
            Đăng ký
          </Link>
        </p>
        <InstallLink />
      </form>
    </AuthScene>
  );
}
