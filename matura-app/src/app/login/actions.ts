"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

const USERS: Record<string, string> = {
  radek: "radek",
  maciek: "maciek",
  maja: "maja",
};

export async function login(
  _prev: { error: string } | null,
  formData: FormData,
): Promise<{ error: string }> {
  const username = (formData.get("username") as string | null) ?? "";
  const password = (formData.get("password") as string | null) ?? "";

  if (USERS[username] === password) {
    (await cookies()).set("user", username, { httpOnly: true, path: "/" });
    redirect("/");
  }

  return { error: "Nieprawidłowy login lub hasło" };
}

export async function logout() {
  (await cookies()).delete("user");
  redirect("/login");
}
