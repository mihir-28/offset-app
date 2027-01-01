"use client";

import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  sendSignInLinkToEmail,
  signInWithEmailLink,
  signInWithEmailAndPassword,
  updateProfile,
  signInWithCredential,
  signInWithPopup,
  signOut,
  deleteUser,
  onAuthStateChanged,
  User as FirebaseUser,
} from "firebase/auth";
import { Capacitor } from "@capacitor/core";
import { FirebaseAuthentication } from "@capacitor-firebase/authentication";
import { collection, deleteDoc, doc, getDoc, getDocs, limit, query, serverTimestamp, Timestamp, where, writeBatch } from "firebase/firestore";
import { auth, db, isConfigValid } from "../lib/firebase";
import { CardData, createCard, DEFAULT_BUCKETS, ensureCardNotificationMetadata, getCards, migrateCardsAndCycles, migrateLegacyPlaintextData, migrateUserDataToCard, rebuildStaleCycles, updateCard } from "../lib/db-helpers";
import { setDoc } from "../lib/firestore-write";
import { forgetEmail, rememberEmail } from "../lib/email-link";
import { siteConfig } from "../lib/siteConfig";
import { clearScheduledReminders, syncReminders } from "../lib/local-reminders";

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  photoURL: string;
  createdAt?: Timestamp;
  buckets?: string[];
  cycleStartDay?: number;
  activeCardId?: string;
}

