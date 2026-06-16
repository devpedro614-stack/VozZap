import React, { createContext, useContext, useEffect, useState } from "react";
import { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

interface Profile {
  id: string;
  username: string;
  nome: string;
  bio: string | null;
  avatar_url: string | null;
  cidade: string | null;
  website: string | null;
  created_at: string;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string, nome: string, username: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  profile: null,
  loading: true,
  signIn: async () => ({ error: null }),
  signUp: async () => ({ error: null }),
  signOut: async () => { },
  refreshProfile: async () => { },
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchProfile = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .single();
      if (error) {
        console.warn("fetchProfile error:", error.message);
        return;
      }
      if (data) setProfile(data as Profile);
    } catch (err) {
      console.warn("fetchProfile exception:", err);
    }
  };

  const refreshProfile = async () => {
    if (user) await fetchProfile(user.id);
  };

  useEffect(() => {
    let isMounted = true;

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!isMounted) return;
      console.log("getSession:", session?.user?.email ?? "no session");
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        const user = session.user;
        const userMeta = (user.user_metadata ?? {}) as any;
        const username = userMeta.username ?? user.email?.split("@")[0] ?? `user_${user.id.slice(0, 6)}`;
        const nome = userMeta.nome ?? userMeta.name ?? "";
        try {
          await supabase
            .from("profiles")
            .upsert({ id: user.id, username, nome })
            .select()
            .single();
        } catch (err) {
          console.warn("Profile upsert on getSession:", err);
        }
        await fetchProfile(user.id);
      }
      if (isMounted) setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (!isMounted) return;
      console.log("onAuthStateChange event:", _event, session?.user?.email ?? "no user");
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        const user = session.user;
        const userMeta = (user.user_metadata ?? {}) as any;
        const username = userMeta.username ?? user.email?.split("@")[0] ?? `user_${user.id.slice(0, 6)}`;
        const nome = userMeta.nome ?? userMeta.name ?? "";
        try {
          await supabase
            .from("profiles")
            .upsert({ id: user.id, username, nome })
            .select()
            .single();
        } catch (err) {
          console.warn("Profile upsert on auth state change:", err);
        }
        await fetchProfile(user.id);
      } else {
        setProfile(null);
      }
      if (isMounted) setLoading(false);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signIn = async (email: string, password: string) => {
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      return { error: error as Error | null };
    } catch (err) {
      console.error("signIn error:", err);
      return { error: err instanceof Error ? err : new Error(String(err)) };
    }
  };

  const signUp = async (email: string, password: string, nome: string, username: string) => {
    try {
      console.log("Starting signUp for:", email);
      const { data, error } = await supabase.auth.signUp(
        { email, password },
        {
          emailRedirectTo: `${window.location.origin}/login`,
          data: {
            username,
            nome,
          },
        }
      );

      if (error) {
        console.error("Auth signUp error:", error);
        const msg = (error as any)?.message ?? String(error);
        if (msg.toLowerCase().includes("already")) {
          return { error: new Error("Usuário já cadastrado. Faça login ou recupere a senha.") };
        }
        return { error: error as Error };
      }

      console.log("Auth signUp success, profile will be created on auth state change");
      // Profile será criado automaticamente no auth state change (getSession ou onAuthStateChange)
      return { error: null };
    } catch (err) {
      console.error("signUp exception:", err);
      return { error: err instanceof Error ? err : new Error(String(err)) };
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    setProfile(null);
  };

  return (
    <AuthContext.Provider value={{ user, session, profile, loading, signIn, signUp, signOut, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
