"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { roundButton } from "./offset-ui";

export function BackButton() {
  const router = useRouter();
  return (
    <button onClick={() => { if (window.history.length > 1) router.back(); else router.push("/"); }} aria-label="Back" className={roundButton}>
      <ArrowLeft className="size-[22px]" />
    </button>
  );
}
