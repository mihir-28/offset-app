"use client";

import Link from "next/link";
import { Bell, ChevronRight, CreditCard, Info, MessageSquareText, SlidersHorizontal, User } from "lucide-react";
import { Card, PageTitle } from "../../components/offset-ui";
import { useAuth } from "../../context/auth-context";

export default function SettingsPage() {
  const { activeCard, cards, profile } = useAuth();
  const rows = [
    { href: "/settings/general", title: "Buckets and billing", note: activeCard ? `For ${activeCard.name}` : "Dates and who pays", icon: SlidersHorizontal },
    { href: "/settings/cards", title: "Cards", note: `${cards.length} ${cards.length === 1 ? "card" : "cards"}`, icon: CreditCard },
    { href: "/settings/notifications", title: "Reminders", note: "Before a bill is due", icon: Bell },
    { href: "/settings/feedback", title: "Send feedback", note: "Report a problem or share an idea", icon: MessageSquareText },
    { href: "/settings/account", title: "Account", note: profile?.email || "Profile and sign-out", icon: User },
    { href: "/settings/about", title: "About", note: "Version, privacy and terms", icon: Info },
  ];
  return (
    <div className="mx-auto w-full max-w-xl">
      <PageTitle title="Settings" />
      <Card className="mt-6 px-3 py-3">
        {rows.map(({ href, title, note, icon: Icon }) => (
          <Link key={href} href={href} className="flex items-center gap-4 rounded-3xl px-2.5 py-3.5 transition hover:bg-raised active:opacity-70">
            <span className="grid size-[46px] shrink-0 place-items-center rounded-2xl bg-brand/15 text-brand"><Icon className="size-[22px]" /></span>
            <span className="min-w-0 flex-1"><span className="block text-[17px] font-semibold">{title}</span><span className="block truncate text-sm text-soft">{note}</span></span>
            <ChevronRight className="size-5 shrink-0 text-zinc-500" />
          </Link>
        ))}
      </Card>
    </div>
  );
}
