import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import type { UserProfile } from "../lib/profile";
import { saveSessionMemberId } from "../lib/storage";
import { getSupabase, isSupabaseConfigured } from "../lib/supabase-client";

type AuthContextValue = {
  sessionReady: boolean;
  /** True após tentar carregar `profiles` para o usuário atual (modo remoto). */
  profileResolved: boolean;
  /** Sessão Supabase carregada e perfil resolvido (ou modo local). */
  plannerGateReady: boolean;
  session: Session | null;
  user: User | null;
  profile: UserProfile | null;
  isMaster: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (
    email: string,
    password: string,
    displayName: string,
  ) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

async function loadProfile(userId: string): Promise<UserProfile | null> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from("profiles")
    .select("id, email, display_name, role")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    id: data.id as string,
    email: (data.email as string | null) ?? null,
    display_name: data.display_name as string,
    role: data.role as UserProfile["role"],
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const useRemote = isSupabaseConfigured();
  const [sessionReady, setSessionReady] = useState(!useRemote);
  const [profileResolved, setProfileResolved] = useState(!useRemote);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const refreshProfile = useCallback(async () => {
    const uid = session?.user?.id;
    if (!useRemote || !uid) {
      setProfile(null);
      return;
    }
    setAuthError(null);
    try {
      const p = await loadProfile(uid);
      setProfile(p);
    } catch (e) {
      setAuthError(e instanceof Error ? e.message : String(e));
      setProfile(null);
    }
  }, [session?.user?.id, useRemote]);

  useEffect(() => {
    if (!useRemote) {
      setSession(null);
      setProfile(null);
      setSessionReady(true);
      setProfileResolved(true);
      return;
    }

    const sb = getSupabase();
    let cancelled = false;

    sb.auth.getSession().then(({ data }) => {
      if (cancelled) return;
      setSession(data.session ?? null);
      setSessionReady(true);
    });

    const { data: sub } = sb.auth.onAuthStateChange((_event, next) => {
      setSession(next);
    });

    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, [useRemote]);

  useEffect(() => {
    if (!useRemote) {
      setProfileResolved(true);
      return;
    }
    if (!session?.user?.id) {
      setProfile(null);
      setProfileResolved(true);
      return;
    }
    let cancelled = false;
    setProfileResolved(false);
    loadProfile(session.user.id)
      .then((p) => {
        if (!cancelled) setProfile(p);
      })
      .catch((e) => {
        if (!cancelled) {
          setAuthError(e instanceof Error ? e.message : String(e));
          setProfile(null);
        }
      })
      .finally(() => {
        if (!cancelled) setProfileResolved(true);
      });
    return () => {
      cancelled = true;
    };
  }, [session?.user?.id, useRemote]);

  const signIn = useCallback(async (email: string, password: string) => {
    setAuthError(null);
    const sb = getSupabase();
    const { error } = await sb.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }, []);

  const signUp = useCallback(
    async (email: string, password: string, displayName: string) => {
      setAuthError(null);
      const sb = getSupabase();
      const { error } = await sb.auth.signUp({
        email,
        password,
        options: { data: { full_name: displayName } },
      });
      if (error) throw error;
    },
    [],
  );

  const signOut = useCallback(async () => {
    setAuthError(null);
    if (!useRemote) return;
    const sb = getSupabase();
    const { error } = await sb.auth.signOut();
    if (error) throw error;
    setProfile(null);
    saveSessionMemberId(null);
  }, [useRemote]);

  const isMaster = profile?.role === "master";

  /** Com Supabase, só libera o planner quando existir linha em `profiles` (evita “equipe” com master falso). */
  const plannerGateReady =
    !useRemote ||
    !session ||
    (session && profileResolved && profile !== null);

  const value = useMemo(
    () => ({
      sessionReady,
      profileResolved,
      plannerGateReady,
      session,
      user: session?.user ?? null,
      profile,
      isMaster,
      authError,
      clearAuthError,
      signIn,
      signUp,
      signOut,
      refreshProfile,
    }),
    [
      sessionReady,
      profileResolved,
      plannerGateReady,
      session,
      profile,
      isMaster,
      authError,
      clearAuthError,
      signIn,
      signUp,
      signOut,
      refreshProfile,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth outside AuthProvider");
  return ctx;
}
