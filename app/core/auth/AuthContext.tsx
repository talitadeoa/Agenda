import { createContext, useContext, useEffect, useState, useRef, useLayoutEffect } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import {
    getAuthSession,
    onAuthStateChange,
    signInWithOtp as apiSignInWithOtp,
    signInWithGoogle as apiSignInWithGoogle,
    signOutAuthUser,
} from '@api/auth';
import { syncLocalDataToSupabase } from '@api/sync';
import { hasLocalDataToSync } from '@shared/utils/localStorageSync';

// ── Types ─────────────────────────────────────────────────────────────

export interface AuthContextType {
    user: User | null;
    session: Session | null;
    displayName: string | null;
    loading: boolean;
    authReady: boolean;
    signIn: (email: string) => Promise<{ error: any | null }>;
    signInWithGoogle: () => Promise<{ error: any | null }>;
    signOut: () => Promise<{ error: any | null }>;
    isAuthenticated: boolean;
    token: string | null;
    logout: () => Promise<{ error: any | null }>;
}

// ── Context ───────────────────────────────────────────────────────────

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// ── Helpers ───────────────────────────────────────────────────────────

function getUserDisplayName(user: User | null): string | null {
    if (!user) return null;

    const metadata = user.user_metadata as Record<string, unknown> | undefined;
    const candidates = [
        metadata?.full_name,
        metadata?.name,
        metadata?.username,
    ];

    for (const value of candidates) {
        if (typeof value === "string" && value.trim()) {
            return value.trim();
        }
    }

    return null;
}

// ── Provider ──────────────────────────────────────────────────────────

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [session, setSession] = useState<Session | null>(null);
    const [loading, setLoading] = useState(true);
    const [initialized, setInitialized] = useState(false);
    const syncedUserRef = useRef<string | null>(null);

    // Initialize auth state synchronously before render to avoid flash
    useLayoutEffect(() => {
        if (initialized) return;

        getAuthSession().then(({ data: { session: initialSession } }) => {
            setSession(initialSession);
            setUser(initialSession?.user ?? null);
            setInitialized(true);
        }).catch(() => {
            setInitialized(true);
        });
    }, [initialized]);

    // Sync local data when user logs in
    useEffect(() => {
        const syncData = async () => {
            if (user && user.id !== syncedUserRef.current) {
                if (hasLocalDataToSync()) {
                    try {
                        await syncLocalDataToSupabase(user.id);
                    } catch (error) {
                        console.error('Error syncing local data:', error);
                    }
                }
                syncedUserRef.current = user.id;
            } else if (!user) {
                syncedUserRef.current = null;
            }
        };
        syncData();
    }, [user]);

    // Listen for auth changes after initialization
    useEffect(() => {
        if (!initialized) return;

        const subscription = onAuthStateChange((_event, session) => {
            setSession(session);
            setUser(session?.user ?? null);
            setLoading(false);
        });

        setLoading(false);

        return () => subscription?.unsubscribe();
    }, [initialized]);

    // ── Auth methods ──────────────────────────────────────────────────

    const signIn = async (email: string) => {
        const { error } = await apiSignInWithOtp(email, window.location.origin);
        return { error };
    };

    const signInWithGoogle = async () => {
        const { error } = await apiSignInWithGoogle(
            `${window.location.origin}/auth/callback`,
        );
        return { error };
    };

    const signOut = async () => {
        const { error } = await signOutAuthUser();
        return { error };
    };

    const value: AuthContextType = {
        user,
        session,
        displayName: getUserDisplayName(user),
        loading,
        authReady: initialized,
        signIn,
        signInWithGoogle,
        signOut,
        isAuthenticated: !!user,
        token: session?.access_token ?? null,
        logout: signOut,
    };

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// ── Hook ──────────────────────────────────────────────────────────────

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};
