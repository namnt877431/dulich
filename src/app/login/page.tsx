"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Plane, Mail, Lock, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { loginSchema, type LoginInput } from "@/lib/validations";
import { cn } from "@/lib/utils";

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
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: result.data.email,
        password: result.data.password,
      });

      if (error) {
        setGlobalError(error.message);
        setPhase("idle");
        return;
      }

      setPhase("redirecting");
      router.refresh();
      router.push("/");
    } catch {
      setGlobalError("Đã có lỗi xảy ra. Vui lòng thử lại.");
      setPhase("idle");
    }
  }

  const busy = phase !== "idle";

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#F3F4F6] p-3 sm:p-4">
      <div
        aria-hidden="true"
        className="login-aurora-layer animate-login-aurora-a left-[-12rem] top-[-8rem] h-[24rem] w-[24rem] bg-[radial-gradient(circle_at_center,_rgba(163,230,53,0.95),_rgba(163,230,53,0.12)_65%,_transparent_100%)]"
      />
      <div
        aria-hidden="true"
        className="login-aurora-layer animate-login-aurora-b right-[-10rem] top-[18%] h-[22rem] w-[22rem] bg-[radial-gradient(circle_at_center,_rgba(163,230,53,0.7),_rgba(163,230,53,0.1)_62%,_transparent_100%)]"
      />
      <div
        aria-hidden="true"
        className="login-aurora-layer animate-login-aurora-c bottom-[-12rem] left-[18%] h-[26rem] w-[26rem] bg-[radial-gradient(circle_at_center,_rgba(163,230,53,0.6),_rgba(163,230,53,0.08)_62%,_transparent_100%)]"
      />
      {phase === "redirecting" ? (
        <div
          className="animate-brutal-login-overlay fixed inset-0 z-20 flex items-center justify-center bg-black/70 backdrop-blur-sm"
          aria-live="polite"
          aria-busy="true"
        >
          <div className="animate-brutal-login-panel brutal-card flex max-w-xs flex-col items-center gap-4 border-[3px] border-black bg-[#FEF9C3] p-6 text-center brutal-shadow-lg">
            <div className="border-[3px] border-black bg-[#A3E635] p-4 brutal-shadow-lg animate-bounce">
              <Plane className="h-9 w-9 text-black" strokeWidth={2.5} />
            </div>
            <p className="text-base font-black uppercase text-black">
              Đang vào DU LỊCH ZI ZU…
            </p>
            <p className="max-w-[260px] text-sm font-bold text-gray-800">
              Đang tải trang chủ và chuẩn bị hành trình cho bạn, vui lòng đợi một chút.
            </p>
          </div>
        </div>
      ) : null}
      <div className="relative z-10 w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mb-4 inline-flex items-center gap-3">
            <div className="brutal-card inline-flex items-center justify-center p-3 bg-[#A3E635]">
              <Plane className="h-8 w-8 text-black" strokeWidth={2.5} />
            </div>
          </div>
          <h1 className="brutal-heading text-5xl text-black">DU LỊCH ZI ZU</h1>
          <p className="mt-2 text-lg font-bold text-gray-600">
            Lịch trình du lịch của bạn
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className={cn(
            "brutal-card relative space-y-5 p-8 overflow-hidden transition-opacity duration-500 ease-out",
            phase === "redirecting" && "pointer-events-none opacity-60"
          )}
          noValidate
        >
          <h2 className="brutal-heading text-2xl text-black">ĐĂNG NHẬP</h2>

          {globalError && (
            <div className="border-[3px] border-black bg-red-100 p-3 text-sm font-bold text-red-700">
              {globalError}
            </div>
          )}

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
                disabled={busy}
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
                disabled={busy}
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

          <button
            type="submit"
            disabled={busy}
            className={cn(
              "brutal-btn-lime w-full py-3 text-base",
              busy && "opacity-70 cursor-not-allowed"
            )}
          >
            {phase === "signingIn" ? (
              <span className="inline-flex items-center gap-2">
                <Loader2 className="h-5 w-5 animate-spin" strokeWidth={2.5} />
                ĐANG ĐĂNG NHẬP…
              </span>
            ) : phase === "redirecting" ? (
              <span className="inline-flex items-center gap-2">
                <Loader2 className="h-5 w-5 animate-spin" strokeWidth={2.5} />
                ĐANG CHUYỂN HƯỚNG…
              </span>
            ) : (
              "ĐĂNG NHẬP"
            )}
          </button>

          <p className="text-center text-sm font-bold text-gray-600">
            Chưa có tài khoản?{" "}
            <Link
              href="/register"
              className="font-black uppercase text-black underline decoration-[3px] underline-offset-4 hover:text-[#60A5FA]"
            >
              Đăng ký
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
