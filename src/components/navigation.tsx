"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { LayoutDashboard, CreditCard, History, LogOut, Plus } from "lucide-react";
import { LayoutGroup, motion, useReducedMotion } from "framer-motion";
import { useAuth } from "../context/auth-context";
import { BrandMark } from "./brand-mark";
import { CardSwitcher } from "./card-switcher";

const mainNavItems = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard },
  { label: "Transactions", href: "/transactions", icon: CreditCard },
  { label: "Statements", href: "/statements", icon: History },
];

const addNavItem = { label: "Add", href: "/add", icon: Plus };

const allNavItems = [...mainNavItems, addNavItem];

export function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();

  return (
    <aside className="hidden md:flex md:w-64 flex-col fixed top-6 bottom-6 left-6 glass-nav border border-white/5 rounded-3xl p-6 z-30 shadow-2xl shadow-black/45">
      {/* Header Logo */}
      <div className="flex items-center space-x-3 mb-10 mt-2 group cursor-pointer">
        <BrandMark className="h-8 w-8 rounded-lg border-blue-400/20 shadow-none shrink-0" />
        <span className="text-xl font-bold tracking-tight text-white font-sans bg-clip-text bg-linear-to-r from-white via-slate-100 to-sky-200">
          Offset
        </span>
      </div>

      <div className="mb-7"><label className="mb-2 block text-[10px] font-bold uppercase tracking-wider text-zinc-500">Active card</label><CardSwitcher /></div>

      {/* Nav links */}
      <nav className="flex-1 space-y-1.5 relative">
        {allNavItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative flex items-center space-x-3.5 px-4 py-3 rounded-xl transition-all duration-300 cursor-pointer font-bold text-sm group z-10 ${
                isActive
                  ? "text-white"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {isActive && (
                <motion.div
                  layoutId="activeDesktopTab"
                  className="absolute inset-0 bg-white/15 border border-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_1px_2px_rgba(0,0,0,0.15)] rounded-xl -z-10 backdrop-blur-sm"
                  transition={{
                    type: "spring",
                    stiffness: 380,
                    damping: 30,
                  }}
                />
              )}
              <Icon
                className={`w-5 h-5 transition-transform group-hover:scale-105 ${isActive ? "text-[#60A5FA]" : "text-zinc-400"}`}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Profile Card / Log Out */}
      {user && (
        <div className="border-t border-zinc-800/40 pt-5 mt-auto flex flex-col gap-4">
          <div className="flex items-center space-x-3 px-2">
            <Link href="/settings" className="cursor-pointer shrink-0">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || "User"}
                  className="w-9 h-9 rounded-full ring-2 ring-blue-500/20 hover:scale-105 transition-transform"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-zinc-850 flex items-center justify-center text-blue-400 font-semibold uppercase hover:scale-105 transition-transform">
                  {user.displayName?.charAt(0) || "U"}
                </div>
              )}
            </Link>
            <div className="flex-1 min-w-0">
              <Link href="/settings" className="hover:underline cursor-pointer">
                <p className="text-xs font-semibold text-zinc-200 truncate">
                  {user.displayName || "Active User"}
                </p>
              </Link>
              <p className="text-[10px] text-zinc-500 truncate">
                {user.email}
              </p>
            </div>
          </div>

          <button
            onClick={logout}
            className="flex items-center space-x-3 px-4 py-3 rounded-xl text-zinc-450 hover:text-rose-400 hover:bg-rose-950/10 border border-transparent hover:border-rose-900/20 transition-all text-sm font-medium cursor-pointer"
          >
            <LogOut className="w-5 h-5" />
            <span>Sign Out</span>
          </button>
        </div>
      )}
    </aside>
  );
}

