
"use server";

import { redirect } from "next/navigation";
import {
  createSession,
  loginStaff,
  loginStudent,
  getDashboardPathForRole,
} from "@/lib/auth";

export interface LoginState {
  error?: string;
}

export async function loginAction(
  _prevState: LoginState,
  formData: FormData
): Promise<LoginState> {
  const loginType = formData.get("loginType");
  const identifier = formData.get("identifier");
  const password = formData.get("password");

  if (
    typeof identifier !== "string" ||
    typeof password !== "string" ||
    !identifier.trim() ||
    !password
  ) {
    return { error: "Please enter your login details." };
  }

  if (password.length > 128 || identifier.length > 100) {
    return { error: "Invalid login credentials." };
  }

  const user =
    loginType === "student"
      ? await loginStudent(identifier, password)
      : loginType === "staff"
        ? await loginStaff(identifier, password)
        : null;

  if (!user) {
    return { error: "Invalid login credentials." };
  }

  await createSession(user);

  redirect(getDashboardPathForRole(user.role));
}

export async function logoutAction(): Promise<void> {
  const { destroySession } = await import("@/lib/auth");

  await destroySession();
  redirect("/login");
}