interface AuthContextType {
  user: FirebaseUser | null;
  profile: UserProfile | null;
  loading: boolean;
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  sendEmailLink: (email: string) => Promise<void>;
  finishEmailLink: (email: string, link: string) => Promise<void>;
  /** A sign-in link handed to the Android app, waiting for the login screen. */
  appLink: string | null;
  setAppLink: (link: string | null) => void;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  updateBuckets: (newBuckets: string[]) => Promise<void>;
  cards: CardData[];
  activeCard: CardData | null;
  selectCard: (cardId: string) => Promise<void>;
  completeCardSetup: (name: string, cycleStartDay: number) => Promise<void>;
  createAndSelectCard: (name: string, cycleStartDay: number) => Promise<void>;
  refreshCards: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const USER_DATA_COLLECTIONS = ["cards", "statementCycles", "transactions", "notificationDeliveries"] as const;

async function deleteUserCollection(userId: string, collectionName: (typeof USER_DATA_COLLECTIONS)[number]) {
  while (true) {
    const snapshot = await getDocs(
      query(collection(db, collectionName), where("userId", "==", userId), limit(400))
    );

    if (snapshot.empty) return;

    const batch = writeBatch(db);
    snapshot.docs.forEach((document) => batch.delete(document.ref));
    await batch.commit();
  }
}

async function deletePushDevices(userId: string) {
  for (const collectionName of ["pushSubscriptions", "nativePushTokens"]) {
    while (true) {
      const snapshot = await getDocs(query(collection(db, "users", userId, collectionName), limit(400)));
      if (snapshot.empty) break;

      const batch = writeBatch(db);
      snapshot.docs.forEach((document) => batch.delete(document.ref));
      await batch.commit();
    }
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(isConfigValid);
  const [cards, setCards] = useState<CardData[]>([]);
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const [appLink, setAppLink] = useState<string | null>(null);
  // Sign-up fires the auth listener before the new account has its display name.
  const signUpName = useRef("");

  const refreshCards = async () => {
    if (!user) return;
    const nextCards = (await getCards(user.uid)).filter((card) => !card.archived);
    setCards(nextCards);
  };

  useEffect(() => {
    if (!isConfigValid) {
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      
      if (firebaseUser) {
        const userProfile: UserProfile = {
          id: firebaseUser.uid,
          email: firebaseUser.email || "",
          name: firebaseUser.displayName || signUpName.current || firebaseUser.email?.split("@")[0] || "User",
          photoURL: firebaseUser.photoURL || "",
        };

        setProfile(userProfile);

        // Sync user profile to Firestore after auth is ready so the app shell does not block on rules/network.
        const userDocRef = doc(db, "users", firebaseUser.uid);
        try {
          // Attempt to get user first. If offline, this might get from cache or fail.
          const docSnap = await getDoc(userDocRef);
          const existingProfile = docSnap.exists() ? docSnap.data() : {};
          let dbBuckets = DEFAULT_BUCKETS;
          let dbCycleStartDay = 17;

          if (docSnap.exists()) {
            const data = docSnap.data();
            if (data.buckets && Array.isArray(data.buckets)) {
              dbBuckets = data.buckets;
            }
            if (typeof data.cycleStartDay === "number") {
              dbCycleStartDay = data.cycleStartDay;
            }
            // Update photo/name if changed
            await setDoc(userDocRef, userProfile, { merge: true });
          } else {
            await setDoc(userDocRef, {
              ...userProfile,
              buckets: dbBuckets,
              cycleStartDay: dbCycleStartDay,
              createdAt: serverTimestamp(),
            }, { merge: true });
          }

          const savedCards = (await getCards(firebaseUser.uid)).filter((card) => !card.archived);
          const savedActiveCardId = typeof existingProfile.activeCardId === "string" ? existingProfile.activeCardId : undefined;
          const selectedCardId = savedCards.some((card) => card.id === savedActiveCardId) ? savedActiveCardId : savedCards[0]?.id;
          if (selectedCardId && selectedCardId !== savedActiveCardId) {
            await setDoc(userDocRef, { activeCardId: selectedCardId }, { merge: true });
          }
          await migrateCardsAndCycles(firebaseUser.uid, dbBuckets);
          await ensureCardNotificationMetadata(firebaseUser.uid);
          setCards((await getCards(firebaseUser.uid)).filter((card) => !card.archived));
          setActiveCardId(selectedCardId || null);
          setProfile({
            ...userProfile,
            buckets: dbBuckets,
            cycleStartDay: dbCycleStartDay,
            activeCardId: selectedCardId,
          });
          setLoading(false);

          migrateLegacyPlaintextData(firebaseUser.uid).catch((migrationError) => {
            console.error("Legacy encryption migration failed:", migrationError);
          });
        } catch (error) {
          console.error("Firestore user profile sync error (may be offline):", error);
          // Fallback to local profile info so offline works
          setProfile({
            ...userProfile,
            buckets: DEFAULT_BUCKETS,
            cycleStartDay: 17,
          });
          setLoading(false);
        }
      } else {
        setProfile(null);
        setCards([]);
        setActiveCardId(null);
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  // Re-plan on launch and whenever a card changes, so reminders never run out or go stale.
  useEffect(() => {
    if (!user || cards.length === 0) return;
    syncReminders(user.uid).catch((error) => console.error("Reminder sync failed:", error));
  }, [user, cards]);

  const loginWithGoogle = async () => {
    setLoading(true);
    try {
      if (Capacitor.isNativePlatform()) {
        const result = await FirebaseAuthentication.signInWithGoogle();
        const idToken = result.credential?.idToken;

        if (!idToken) {
          throw new Error("Google sign-in did not return an ID token.");
        }

        await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
      } else {
        await signInWithPopup(auth, new GoogleAuthProvider());
      }
    } catch (error) {
      console.error("Error signing in with Google:", error);
      setLoading(false);
      throw error;
    }
  };

  const loginWithEmail = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  };

  const signUpWithEmail = async (name: string, email: string, password: string) => {
    signUpName.current = name.trim();
    try {
      const { user: created } = await createUserWithEmailAndPassword(auth, email.trim(), password);
      // The account already works at this point, so neither of these may fail the sign-up.
      await updateProfile(created, { displayName: name.trim() }).catch((error) => console.error("Saving the name failed:", error));
      sendEmailVerification(created).catch((error) => console.error("Verification email failed:", error));
    } finally {
      signUpName.current = "";
    }
  };

  const resetPassword = (email: string) => sendPasswordResetEmail(auth, email.trim());

  const sendEmailLink = async (email: string) => {
    const native = Capacitor.isNativePlatform();
    await sendSignInLinkToEmail(auth, email.trim(), {
      // The app runs on its own local address, so its links go through the website.
      url: native ? `${siteConfig.url}/login?from=app` : `${window.location.origin}/login`,
      handleCodeInApp: true,
    });
    rememberEmail(email.trim());
  };

  const finishEmailLink = async (email: string, link: string) => {
    await signInWithEmailLink(auth, email.trim(), link);
    forgetEmail();
  };

  const logout = async () => {
    setLoading(true);
    try {
      await clearScheduledReminders().catch((error) => console.error("Clearing reminders failed:", error));
      await signOut(auth);
      if (Capacitor.isNativePlatform()) {
        await FirebaseAuthentication.signOut();
      }
    } catch (error) {
      console.error("Error signing out:", error);
      setLoading(false);
      throw error;
    }
  };

  const deleteAccount = async () => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      throw new Error("Sign in before deleting an account.");
    }

    for (const collectionName of USER_DATA_COLLECTIONS) {
      await deleteUserCollection(currentUser.uid, collectionName);
    }
    await deletePushDevices(currentUser.uid);
    await clearScheduledReminders().catch((error) => console.error("Clearing reminders failed:", error));

    await deleteDoc(doc(db, "users", currentUser.uid));
    await deleteUser(currentUser);

    if (Capacitor.isNativePlatform()) {
      await FirebaseAuthentication.signOut().catch((error) => {
        console.error("Native Google sign-out after account deletion failed:", error);
      });
    }
  };

  const updateBuckets = async (newBuckets: string[]) => {
    if (!user || !activeCard) return;
    await updateCard({ ...activeCard, buckets: newBuckets });
    setCards((current) => current.map((card) => card.id === activeCard.id ? { ...card, buckets: newBuckets } : card));
  };

  const selectCard = async (cardId: string) => {
    if (!user) return;
    await setDoc(doc(db, "users", user.uid), { activeCardId: cardId }, { merge: true });
    setActiveCardId(cardId);
    setProfile((prev) => prev ? { ...prev, activeCardId: cardId } : null);
  };

  const completeCardSetup = async (name: string, cycleStartDay: number) => {
    if (!user || !profile) return;
    const card = await createCard(user.uid, name, cycleStartDay, profile.buckets || DEFAULT_BUCKETS);
    await migrateUserDataToCard(user.uid, card.id);
    await rebuildStaleCycles(card);
    await selectCard(card.id);
    setCards([card]);
  };

  const createAndSelectCard = async (name: string, cycleStartDay: number) => {
    if (!user) return;
    const card = await createCard(user.uid, name, cycleStartDay);
    setCards((current) => [...current, card].sort((a, b) => a.name.localeCompare(b.name)));
    await selectCard(card.id);
  };

  const activeCard = cards.find((card) => card.id === activeCardId) || null;

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        loginWithGoogle,
        loginWithEmail,
        signUpWithEmail,
        resetPassword,
        sendEmailLink,
        finishEmailLink,
        appLink,
        setAppLink,
        logout,
        deleteAccount,
        updateBuckets,
        cards,
        activeCard,
        selectCard,
        completeCardSetup,
        createAndSelectCard,
        refreshCards,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
