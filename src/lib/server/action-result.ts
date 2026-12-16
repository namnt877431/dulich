import "server-only";
import { z } from "zod";
import { AuthzError } from "@/lib/server/authz";

/**
 * Kết quả trả về của mọi Server Action: giống { data, error } của Supabase,
 * để phía client đổi ít nhất. Không ném lỗi ra client (bản production che
 * mất nội dung lỗi), mà trả thông báo tiếng Việt.
 */
export type ActionError = {
  message: string;
  code?: "unauthorized" | "forbidden" | "not_found" | "invalid" | "conflict" | "server";
};

export type ActionResult<T> =
  | { data: T; error: null }
  | { data: null; error: ActionError };

export class ActionFail extends Error {
  constructor(
    message: string,
    readonly code: ActionError["code"] = "invalid"
  ) {
    super(message);
  }
}

function pgCode(err: unknown): string | undefined {
  return typeof err === "object" && err !== null && "code" in err
    ? String((err as { code: unknown }).code)
    : undefined;
}

export async function runAction<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { data: await fn(), error: null };
  } catch (err) {
    if (err instanceof AuthzError) {
      return { data: null, error: { message: err.message, code: err.code } };
    }
    if (err instanceof ActionFail) {
      return { data: null, error: { message: err.message, code: err.code } };
    }
    if (err instanceof z.ZodError) {
      return {
        data: null,
        error: { message: err.issues[0]?.message ?? "Dữ liệu không hợp lệ", code: "invalid" },
      };
    }
    const code = pgCode(err);
    if (code === "23505") {
      return { data: null, error: { message: "Dữ liệu đã tồn tại", code: "conflict" } };
    }
    if (code === "22P02" || code === "23514" || code === "23503") {
      return { data: null, error: { message: "Dữ liệu không hợp lệ", code: "invalid" } };
    }
    console.error("[action] lỗi không mong đợi:", err);
    return { data: null, error: { message: "Lỗi máy chủ, vui lòng thử lại", code: "server" } };
  }
}
