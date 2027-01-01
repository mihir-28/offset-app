"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { House, List, Plus, ReceiptText, Settings } from "lucide-react";
import { LayoutGroup, motion, useReducedMotion } from "framer-motion";
import { BrandMark } from "./brand-mark";
import { CardSwitcher } from "./card-switcher";

const mainNavItems = [
  { label: "Home", href: "/", icon: House },
  { label: "Spending", href: "/transactions", icon: List },
  { label: "Bills", href: "/statements", icon: ReceiptText },
];

const addNavItem = { label: "Add", href: "/add", icon: Plus };

const allNavItems = [...mainNavItems, addNavItem];

const isOpen = (pathname: string, href: string) => pathname === href || (href !== "/" && pathname.startsWith(href));

export function Sidebar() {
  const pathname = usePathname();
  const link = (item: { label: string; href: string; icon: typeof House }) => {
    const Icon = item.icon;
    const active = isOpen(pathname, item.href);
    return (
      <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={`flex h-[52px] items-center gap-3.5 rounded-full px-[18px] text-[17px] transition ${active ? "bg-cream font-semibold text-ink" : "font-medium text-soft hover:bg-raised hover:text-cream"}`}>
        <Icon className="size-5" /> {item.label}
      </Link>
    );
  };

  return (
    <aside className="fixed inset-y-4 left-4 z-30 hidden w-[250px] flex-col gap-2 rounded-[28px] bg-card px-3.5 py-5 lg:flex">
      <Link href="/" className="flex items-center gap-3 px-2.5 pb-5"><BrandMark className="size-9" /><span className="display text-[23px]">Offset</span></Link>
      {mainNavItems.map(link)}
      <div className="flex-1" />
      <CardSwitcher className="max-w-full bg-ink dark:bg-ink" />
      {link({ label: "Settings", href: "/settings", icon: Settings })}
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
    (item) => isOpen(pathname, item.href)
  );
  const selectedIndex = preview?.path === pathname ? preview.index : activeIndex;
  const lensTransition = reduceMotion
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 440, damping: 36, mass: 0.8 };

  const renderItem = (item: (typeof allNavItems)[number], index: number) => {
    const Icon = item.icon;
    const isActive = selectedIndex === index;
    const isAdd = item.href === "/add";

    return (
      <Link
        key={item.href}
        href={item.href}
        data-dock-index={index}
        draggable={false}
        onNavigate={() => setPreview({ path: pathname, index })}
        aria-current={activeIndex === index ? "page" : undefined}
        aria-label={isAdd ? "Add purchase" : item.label}
        data-active={isActive && !isAdd}
        className={`dock-link ${isAdd ? "dock-add" : ""}`}
      >
        {isActive && !isAdd && (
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
          animate={{ scale: 1 }}
          whileTap={reduceMotion ? undefined : { scale: 0.92 }}
          transition={lensTransition}
        >
          <Icon aria-hidden="true" className={isAdd ? "size-[30px]" : "size-[22px]"} strokeWidth={isAdd ? 2.25 : 2} />
          {isActive && !isAdd && <span>{item.label}</span>}
        </motion.span>
      </Link>
    );
  };

  return (
    <nav aria-label="Main navigation" className="dock-position lg:hidden">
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
            // Equal zones, not tab positions: the open tab is wider, so positions shift mid-drag.
            const tabs = event.currentTarget.querySelector(".dock-main")!.getBoundingClientRect();
            const zone = Math.floor(((event.clientX - tabs.left) / tabs.width) * mainNavItems.length);
            const nearestIndex = Math.max(0, Math.min(mainNavItems.length, zone));
            if (gesture.index !== nearestIndex) {
              gesture.index = nearestIndex;
              setPreview({ path: pathname, index: nearestIndex });
            }
          }}
          onPointerLeave={() => {
            if (gestureRef.current && !gestureRef.current.dragging) {
              gestureRef.current = null;
              setPreview(null);
            }
          }}
          onPointerUp={(event) => {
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
          onPointerCancel={() => {
            gestureRef.current = null;
            setPreview(null);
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
          <div className="dock-main">
            {mainNavItems.map(renderItem)}
          </div>
          {renderItem(addNavItem, 3)}
        </div>
      </LayoutGroup>
    </nav>
  );
}
