"use client";

import { useState, type ComponentProps } from "react";
import { Eye, EyeOff, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface AuthFieldProps extends Omit<ComponentProps<"input">, "className"> {
  name: string;
  label: string;
  icon: LucideIcon;
  error?: string;
}

/** Ô nhập dạng viên nang khoét vào kính. Ô mật khẩu có nút hiện/ẩn. */
export function AuthField({ name, label, icon: Icon, error, type, ...input }: AuthFieldProps) {
  const [shown, setShown] = useState(false);
  const isPassword = type === "password";
  const Toggle = shown ? EyeOff : Eye;

  return (
    <div>
      <label htmlFor={name} className="mb-1.5 block pl-5 text-sm font-semibold">
        {label}
      </label>
      <div className="relative">
        <Icon
          className="pointer-events-none absolute left-5 top-1/2 size-[1.1rem] -translate-y-1/2 text-[#123640]/70"
          strokeWidth={2}
          aria-hidden
        />
        <input
          {...input}
          id={name}
          name={name}
          type={isPassword && shown ? "text" : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${name}-error` : undefined}
          className={cn("glass-input h-[3.25rem] w-full pl-12", isPassword ? "pr-14" : "pr-5")}
        />
        {isPassword ? (
          <button
            type="button"
            onClick={() => setShown((v) => !v)}
            aria-label={shown ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
            className="absolute right-1.5 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full text-[#123640]/75 hover:bg-white/60"
          >
            <Toggle className="size-[1.1rem]" strokeWidth={2} aria-hidden />
          </button>
        ) : null}
      </div>
      {error ? (
        <p id={`${name}-error`} className="mt-1.5 pl-5 text-sm font-medium text-[#9F1D12]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
