"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { ArrowLeft, CreditCard, Plus, Trash2 } from "lucide-react";
import { useAuth } from "../../../context/auth-context";
import { archiveCard } from "../../../lib/db-helpers";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { toast } from "sonner";
import { confirmAction } from "../../../components/confirm-dialog";
import { CycleDaySelect } from "../../../components/cycle-day-select";

export default function CardsSettingsPage() {
  const { cards, activeCard, selectCard, refreshCards, createAndSelectCard } = useAuth();
  const [name, setName] = useState("");
  const [cycleDay, setCycleDay] = useState(17);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const addCard = async (event: FormEvent) => { event.preventDefault(); if (!name.trim()) return; setSaving(true); setError(""); try { await createAndSelectCard(name, cycleDay); setName(""); } catch (error) { console.error("Card creation failed:", error); setError((error as { message?: string }).message || "Could not add card. Check your connection and try again."); } finally { setSaving(false); } };
  const archive = async (id: string) => { if (cards.length < 2) return toast.error("Keep at least one active card."); if (!await confirmAction({ title: "Archive this card?", description: "It disappears from the app and its reminders stop. Its history stays saved.", confirmLabel: "Archive", destructive: true })) return; await archiveCard(id); await refreshCards(); if (activeCard?.id === id) await selectCard(cards.find((card) => card.id !== id)!.id); };
  return <div className="mx-auto w-full max-w-md space-y-5"><Link href="/settings" className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-400 hover:text-white"><ArrowLeft className="h-4 w-4" /> Settings</Link><div><h2 className="text-2xl font-bold text-white">Cards</h2><p className="mt-1 text-xs text-zinc-500">Switch, add, and archive cards.</p></div><div className="overflow-hidden rounded-2xl border border-zinc-800 bg-[#111113]">{cards.map((card) => <div key={card.id} className="flex items-center gap-3 border-b border-zinc-800/70 px-4 py-3 last:border-b-0"><CreditCard className="h-4 w-4 text-blue-400" /><button onClick={() => void selectCard(card.id)} className="min-w-0 flex-1 text-left"><p className="truncate text-sm font-semibold text-zinc-100">{card.name}</p><p className="text-[10px] text-zinc-500">Cycle starts {card.cycleStartDay}</p></button>{activeCard?.id === card.id ? <span className="text-[10px] font-bold text-blue-400">ACTIVE</span> : <Button variant="ghost" size="icon-sm" onClick={() => void archive(card.id)} className="text-zinc-400 hover:text-red-400"><Trash2 className="h-3.5 w-3.5" /></Button>}</div>)}</div><form onSubmit={addCard} className="space-y-2"><div className="flex gap-2"><Input value={name} onChange={(event) => setName(event.target.value)} placeholder="New card name" className="h-11 rounded-xl border-zinc-800 bg-zinc-900 text-zinc-100" /><Button type="submit" disabled={saving || !name.trim()} className="h-11 rounded-xl bg-blue-500 text-black hover:bg-blue-600"><Plus className="mr-1 h-4 w-4" /> {saving ? "Adding" : "Add"}</Button></div><CycleDaySelect id="new-card-cycle-day" value={cycleDay} onChange={setCycleDay} />{error && <p role="alert" className="text-xs text-red-400">{error}</p>}</form></div>;
}
