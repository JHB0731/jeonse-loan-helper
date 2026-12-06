"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/", label: "전세대출" },
  { href: "/purchase", label: "주택 구입 대출" },
] as const;

export default function Nav() {
  const path = usePathname();
  return (
    <nav className="topnav" aria-label="주 메뉴">
      <span className="brand">대출 준비 도우미</span>
      <ul>
        {ITEMS.map((it) => {
          const active = it.href === "/" ? path === "/" : path.startsWith(it.href);
          return (
            <li key={it.href}>
              <Link href={it.href} aria-current={active ? "page" : undefined} className={active ? "on" : ""}>
                {it.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