export function BottomNav() {
  const pathname = usePathname();
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const [preview, setPreview] = useState<{ path: string; index: number } | null>(null);
  const gestureRef = useRef<{ pointerId: number; x: number; y: number; index: number; dragging: boolean } | null>(null);
  const suppressClickRef = useRef(false);
  const activeIndex = allNavItems.findIndex(
    (item) => pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href))
  );
  const selectedIndex = preview?.path === pathname ? preview.index : activeIndex;
  const lensTransition = reduceMotion
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 440, damping: 36, mass: 0.8 };

  const renderItem = (item: (typeof allNavItems)[number], index: number) => {
    const Icon = item.icon;
    const isActive = selectedIndex === index;
    const isAdd = item.href === "/add";
    const iconColors = ["text-[#f472b6]", "text-[#64d2ff]", "text-[#34d399]", "text-[#b58dfa]"];

    return (
      <Link
        key={item.href}
        href={item.href}
        data-dock-index={index}
        draggable={false}
        onNavigate={() => setPreview({ path: pathname, index })}
        aria-current={activeIndex === index ? "page" : undefined}
        aria-label={isAdd ? "Add transaction" : item.label}
        className={`dock-link ${isAdd ? "dock-add dock-glass" : "flex-1"}`}
      >
        {isActive && (
          <motion.span
            aria-hidden="true"
            layoutId={reduceMotion ? undefined : "dock-lens"}
            className="dock-lens"
            initial={false}
            transition={lensTransition}
          />
        )}
        <motion.span
          className="dock-link-content"
          initial={false}
          animate={{ scale: isActive && !reduceMotion ? 1.04 : 1 }}
          whileTap={reduceMotion ? undefined : { scale: 0.92 }}
          transition={lensTransition}
        >
          <Icon
            aria-hidden="true"
            className={`${isAdd ? "h-6 w-6" : "h-[22px] w-[22px]"} ${iconColors[index]}`}
            strokeWidth={isActive ? 2.25 : 1.8}
          />
          {!isAdd && (
            <span className="dock-label">{item.label.replace("Dashboard", "Home")}</span>
          )}
        </motion.span>
      </Link>
    );
  };

  return (
    <nav aria-label="Main navigation" className="dock-position md:hidden">
      <LayoutGroup id="mobile-dock">
        <div
          className="dock-shell"
          onPointerDown={(event) => {
            if (!event.isPrimary || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            suppressClickRef.current = false;
            const link = (event.target as HTMLElement).closest<HTMLElement>("[data-dock-index]");
            if (!link) return;
            const index = Number(link.dataset.dockIndex);
            gestureRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, index, dragging: false };
            setPreview({ path: pathname, index });
          }}
          onPointerMove={(event) => {
            const bounds = event.currentTarget.getBoundingClientRect();
            if (!reduceMotion) {
              const x = Math.max(0, Math.min(100, (event.clientX - bounds.left) / bounds.width * 100));
              event.currentTarget.style.setProperty("--dock-light-x", `${x}%`);
            }
            const gesture = gestureRef.current;
            if (!gesture || gesture.pointerId !== event.pointerId) return;
            const dx = Math.abs(event.clientX - gesture.x);
            const dy = Math.abs(event.clientY - gesture.y);
            if (!gesture.dragging) {
              if (dy > 8 && dy > dx) {
                gestureRef.current = null;
                setPreview(null);
                return;
              }
              if (dx < 6) return;
              gesture.dragging = true;
              event.currentTarget.setPointerCapture(event.pointerId);
            }
            // Choose the nearest tab, including the gap before the Add button.
            let nearestIndex = gesture.index;
            let nearestDistance = Infinity;
            event.currentTarget.querySelectorAll<HTMLElement>("[data-dock-index]").forEach((link) => {
              const rect = link.getBoundingClientRect();
              const distance = Math.abs(event.clientX - (rect.left + rect.width / 2));
              if (distance < nearestDistance) {
                nearestDistance = distance;
                nearestIndex = Number(link.dataset.dockIndex);
              }
            });
            if (gesture.index !== nearestIndex) {
              gesture.index = nearestIndex;
              setPreview({ path: pathname, index: nearestIndex });
            }
          }}
          onPointerLeave={(event) => {
            event.currentTarget.style.removeProperty("--dock-light-x");
            if (gestureRef.current && !gestureRef.current.dragging) {
              gestureRef.current = null;
              setPreview(null);
            }
          }}
          onPointerUp={(event) => {
            if (event.pointerType !== "mouse") event.currentTarget.style.removeProperty("--dock-light-x");
            const gesture = gestureRef.current;
            if (!gesture || gesture.pointerId !== event.pointerId) return;
            gestureRef.current = null;
            if (gesture.dragging) {
              suppressClickRef.current = true;
              const bounds = event.currentTarget.getBoundingClientRect();
              const inside = event.clientX >= bounds.left && event.clientX <= bounds.right && event.clientY >= bounds.top && event.clientY <= bounds.bottom;
              if (inside) {
                router.push(allNavItems[gesture.index].href);
              } else {
                setPreview(null);
              }
              if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
            }
          }}
          onPointerCancel={(event) => {
            gestureRef.current = null;
            setPreview(null);
            event.currentTarget.style.removeProperty("--dock-light-x");
          }}
          onLostPointerCapture={() => {
            if (gestureRef.current) {
              gestureRef.current = null;
              setPreview(null);
            }
          }}
          onClickCapture={(event) => {
            if (suppressClickRef.current && event.detail !== 0) {
              event.preventDefault();
              event.stopPropagation();
              suppressClickRef.current = false;
            } else if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
              setPreview(null);
            }
          }}
          onContextMenu={(event) => {
            if (gestureRef.current) event.preventDefault();
          }}
        >
          <div className="dock-main dock-glass">
            {mainNavItems.map(renderItem)}
          </div>
          {renderItem(addNavItem, 3)}
        </div>
      </LayoutGroup>
    </nav>
  );
}
