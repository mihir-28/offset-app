import { setDoc as fsSetDoc, updateDoc as fsUpdateDoc, WriteBatch } from "firebase/firestore";

/**
 * Firestore write promises resolve only after the server acknowledges them, so awaiting one
 * offline hangs forever. The write is already in the persistent local queue by then, so stop
 * waiting after a short grace period. Rejections inside that period still propagate.
 */
async function settle(write: Promise<void>): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let queued = false;
  write.catch((error) => {
    if (queued) console.error("Queued Firestore write was rejected:", error);
  });
  const offline = typeof navigator !== "undefined" && navigator.onLine === false;
  const grace = new Promise<void>((resolve) => {
    timer = setTimeout(() => {
      queued = true;
      resolve();
    }, offline ? 0 : 5000);
  });
  try {
    await Promise.race([write, grace]);
  } finally {
    clearTimeout(timer);
  }
}

export const setDoc = ((...args: Parameters<typeof fsSetDoc>) => settle(fsSetDoc(...args))) as typeof fsSetDoc;
export const updateDoc = ((...args: Parameters<typeof fsUpdateDoc>) => settle(fsUpdateDoc(...args))) as typeof fsUpdateDoc;
export const commitBatch = (batch: WriteBatch) => settle(batch.commit());
