export const getBucketColor = (bucketName: string) => {
  const themes = [
    { text: "text-blue-400", bg: "bg-blue-400/10", surface: "bg-blue-500/10", border: "border-blue-400/20", cardBorder: "border-blue-400/30", hoverBorder: "hover:border-blue-400/50", shine: "bg-blue-400/15", solid: "bg-blue-500" }, // 0: Blue (HOME)
    { text: "text-purple-400", bg: "bg-purple-400/10", surface: "bg-purple-500/10", border: "border-purple-400/20", cardBorder: "border-purple-400/30", hoverBorder: "hover:border-purple-400/50", shine: "bg-purple-400/15", solid: "bg-purple-500" }, // 1: Purple (MINE)
    { text: "text-emerald-400", bg: "bg-emerald-400/10", surface: "bg-emerald-500/10", border: "border-emerald-400/20", cardBorder: "border-emerald-400/30", hoverBorder: "hover:border-emerald-400/50", shine: "bg-emerald-400/15", solid: "bg-emerald-500" }, // 2: Emerald
    { text: "text-amber-400", bg: "bg-amber-400/10", surface: "bg-amber-500/10", border: "border-amber-400/20", cardBorder: "border-amber-400/30", hoverBorder: "hover:border-amber-400/50", shine: "bg-amber-400/15", solid: "bg-amber-500" }, // 3: Amber
    { text: "text-rose-400", bg: "bg-rose-400/10", surface: "bg-rose-500/10", border: "border-rose-400/20", cardBorder: "border-rose-400/30", hoverBorder: "hover:border-rose-400/50", shine: "bg-rose-400/15", solid: "bg-rose-500" }, // 4: Rose
    { text: "text-cyan-400", bg: "bg-cyan-400/10", surface: "bg-cyan-500/10", border: "border-cyan-400/20", cardBorder: "border-cyan-400/30", hoverBorder: "hover:border-cyan-400/50", shine: "bg-cyan-400/15", solid: "bg-cyan-500" }, // 5: Cyan
  ];

  const nameUpper = bucketName.toUpperCase();
  if (nameUpper === "HOME") return themes[0];
  if (nameUpper === "MINE") return themes[1];

  let hash = 0;
  for (let i = 0; i < bucketName.length; i++) {
    hash = bucketName.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = 2 + (Math.abs(hash) % 4); // Maps dynamically to indices 2..5
  return themes[index];
};
