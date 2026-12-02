import { safeNext } from "@/lib/studio-auth";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "Sign in / TehcHouse" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <LoginForm next={safeNext(next)} />
    </main>
  );
}
