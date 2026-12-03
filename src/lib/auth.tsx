import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  getAuth,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  type User,
} from "firebase/auth";
import { onValue, ref } from "firebase/database";
import { app, db } from "./firebase";
import { dbSet } from "./db";
import { BOOTSTRAP_ADMIN_EMAIL, type Role, type UserRec } from "./roles";

export const auth = getAuth(app);

export type Profile = {
  uid: string;
  email: string;
  name: string;
  role: Role;
  active: boolean;
};

type AuthState = {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  error: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
};

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profileReady, setProfileReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bootstrappedFor = useRef<string | null>(null);

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
      setProfile(null);
      setProfileReady(!u);
      setError(null);
      if (!u) bootstrappedFor.current = null;
    });
  }, []);

  // The role lives in `users/{uid}`; watch it so a role change or a revoked
  // profile takes effect without a reload.
  useEffect(() => {
    if (!user) return;
    const { uid } = user;
    const email = (user.email ?? "").toLowerCase();

    const unsub = onValue(
      ref(db, `users/${uid}`),
      async (snap) => {
        const rec = snap.val() as Omit<UserRec, "id"> | null;
        if (rec?.role) {
          setProfile({
            uid,
            email,
            name: rec.name || email,
            role: rec.role,
            active: rec.active !== false,
          });
          setError(null);
          setProfileReady(true);
          return;
        }

        // First sign-in of the owner account: provision the administrator profile.
        if (email === BOOTSTRAP_ADMIN_EMAIL && bootstrappedFor.current !== uid) {
          bootstrappedFor.current = uid;
          try {
            await dbSet(`users/${uid}`, {
              email,
              name: "Administrator",
              role: "admin" as Role,
              active: true,
              createdAt: Date.now(),
            });
            return; // the write re-fires this listener with a profile
          } catch (e) {
            setError(`Could not create the administrator profile: ${(e as Error).message}`);
            setProfileReady(true);
            return;
          }
        }

        setProfile(null);
        setError(
          "This account has not been given access yet. Ask an administrator to add you under Users & Roles."
        );
        setProfileReady(true);
      },
      (e) => {
        setProfile(null);
        setError(`Could not read your access profile: ${e.message}`);
        setProfileReady(true);
      }
    );

    return () => unsub();
  }, [user]);

  const signIn = useCallback(async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }, []);

  const signOut = useCallback(async () => {
    await firebaseSignOut(auth);
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const loading = !authReady || (!!user && !profileReady);

  const value = useMemo<AuthState>(
    () => ({ user, profile, loading, error, signIn, signOut, resetPassword }),
    [user, profile, loading, error, signIn, signOut, resetPassword]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth must be used within AuthProvider");
  return v;
}
