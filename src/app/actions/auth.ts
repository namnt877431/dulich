"use server";

import { getSql } from "@/lib/server/db";
import { burnPasswordCheck, hashPassword, verifyPassword } from "@/lib/server/password";
import { createSession, destroySession, getCurrentUser } from "@/lib/server/session";
import { ActionFail, runAction } from "@/lib/server/action-result";
import { loginSchema, registerSchema } from "@/lib/validations";
import type { Profile } from "@/lib/types/database";

// Chặn dò mật khẩu: tối đa 10 lần sai / 15 phút cho mỗi email (trong bộ nhớ tiến trình).
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILS = 10;
const g = globalThis as unknown as { __dulichLoginFails?: Map<string, number[]> };
const fails: Map<string, number[]> = (g.__dulichLoginFails ??= new Map());

function recentFails(email: string): number[] {
  const now = Date.now();
  const list = (fails.get(email) ?? []).filter((t) => now - t < WINDOW_MS);
  if (list.length) fails.set(email, list);
  else fails.delete(email);
  return list;
}

const normalizeEmail = (e: string) => e.trim().toLowerCase();

export async function signInAction(input: { email: string; password: string }) {
  return runAction(async () => {
    const { email: rawEmail, password } = loginSchema.parse(input);
    const email = normalizeEmail(rawEmail);
    if (recentFails(email).length >= MAX_FAILS) {
      throw new ActionFail("Bạn đã nhập sai quá nhiều lần. Thử lại sau 15 phút.");
    }

    const rows = await getSql()<{ id: string; password_hash: string }[]>`
      select id, password_hash from profiles where email = ${email}
    `;
    const user = rows[0];
    const ok = user
      ? await verifyPassword(password, user.password_hash)
      : (await burnPasswordCheck(password), false);

    if (!user || !ok) {
      fails.set(email, [...recentFails(email), Date.now()]);
      throw new ActionFail("Email hoặc mật khẩu không đúng");
    }
    fails.delete(email);
    await createSession(user.id);
    return true;
  });
}

export async function signUpAction(input: {
  email: string;
  password: string;
  confirmPassword: string;
  displayName: string;
}) {
  return runAction(async () => {
    const data = registerSchema.parse(input);
    if (data.password.length > 200) throw new ActionFail("Mật khẩu quá dài");
    const email = normalizeEmail(data.email);
    const passwordHash = await hashPassword(data.password);

    const rows = await getSql()<{ id: string }[]>`
      insert into profiles (email, display_name, password_hash)
      values (${email}, ${data.displayName}, ${passwordHash})
      on conflict (email) do nothing
      returning id
    `;
    if (!rows[0]) throw new ActionFail("Email này đã được đăng ký", "conflict");
    await createSession(rows[0].id);
    return true;
  });
}

export async function signOutAction() {
  return runAction(async () => {
    await destroySession();
    return true;
  });
}

/** Người dùng hiện tại (cho hook useUser ở client). */
export async function getMeAction() {
  return runAction<Profile | null>(async () => getCurrentUser());
}
