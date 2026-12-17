import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Bộ ô nhập dùng chung cho mọi biểu mẫu.
 * Chữ trong ô luôn 16px: nhỏ hơn thì iPhone tự phóng to trang khi chạm vào.
 */
export const fieldClass =
  "brutal-input h-12 w-full min-w-0 px-4 text-base md:text-base aria-invalid:border-[#B42318]";
export const textareaClass =
  "brutal-input field-sizing-content min-h-20 w-full resize-none px-4 py-3 text-base md:text-base";

export function FormField({
  id,
  label,
  hint,
  error,
  children,
  className,
}: {
  id?: string;
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
        {hint ? <span className="font-normal text-[#123640]/75"> {hint}</span> : null}
      </label>
      {children}
      <FieldError>{error}</FieldError>
    </div>
  );
}

export function FieldError({ children }: { children?: React.ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="mt-1.5 text-sm font-semibold text-[#B42318]">
      {children}
    </p>
  );
}

export function FormAlert({ children }: { children?: React.ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
      {children}
    </p>
  );
}

export type Choice = { value: string; label: string; icon?: LucideIcon; bg?: string };

/** Chọn bằng một chạm thay cho danh sách thả xuống. */
export function ChoiceChips({
  legend,
  hint,
  name,
  type = "radio",
  options,
  selected,
  onToggle,
  action,
  tiles = false,
}: {
  legend: string;
  hint?: string;
  name: string;
  type?: "radio" | "checkbox";
  options: Choice[];
  selected: (value: string) => boolean;
  onToggle: (value: string) => void;
  action?: React.ReactNode;
  /** Ô đều nhau, biểu tượng trên chữ, gọn trong một hàng */
  tiles?: boolean;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="float-left mb-1.5 w-full">
        <span className="flex items-center justify-between gap-3 text-sm font-semibold">
          <span>
            {legend}
            {hint ? <span className="font-normal text-[#123640]/75"> {hint}</span> : null}
          </span>
          {action}
        </span>
      </legend>
      <div className={cn("clear-both", tiles ? "flex gap-1.5" : "flex flex-wrap gap-2")}>
        {options.map(({ value, label, icon: Icon }) => {
          const on = selected(value);
          return (
            <label
              key={value}
              className={cn(
                tiles
                  ? "flex min-h-14 min-w-0 flex-auto flex-col items-center justify-center gap-1 rounded-2xl px-1 text-xs"
                  : "inline-flex min-h-11 max-w-full items-center gap-2 rounded-full px-4 text-sm",
                "cursor-pointer border font-semibold transition-colors select-none has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-[#D64C15]",
                on
                  ? "border-[#B93C0A] bg-[#D64C15] text-white"
                  : "border-[#123640]/14 bg-white/75 hover:bg-white"
              )}
            >
              <input
                type={type}
                name={name}
                value={value}
                checked={on}
                onChange={() => onToggle(value)}
                className="sr-only"
              />
              {Icon ? <Icon className={cn("shrink-0", tiles ? "size-5" : "size-4")} strokeWidth={2} aria-hidden /> : null}
              <span className="max-w-full truncate">{label}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
