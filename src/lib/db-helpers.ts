import {
  collection,
  doc,
  getDoc,
  serverTimestamp,
  Timestamp,
  getDocs,
  query,
  where,
  writeBatch,
  deleteField,
  DocumentData,
  QueryDocumentSnapshot,
} from "firebase/firestore";
import { db } from "./firebase";
import { commitBatch, setDoc, updateDoc } from "./firestore-write";
import { getCycleBounds, getCycleId, getCycleTitle, getReplacementBounds, isStaleCycleId } from "./cycle-utils";
import { EncryptedPayload, decryptForUser, encryptForUser, hasEncryptedPayload } from "./crypto";

export const DEFAULT_BUCKETS = ["Default"];

export interface TransactionData {
  id?: string;
  userId: string;
  transactionName: string;
  amount: number;
  deposit: number;
  owner: string;
  transactionDate: Date;
  cycleId: string;
  cardId: string;
  deleted?: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
  encryptedPayload?: EncryptedPayload;
}

export interface StatementCycleData {
  id: string;
  userId: string;
  cardId: string;
  startDate: Date;
  endDate: Date;
  title: string;
  year: number;
  status: "OPEN" | "CLOSED";
  paidAt?: string;
  createdAt?: Timestamp;
  encryptedPayload?: EncryptedPayload;
}

