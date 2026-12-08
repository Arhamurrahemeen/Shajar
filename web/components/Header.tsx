"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "./Icon";

type Me = { id: string; role: "factory" | "farmer"; name: string };
const FACTORY_LINKS = [
  { href: "/", label: "Dashboard", match: (p: string) => p === "/" },
  { href: "/plots/kotri", label: "Plots", match: (p: string) => p.startsWith("/plots") },
  { href: "/check", label: "Check land", match: (p: string) => p.startsWith("/check") },
];
const FARMER_LINKS = [
  { href: "/farmer", label: "My land", match: (p: string) => p.startsWith("/farmer") },
  { href: "/check", label: "Check land", match: (p: string) => p.startsWith("/check") },
];

export function Header() {
  const path = usePathname();
  const [me, setMe] = useState<Me | null>(null);
  useEffect(() => { fetch("/api/me").then((r) => (r.ok ? r.json() : null)).then(setMe).catch(() => {}); }, []);
  const links = me?.role === "farmer" ? FARMER_LINKS : FACTORY_LINKS;
  const logout = async () => { await fetch("/api/logout", { method: "POST" }); window.location.href = "/login"; };

  return (
    <header className="topbar">
      <div className="topbar-in">
        <Link href={me?.role === "farmer" ? "/farmer" : "/"} className="brand">
          <span className="brand-mark"><Icon name="tree" size={20} stroke={2} color="#fff" /></span>
          <span className="brand-name">Shajar</span>
        </Link>
        <nav aria-label="Main" className="nav">
          {me && links.map((l) => <Link key={l.href} href={l.href} aria-current={l.match(path) ? "page" : undefined}>{l.label}</Link>)}
        </nav>
        {me && (
          <span className="factory">
            <Icon name={me.role === "factory" ? "factory" : "pin"} size={16} stroke={2} color="#4a564e" />{me.name}
            <button type="button" onClick={logout} className="btn ghost" style={{ minHeight: 32, padding: "0 12px", marginLeft: 6 }}>Log out</button>
          </span>
        )}
      </div>
    </header>
  );
}
