import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import {
  ApiError,
  deleteAccountRequest,
  exchangeGoogleCodeRequest,
  loginRequest,
  logoutRequest,
  refreshRequest,
  registerRequest,
  requestSubjectAccessRequest,
  setAccessToken as setApiAccessToken,
  setAuthCallbacks,
  updateProfileRequest,
  type ApiUser,
} from "../lib/api";

interface AuthContextValue {
  user: ApiUser | null;
  accessToken: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  completeGoogleLogin: (code: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (body: {
    name?: string;
    examSession?: string;
    subjects?: string[];
    onboardingCompleted?: boolean;
  }) => Promise<ApiUser>;
  requestSubjectAccess: (code: string, reason?: string) => Promise<ApiUser>;
  deleteAccount: (body: { password?: string; confirmEmail?: string }) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<ApiUser | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setAuthCallbacks({
      onRefreshed: (token, refreshedUser) => {
        setAccessToken(token);
        setUser(refreshedUser);
      },
      onExpired: () => {
        setUser(null);
        setAccessToken(null);
      },
    });

    if (window.location.pathname === "/auth/google-callback") {
      setLoading(false);
      return;
    }

    refreshRequest()
      .then((data) => {
        setUser(data.user);
        setAccessToken(data.accessToken);
        setApiAccessToken(data.accessToken);
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) {
          setUser(null);
          setAccessToken(null);
          setApiAccessToken(null);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  async function login(email: string, password: string) {
    const data = await loginRequest({ email, password });
    setUser(data.user);
    setAccessToken(data.accessToken);
    setApiAccessToken(data.accessToken);
  }

  async function completeGoogleLogin(code: string) {
    const data = await exchangeGoogleCodeRequest(code);
    setUser(data.user);
    setAccessToken(data.accessToken);
    setApiAccessToken(data.accessToken);
  }

  async function register(name: string, email: string, password: string) {
    await registerRequest({ name, email, password });
  }

  async function logout() {
    await logoutRequest().catch(() => {});
    setUser(null);
    setAccessToken(null);
    setApiAccessToken(null);
  }

  async function updateProfile(body: {
    name?: string;
    examSession?: string;
    subjects?: string[];
    onboardingCompleted?: boolean;
  }) {
    const data = await updateProfileRequest(body);
    setUser(data.user);
    return data.user;
  }

  async function requestSubjectAccess(code: string, reason?: string) {
    const data = await requestSubjectAccessRequest(code, reason);
    setUser(data.user);
    return data.user;
  }

  async function deleteAccount(body: { password?: string; confirmEmail?: string }) {
    await deleteAccountRequest(body);
    setUser(null);
    setAccessToken(null);
    setApiAccessToken(null);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        accessToken,
        loading,
        login,
        completeGoogleLogin,
        register,
        logout,
        updateProfile,
        requestSubjectAccess,
        deleteAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

export { ApiError };
