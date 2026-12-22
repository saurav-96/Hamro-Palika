import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import {
  getSupabaseConfigError,
  isSupabaseConfigured,
  supabase,
} from '../lib/supabase';
import {
  fetchProfile,
  fetchStaffPermissions,
  resetPasswordForEmail as authResetPasswordForEmail,
  signInWithPassword as authSignInWithPassword,
  signOut as authSignOut,
  signUp as authSignUp,
  updatePassword as authUpdatePassword,
  type SignUpPayload,
} from '../services/authService';
import { getDemoSession } from '../services/localDemoStore';
import type {
  ComplaintCategory,
  Profile,
  StaffPermission,
  StaffPermissionType,
} from '../types/database';

export interface AuthContextValue {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  staffPermissions: StaffPermission[];
  loading: boolean;
  isConfigured: boolean;
  configError: string | null;
  signInWithPassword: (email: string, password: string) => Promise<void>;
  signUp: (payload: SignUpPayload) => Promise<void>;
  signOut: () => Promise<void>;
  resetPasswordForEmail: (email: string, redirectTo?: string) => Promise<void>;
  updatePassword: (newPassword: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
  hasPermission: (
    permission: StaffPermissionType,
    wardNumber?: number | null,
    category?: ComplaintCategory | null
  ) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export interface AuthProviderProps {
  children: React.ReactNode;
}

export function AuthProvider({
  children,
}: AuthProviderProps): React.ReactElement {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [staffPermissions, setStaffPermissions] = useState<StaffPermission[]>(
    []
  );
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);

  const configError = useMemo(() => getSupabaseConfigError(), []);

  const loadUserProfileAndPermissions = useCallback(
    async (targetUser: User | null) => {
      if (!targetUser) {
        setProfile(null);
        setStaffPermissions([]);
        return;
      }

      try {
        const loadedProfile = await fetchProfile(targetUser.id);
        setProfile(loadedProfile);

        if (loadedProfile?.role === 'staff') {
          const perms = await fetchStaffPermissions(targetUser.id);
          setStaffPermissions(perms);
        } else {
          setStaffPermissions([]);
        }
      } catch (err) {
        console.error('[AuthContext] Failed to load profile:', err);
        setProfile(null);
        setStaffPermissions([]);
      }
    },
    []
  );

  useEffect(() => {
    if (!isSupabaseConfigured) {
      const demo = getDemoSession();
      setSession(demo.session);
      setUser(demo.user);
      setProfile(demo.profile);
      setStaffPermissions([]);
      setLoading(false);
      return;
    }

    let isMounted = true;

    const initAuth = async () => {
      try {
        const {
          data: { session: currentSession },
        } = await supabase.auth.getSession();

        if (!isMounted) return;
        setSession(currentSession);
        setUser(currentSession?.user ?? null);

        if (currentSession?.user) {
          await loadUserProfileAndPermissions(currentSession.user);
        }
      } catch (err) {
        console.error('[AuthContext] Error initializing auth session:', err);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    void initAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!isMounted) return;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);

      if (nextSession?.user) {
        void loadUserProfileAndPermissions(nextSession.user);
      } else {
        setProfile(null);
        setStaffPermissions([]);
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [loadUserProfileAndPermissions]);

  const signInWithPassword = useCallback(
    async (email: string, password: string) => {
      const result = await authSignInWithPassword(email, password);
      setSession(result.session);
      setUser(result.user);
      await loadUserProfileAndPermissions(result.user);
    },
    [loadUserProfileAndPermissions]
  );

  const signUp = useCallback(
    async (payload: SignUpPayload) => {
      const result = await authSignUp(payload);
      setSession(result.session);
      setUser(result.user);
      if (result.user && result.session) {
        await loadUserProfileAndPermissions(result.user);
      }
    },
    [loadUserProfileAndPermissions]
  );

  const signOut = useCallback(async () => {
    await authSignOut();
    setSession(null);
    setUser(null);
    setProfile(null);
    setStaffPermissions([]);
  }, []);

  const resetPasswordForEmail = useCallback(
    async (email: string, redirectTo?: string) => {
      await authResetPasswordForEmail(email, redirectTo);
    },
    []
  );

  const updatePassword = useCallback(async (newPassword: string) => {
    await authUpdatePassword(newPassword);
  }, []);

  const refreshProfile = useCallback(async () => {
    await loadUserProfileAndPermissions(user);
  }, [loadUserProfileAndPermissions, user]);

  const hasPermission = useCallback(
    (
      permission: StaffPermissionType,
      wardNumber?: number | null,
      category?: ComplaintCategory | null
    ): boolean => {
      if (!profile || !profile.is_active) return false;
      if (profile.role === 'super_admin') return true;
      if (profile.role !== 'staff') return false;

      return staffPermissions.some(
        (sp) =>
          sp.permission === permission &&
          (sp.ward_number === null ||
            wardNumber === undefined ||
            wardNumber === null ||
            sp.ward_number === wardNumber) &&
          (sp.category === null ||
            category === undefined ||
            category === null ||
            sp.category === category)
      );
    },
    [profile, staffPermissions]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      session,
      profile,
      staffPermissions,
      loading,
      isConfigured: isSupabaseConfigured,
      configError,
      signInWithPassword,
      signUp,
      signOut,
      resetPasswordForEmail,
      updatePassword,
      refreshProfile,
      hasPermission,
    }),
    [
      user,
      session,
      profile,
      staffPermissions,
      loading,
      configError,
      signInWithPassword,
      signUp,
      signOut,
      resetPasswordForEmail,
      updatePassword,
      refreshProfile,
      hasPermission,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
