// Blue for Home, violet for Mine, then a stable colour picked from the name.
const COLORS = ["#5DB4F5", "#A78BFA", "#3ECF9B", "#C3DE55", "#F77FA6", "#4FD3E6"];

export function getBucketColor(bucketName: string): string {
  const name = bucketName.toUpperCase();
  if (name === "HOME") return COLORS[0];
  if (name === "MINE") return COLORS[1];

  let hash = 0;
  for (let i = 0; i < bucketName.length; i++) {
    hash = bucketName.charCodeAt(i) + ((hash << 5) - hash);
  }
  return COLORS[2 + (Math.abs(hash) % 4)];
}
