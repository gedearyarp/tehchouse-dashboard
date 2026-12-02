import { LogOut } from "lucide-react";
import { logout } from "@/app/login/actions";

export function LogoutButton() {
  return (
    <form action={logout}>
      <button className="inline-flex items-center gap-1.5 text-xs text-ink-3 transition-colors hover:text-ink">
        <LogOut size={13} /> Sign out
      </button>
    </form>
  );
}