export interface CardData {
  id: string;
  userId: string;
  name: string;
  cycleStartDay: number;
  /** Days between statement close and payment due date. Unset means the user has not told us. */
  dueDays?: number;
  buckets?: string[];
  archived?: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

interface EncryptedTransactionPayload {
  transactionName: string;
  amount: number;
  deposit: number;
  owner: string;
  transactionDate: string;
}

interface EncryptedStatementPayload {
  startDate: string;
  endDate: string;
  title: string;
  year: number;
  status: "OPEN" | "CLOSED";
  paidAt?: string;
}

interface EncryptedCardPayload {
  name: string;
  cycleStartDay: number;
  dueDays?: number;
  buckets?: string[];
}

function toDate(value: unknown) {
  if (value instanceof Date) return value;
  if (value instanceof Timestamp) return value.toDate();
  if (value && typeof value === "object" && "seconds" in value) {
    return new Date((value as { seconds: number }).seconds * 1000);
  }
  if (typeof value === "string") return new Date(value);
  return new Date();
}

async function encryptTransactionPayload(userId: string, data: Omit<TransactionData, "userId" | "cycleId" | "cardId">) {
  return encryptForUser<EncryptedTransactionPayload>(userId, {
    transactionName: data.transactionName,
    amount: Number(data.amount),
    deposit: Number(data.deposit) || 0,
    owner: data.owner,
    transactionDate: data.transactionDate.toISOString(),
  });
}

async function encryptStatementPayload(userId: string, data: Omit<StatementCycleData, "userId" | "id" | "createdAt">) {
  return encryptForUser<EncryptedStatementPayload>(userId, {
    startDate: data.startDate.toISOString(),
    endDate: data.endDate.toISOString(),
    title: data.title,
    year: data.year,
    status: data.status,
    paidAt: data.paidAt,
  });
}

async function encryptCardPayload(userId: string, { name, cycleStartDay, dueDays, buckets }: EncryptedCardPayload) {
  return encryptForUser<EncryptedCardPayload>(userId, { name, cycleStartDay, dueDays, buckets });
}

export async function decryptCardDoc(data: DocumentData, fallbackId?: string): Promise<CardData> {
  const payload: EncryptedCardPayload = data.encryptedPayload
    ? await decryptForUser<EncryptedCardPayload>(data.userId, data.encryptedPayload)
    : { name: data.name || "Card", cycleStartDay: Number(data.cycleStartDay) || 17 };
  return { id: data.id || fallbackId || "", userId: data.userId, name: payload.name, cycleStartDay: payload.cycleStartDay, dueDays: payload.dueDays, buckets: Array.isArray(payload.buckets) && payload.buckets.length ? payload.buckets : undefined, archived: Boolean(data.archived), createdAt: data.createdAt, updatedAt: data.updatedAt };
}

export async function getCards(userId: string): Promise<CardData[]> {
  const snap = await getDocs(query(collection(db, "cards"), where("userId", "==", userId)));
  const cards = await Promise.all(snap.docs.map((card) => decryptCardDoc(card.data(), card.id)));
  return cards.sort((a, b) => a.name.localeCompare(b.name));
}

export async function createCard(userId: string, name: string, cycleStartDay = 17, buckets = DEFAULT_BUCKETS): Promise<CardData> {
  const trimmedName = name.trim();
  if (!trimmedName) throw new Error("Card name is required.");
  const ref = doc(collection(db, "cards"));
  await setDoc(ref, { id: ref.id, userId, archived: false, notificationCycleStartDay: cycleStartDay, encryptedPayload: await encryptCardPayload(userId, { name: trimmedName, cycleStartDay, buckets }), encryptionVersion: 1, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  return { id: ref.id, userId, name: trimmedName, cycleStartDay, buckets, archived: false };
}

export async function updateCard(card: CardData): Promise<void> {
  await updateDoc(doc(db, "cards", card.id), { notificationCycleStartDay: card.cycleStartDay, encryptedPayload: await encryptCardPayload(card.userId, { ...card, name: card.name.trim(), buckets: card.buckets || DEFAULT_BUCKETS }), encryptionVersion: 1, updatedAt: serverTimestamp() });
}

export async function ensureCardNotificationMetadata(userId: string): Promise<void> {
  const snap = await getDocs(query(collection(db, "cards"), where("userId", "==", userId)));
  const cards = await Promise.all(snap.docs.map((card) => decryptCardDoc(card.data(), card.id)));

  await Promise.all(cards.map(async (card, index) => {
    if (snap.docs[index].data().notificationCycleStartDay !== card.cycleStartDay) {
      await updateDoc(snap.docs[index].ref, { notificationCycleStartDay: card.cycleStartDay, updatedAt: serverTimestamp() });
    }
  }));
}

export async function archiveCard(cardId: string): Promise<void> {
  await updateDoc(doc(db, "cards", cardId), { archived: true, updatedAt: serverTimestamp() });
}

export async function decryptTransactionDoc(
  data: DocumentData,
  fallbackId?: string
): Promise<TransactionData> {
  if (hasEncryptedPayload(data)) {
    const encryptedDoc = data as DocumentData & { encryptedPayload: EncryptedPayload };
    const payload = await decryptForUser<EncryptedTransactionPayload>(encryptedDoc.userId, encryptedDoc.encryptedPayload);
    return {
      id: encryptedDoc.id || fallbackId,
      userId: encryptedDoc.userId,
      transactionName: payload.transactionName,
      amount: Number(payload.amount),
      deposit: Number(payload.deposit) || 0,
      owner: payload.owner,
      transactionDate: toDate(payload.transactionDate),
      cycleId: encryptedDoc.cycleId,
      cardId: encryptedDoc.cardId || "",
      deleted: encryptedDoc.deleted,
      createdAt: encryptedDoc.createdAt,
      updatedAt: encryptedDoc.updatedAt,
      encryptedPayload: encryptedDoc.encryptedPayload,
    };
  }

  return {
    id: data.id || fallbackId,
    userId: data.userId,
    transactionName: data.transactionName,
    amount: Number(data.amount),
    deposit: Number(data.deposit) || 0,
    owner: data.owner,
    transactionDate: toDate(data.transactionDate),
    cycleId: data.cycleId,
    cardId: data.cardId || "",
    deleted: data.deleted,
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
  };
}

export async function decryptStatementCycleDoc(
  data: DocumentData,
  fallbackId?: string
): Promise<StatementCycleData> {
  if (hasEncryptedPayload(data)) {
    const encryptedDoc = data as DocumentData & { encryptedPayload: EncryptedPayload };
    const payload = await decryptForUser<EncryptedStatementPayload>(encryptedDoc.userId, encryptedDoc.encryptedPayload);
    return {
      id: encryptedDoc.id || fallbackId,
      userId: encryptedDoc.userId,
      cardId: encryptedDoc.cardId || "",
      startDate: toDate(payload.startDate),
      endDate: toDate(payload.endDate),
      title: payload.title,
      year: Number(payload.year),
      status: payload.status,
      paidAt: payload.paidAt,
      createdAt: encryptedDoc.createdAt,
      encryptedPayload: encryptedDoc.encryptedPayload,
    };
  }

  return {
    id: data.id || fallbackId,
    userId: data.userId,
    cardId: data.cardId || "",
    startDate: toDate(data.startDate),
    endDate: toDate(data.endDate),
    title: data.title,
    year: Number(data.year),
    status: data.status,
    createdAt: data.createdAt,
  };
}

function deleteTransactionPlainFields() {
  return {
    transactionName: deleteField(),
    amount: deleteField(),
    deposit: deleteField(),
    owner: deleteField(),
    transactionDate: deleteField(),
  };
}

function deleteStatementPlainFields() {
  return {
    startDate: deleteField(),
    endDate: deleteField(),
    title: deleteField(),
    year: deleteField(),
    status: deleteField(),
  };
}

async function migrateTransactionDoc(batch: ReturnType<typeof writeBatch>, docSnap: QueryDocumentSnapshot<DocumentData>) {
  const data = docSnap.data();
  if (hasEncryptedPayload(data)) return;
  const tx = await decryptTransactionDoc(data, docSnap.id);
  const encryptedPayload = await encryptTransactionPayload(tx.userId, tx);
  batch.update(docSnap.ref, {
    id: tx.id || docSnap.id,
    userId: tx.userId,
    cycleId: tx.cycleId,
    deleted: tx.deleted || false,
    encryptedPayload,
    encryptionVersion: 1,
    updatedAt: serverTimestamp(),
    ...deleteTransactionPlainFields(),
  });
}

async function migrateStatementDoc(batch: ReturnType<typeof writeBatch>, docSnap: QueryDocumentSnapshot<DocumentData>) {
  const data = docSnap.data();
  if (hasEncryptedPayload(data)) return;
  const cycle = await decryptStatementCycleDoc(data, docSnap.id);
  const encryptedPayload = await encryptStatementPayload(cycle.userId, cycle);
  batch.update(docSnap.ref, {
    id: cycle.id || docSnap.id,
    userId: cycle.userId,
    encryptedPayload,
    encryptionVersion: 1,
    ...deleteStatementPlainFields(),
  });
}

export async function migrateLegacyPlaintextData(userId: string): Promise<void> {
  const batch = writeBatch(db);
  let hasChanges = false;

  const txSnap = await getDocs(query(collection(db, "transactions"), where("userId", "==", userId)));
  for (const docSnap of txSnap.docs) {
    if (!hasEncryptedPayload(docSnap.data())) {
      await migrateTransactionDoc(batch, docSnap);
      hasChanges = true;
    }
  }

  const cycleSnap = await getDocs(query(collection(db, "statementCycles"), where("userId", "==", userId)));
  for (const docSnap of cycleSnap.docs) {
    if (!hasEncryptedPayload(docSnap.data())) {
      await migrateStatementDoc(batch, docSnap);
      hasChanges = true;
    }
  }

  if (hasChanges) {
    await commitBatch(batch);
  }
}

export async function migrateUserDataToCard(userId: string, cardId: string): Promise<void> {
  const [txSnap, cycleSnap] = await Promise.all([
    getDocs(query(collection(db, "transactions"), where("userId", "==", userId))),
    getDocs(query(collection(db, "statementCycles"), where("userId", "==", userId))),
  ]);
  const updates = [...txSnap.docs, ...cycleSnap.docs].filter((item) => !item.data().cardId);
  for (let index = 0; index < updates.length; index += 400) {
    const batch = writeBatch(db);
    updates.slice(index, index + 400).forEach((item) => batch.update(item.ref, { cardId }));
    await commitBatch(batch);
  }
}

/**
 * Moves legacy profile-level buckets onto each card and merges old duplicate
 * statement documents into the deterministic cycle ID used by the app today.
 */
export async function migrateCardsAndCycles(userId: string, legacyBuckets: string[]): Promise<void> {
  const cards = await getCards(userId);
  for (const card of cards) {
    if (!card.buckets?.length) {
      await updateCard({ ...card, buckets: legacyBuckets });
    }
    // Repairs leftovers from older versions, and finishes a billing-day change that was interrupted.
    await rebuildStaleCycles(card);
  }

  const cycleSnap = await getDocs(query(collection(db, "statementCycles"), where("userId", "==", userId)));
  const cycles = await Promise.all(cycleSnap.docs.map((cycle) => decryptStatementCycleDoc(cycle.data(), cycle.id)));
  const groupedCycles = new Map<string, StatementCycleData[]>();
  cycles.forEach((cycle) => {
    const key = `${cycle.cardId}_${cycle.startDate.getTime()}_${cycle.endDate.getTime()}`;
    groupedCycles.set(key, [...(groupedCycles.get(key) || []), cycle]);
  });

  for (const duplicates of groupedCycles.values()) {
    if (duplicates.length < 2) continue;

    const source = duplicates[0];
    const canonicalId = `${userId}_${source.cardId}_${getCycleId(source.startDate)}`;
    const canonicalCycle = duplicates.find((cycle) => cycle.id === canonicalId);
    const mergedStatus = duplicates.some((cycle) => cycle.status === "CLOSED") ? "CLOSED" : "OPEN";

    if (canonicalCycle) {
      if (canonicalCycle.status !== mergedStatus) {
        await updateDoc(doc(db, "statementCycles", canonicalId), {
          encryptedPayload: await encryptStatementPayload(userId, { ...canonicalCycle, status: mergedStatus }),
          encryptionVersion: 1,
          ...deleteStatementPlainFields(),
        });
      }
    } else {
      await setDoc(doc(db, "statementCycles", canonicalId), {
        id: canonicalId,
        userId,
        cardId: source.cardId,
        encryptedPayload: await encryptStatementPayload(userId, { ...source, status: mergedStatus }),
        encryptionVersion: 1,
        createdAt: source.createdAt || serverTimestamp(),
        ...deleteStatementPlainFields(),
      });
    }

    const duplicateIds = new Set(duplicates.map((cycle) => cycle.id).filter((id) => id !== canonicalId));
    const txSnap = await getDocs(query(
      collection(db, "transactions"),
      where("userId", "==", userId),
      where("cardId", "==", source.cardId)
    ));
    const affectedTransactions = txSnap.docs.filter((transaction) => duplicateIds.has(transaction.data().cycleId));

    for (let index = 0; index < affectedTransactions.length; index += 450) {
      const batch = writeBatch(db);
      affectedTransactions.slice(index, index + 450).forEach((transaction) => {
        batch.update(transaction.ref, { cycleId: canonicalId, updatedAt: serverTimestamp() });
      });
      await commitBatch(batch);
    }

    const duplicateRefs = duplicates.filter((cycle) => cycle.id !== canonicalId);
    for (let index = 0; index < duplicateRefs.length; index += 450) {
      const batch = writeBatch(db);
      duplicateRefs.slice(index, index + 450).forEach((cycle) => batch.delete(doc(db, "statementCycles", cycle.id)));
      await commitBatch(batch);
    }
  }
}

export async function getOrCreateCycle(userId: string, cardId: string, date: Date, cycleStartDay?: number): Promise<string> {
  const { startDate, endDate } = getCycleBounds(date, cycleStartDay);
  const cycleIdKey = getCycleId(startDate);
  const fullCycleId = `${userId}_${cardId}_${cycleIdKey}`;
  const cyclePayload: StatementCycleData = {
    id: fullCycleId,
    userId,
    cardId,
    startDate,
    endDate,
    title: getCycleTitle(startDate, endDate),
    year: startDate.getFullYear(),
    status: "OPEN",
  };

  const encryptedPayload = await encryptStatementPayload(userId, cyclePayload);
  const cycleDocRef = doc(db, "statementCycles", fullCycleId);
  const storedPayload = {
    id: fullCycleId,
    userId,
    cardId,
    encryptedPayload,
    encryptionVersion: 1,
    createdAt: serverTimestamp(),
  };

  try {
    const cycleSnap = await getDoc(cycleDocRef);

    if (!cycleSnap.exists()) {
      await setDoc(cycleDocRef, storedPayload);
    } else if (!hasEncryptedPayload(cycleSnap.data())) {
      await setDoc(cycleDocRef, {
        ...storedPayload,
        createdAt: cycleSnap.data().createdAt || serverTimestamp(),
        ...deleteStatementPlainFields(),
      }, { merge: true });
    }
  } catch (error) {
    const err = error as { code?: string; message?: string };
    if (err.code === "permission-denied") {
      await setDoc(cycleDocRef, storedPayload);
      return fullCycleId;
    }

    if (err.code === "unavailable" || err.message?.includes("offline")) {
      console.warn("Firestore offline: Calculated cycle ID returned without server validation.");
      try {
        await setDoc(cycleDocRef, storedPayload, { merge: true });
      } catch (writeError) {
        console.error("Failed to write offline cycle:", writeError);
      }
    } else {
      throw error;
    }
  }

  return fullCycleId;
}

export async function addTransaction(
  userId: string,
  cardId: string,
  data: Omit<TransactionData, "userId" | "cycleId" | "cardId">,
  cycleStartDay?: number
): Promise<string> {
  const fullCycleId = await getOrCreateCycle(userId, cardId, data.transactionDate, cycleStartDay);

  const cycleDocRef = doc(db, "statementCycles", fullCycleId);
  try {
    const cycleSnap = await getDoc(cycleDocRef);
    if (cycleSnap.exists()) {
      const cycle = await decryptStatementCycleDoc(cycleSnap.data(), cycleSnap.id);
      if (cycle.status === "CLOSED") {
        throw new Error("Cannot add transactions to a closed statement cycle.");
      }
    }
  } catch (error) {
    const err = error as { code?: string; message?: string };
    if (err.code === "unavailable" || err.message?.includes("offline")) {
      console.warn("Firestore offline: Assuming statement cycle is OPEN for transaction add.");
    } else {
      throw error;
    }
  }

  const transactionsCol = collection(db, "transactions");
  const docRef = doc(transactionsCol);
  await setDoc(docRef, {
    id: docRef.id,
    userId,
    cardId,
    cycleId: fullCycleId,
    deleted: false,
    encryptedPayload: await encryptTransactionPayload(userId, data),
    encryptionVersion: 1,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return docRef.id;
}

export async function updateTransaction(
  userId: string,
  cardId: string,
  transactionId: string,
  data: Omit<TransactionData, "userId" | "cycleId" | "cardId" | "id">,
  cycleStartDay?: number
): Promise<void> {
  const txRef = doc(db, "transactions", transactionId);
  let oldCycleId: string;

  try {
    const txSnap = await getDoc(txRef);
    if (!txSnap.exists()) {
      throw new Error("Transaction does not exist.");
    }
    const oldTx = await decryptTransactionDoc(txSnap.data(), txSnap.id);
    if (oldTx.userId !== userId || oldTx.cardId !== cardId) {
      throw new Error("Transaction does not belong to this card.");
    }
    oldCycleId = oldTx.cycleId;
  } catch (error) {
    const err = error as { code?: string; message?: string };
    if (err.code === "unavailable" || err.message?.includes("offline")) {
      console.warn("Firestore offline: Reading cached transaction or assuming default cycle.");
      oldCycleId = await getOrCreateCycle(userId, cardId, data.transactionDate, cycleStartDay);
    } else {
      throw error;
    }
  }

  const oldCycleDocRef = doc(db, "statementCycles", oldCycleId);
  try {
    const oldCycleSnap = await getDoc(oldCycleDocRef);
    if (oldCycleSnap.exists()) {
      const oldCycle = await decryptStatementCycleDoc(oldCycleSnap.data(), oldCycleSnap.id);
      if (oldCycle.status === "CLOSED") {
        throw new Error("Cannot modify transactions in a closed statement cycle.");
      }
    }
  } catch (error) {
    const err = error as { code?: string; message?: string };
    if (err.code === "unavailable" || err.message?.includes("offline")) {
      console.warn("Firestore offline: Assuming old statement cycle is OPEN.");
    } else {
      throw error;
    }
  }

  const newFullCycleId = await getOrCreateCycle(userId, cardId, data.transactionDate, cycleStartDay);

  if (newFullCycleId !== oldCycleId) {
    const newCycleDocRef = doc(db, "statementCycles", newFullCycleId);
    try {
      const newCycleSnap = await getDoc(newCycleDocRef);
      if (newCycleSnap.exists()) {
        const newCycle = await decryptStatementCycleDoc(newCycleSnap.data(), newCycleSnap.id);
        if (newCycle.status === "CLOSED") {
          throw new Error("Cannot move transactions to a closed statement cycle.");
        }
      }
    } catch (error) {
      const err = error as { code?: string; message?: string };
      if (err.code === "unavailable" || err.message?.includes("offline")) {
        console.warn("Firestore offline: Assuming new statement cycle is OPEN.");
      } else {
        throw error;
      }
    }
  }

  await updateDoc(txRef, {
    cycleId: newFullCycleId,
    cardId,
    encryptedPayload: await encryptTransactionPayload(userId, data),
    encryptionVersion: 1,
    updatedAt: serverTimestamp(),
    ...deleteTransactionPlainFields(),
  });
}

export async function deleteTransaction(transactionId: string): Promise<void> {
  const txRef = doc(db, "transactions", transactionId);
  let txData: TransactionData;

  try {
    const txSnap = await getDoc(txRef);
    if (!txSnap.exists()) {
      throw new Error("Transaction does not exist.");
    }
    txData = await decryptTransactionDoc(txSnap.data(), txSnap.id);
  } catch (error) {
    const err = error as { code?: string; message?: string };
    if (err.code === "unavailable" || err.message?.includes("offline")) {
      console.warn("Firestore offline: Proceeding with deletion locally.");
      await updateDoc(txRef, {
        deleted: true,
        updatedAt: serverTimestamp(),
      });
      return;
    } else {
      throw error;
    }
  }

  const cycleDocRef = doc(db, "statementCycles", txData.cycleId);
  try {
    const cycleSnap = await getDoc(cycleDocRef);
    if (cycleSnap.exists()) {
      const cycle = await decryptStatementCycleDoc(cycleSnap.data(), cycleSnap.id);
      if (cycle.status === "CLOSED") {
        throw new Error("Cannot delete transactions in a closed statement cycle.");
      }
    }
  } catch (error) {
    const err = error as { code?: string; message?: string };
    if (err.code === "unavailable" || err.message?.includes("offline")) {
      console.warn("Firestore offline: Assuming statement cycle is OPEN for delete.");
    } else {
      throw error;
    }
  }

  await updateDoc(txRef, {
    deleted: true,
    updatedAt: serverTimestamp(),
  });
}

export async function restoreTransaction(transactionId: string): Promise<void> {
  await updateDoc(doc(db, "transactions", transactionId), { deleted: false, updatedAt: serverTimestamp() });
}

/** Changes a statement's lock and/or paid state. Pass paidAt: undefined to mark it unpaid. */
export async function updateCycle(fullCycleId: string, changes: Partial<Pick<StatementCycleData, "status" | "paidAt">>): Promise<void> {
  const cycleDocRef = doc(db, "statementCycles", fullCycleId);
  const cycleSnap = await getDoc(cycleDocRef);
  if (!cycleSnap.exists()) {
    throw new Error("Statement cycle does not exist.");
  }
  const cycle = await decryptStatementCycleDoc(cycleSnap.data(), cycleSnap.id);

  await updateDoc(cycleDocRef, {
    encryptedPayload: await encryptStatementPayload(cycle.userId, { ...cycle, ...changes }),
    encryptionVersion: 1,
    ...deleteStatementPlainFields(),
  });
}

/**
 * Moves everything filed under a previous billing day into cycles for the card's current day.
 * Locks and paid marks carry over to the replacement statement, then the old cycle is removed.
 * Safe to re-run: old cycles are only deleted after their transactions have moved.
 */
export async function rebuildStaleCycles(card: CardData): Promise<void> {
  const { userId, id: cardId, cycleStartDay } = card;
  const ownedByCard = [where("userId", "==", userId), where("cardId", "==", cardId)];
  const cycleSnap = await getDocs(query(collection(db, "statementCycles"), ...ownedByCard));
  const staleDocs = cycleSnap.docs.filter((cycle) => isStaleCycleId(cycle.id, cycleStartDay));
  const txSnap = await getDocs(query(collection(db, "transactions"), ...ownedByCard));
  const staleTransactions = txSnap.docs.filter((tx) => isStaleCycleId(tx.data().cycleId || "", cycleStartDay));
  if (!staleDocs.length && !staleTransactions.length) return;

  const cycleIds = new Map<string, Promise<string>>();
  const cycleIdFor = (date: Date) => {
    const key = getCycleId(getCycleBounds(date, cycleStartDay).startDate);
    if (!cycleIds.has(key)) cycleIds.set(key, getOrCreateCycle(userId, cardId, date, cycleStartDay));
    return cycleIds.get(key)!;
  };

  const moves = await Promise.all(staleTransactions.map(async (docSnap) => {
    const tx = await decryptTransactionDoc(docSnap.data(), docSnap.id);
    return { ref: docSnap.ref, cycleId: await cycleIdFor(tx.transactionDate) };
  }));

  for (const docSnap of staleDocs) {
    const stale = await decryptStatementCycleDoc(docSnap.data(), docSnap.id);
    const replacement = getReplacementBounds(docSnap.id, cycleStartDay);
    if (!replacement || replacement.endDate > new Date()) continue;
    if (stale.status !== "CLOSED" && !stale.paidAt) continue;
    await updateCycle(await cycleIdFor(replacement.startDate), {
      ...(stale.status === "CLOSED" && { status: "CLOSED" as const }),
      ...(stale.paidAt && { paidAt: stale.paidAt }),
    });
  }

  for (let index = 0; index < moves.length; index += 400) {
    const batch = writeBatch(db);
    moves.slice(index, index + 400).forEach(({ ref, cycleId }) => batch.update(ref, { cycleId, updatedAt: serverTimestamp() }));
    await commitBatch(batch);
  }
  for (let index = 0; index < staleDocs.length; index += 400) {
    const batch = writeBatch(db);
    staleDocs.slice(index, index + 400).forEach((cycle) => batch.delete(cycle.ref));
    await commitBatch(batch);
  }
}

/** Card first, cycles second: if this is interrupted, the next launch finishes the rebuild. */
export async function changeCycleStartDay(card: CardData, cycleStartDay: number): Promise<void> {
  const updated = { ...card, cycleStartDay };
  await updateCard(updated);
  await rebuildStaleCycles(updated);
}
