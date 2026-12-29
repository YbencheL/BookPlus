import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { getCurrentUser, googleLogin, loginUser, registerUser } from '../lib/api.js';

const TOKEN_STORAGE_KEY = 'livremoiplus_token';
const AuthContext = createContext(null);

function readStoredToken() {
  try {
    const value = window.localStorage.getItem(TOKEN_STORAGE_KEY);
    return value && value.trim() ? value : null;
  } catch {
    return null;
  }
}

function writeStoredToken(token) {
  try {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {
    // Ignore storage access errors in restricted browsing modes.
  }
}

function removeStoredToken() {
  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage access errors.
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(readStoredToken);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(readStoredToken()));

  const sessionVersionRef = useRef(0);
  const hydrationAbortRef = useRef(null);

  useEffect(() => {
    const initialToken = readStoredToken();
    if (!initialToken) {
      setLoading(false);
      return undefined;
    }

    const version = sessionVersionRef.current;
    const controller = new AbortController();
    hydrationAbortRef.current = controller;

    async function hydrateUser() {
      try {
        const profile = await getCurrentUser(initialToken, { signal: controller.signal });
        if (controller.signal.aborted || version !== sessionVersionRef.current) {
          return;
        }
        setToken(initialToken);
        setUser(profile);
      } catch (err) {
        if (err.name === 'AbortError' || version !== sessionVersionRef.current) {
          return;
        }
        if (err.status === 401) {
          removeStoredToken();
          setToken(null);
          setUser(null);
        }
      } finally {
        if (!controller.signal.aborted && version === sessionVersionRef.current) {
          setLoading(false);
        }
      }
    }

    hydrateUser();
    return () => {
      controller.abort();
      if (hydrationAbortRef.current === controller) {
        hydrationAbortRef.current = null;
      }
    };
  }, []);

  const invalidateHydration = useCallback(() => {
    sessionVersionRef.current += 1;
    hydrationAbortRef.current?.abort();
    hydrationAbortRef.current = null;
  }, []);

  const login = useCallback(
    async (credentials) => {
      const data = await loginUser(credentials);
      if (data?.token) {
        invalidateHydration();
        writeStoredToken(data.token);
        setToken(data.token);
        setUser(data.user ?? null);
        setLoading(false);
      }
      return data;
    },
    [invalidateHydration],
  );

  const register = useCallback(
    async (payload) => {
      const data = await registerUser(payload);
      if (data?.token) {
        invalidateHydration();
        writeStoredToken(data.token);
        setToken(data.token);
        setUser(data.user ?? null);
        setLoading(false);
      }
      return data;
    },
    [invalidateHydration],
  );

  const loginWithGoogle = useCallback(
    async (idToken) => {
      const callVersion = sessionVersionRef.current;
      const data = await googleLogin(idToken);
      if (data?.token && callVersion === sessionVersionRef.current) {
        invalidateHydration();
        writeStoredToken(data.token);
        setToken(data.token);
        setUser(data.user ?? null);
        setLoading(false);
      }
      return data;
    },
    [invalidateHydration],
  );

  const logout = useCallback(() => {
    invalidateHydration();
    removeStoredToken();
    setToken(null);
    setUser(null);
    setLoading(false);
  }, [invalidateHydration]);

  const updateUser = useCallback((nextUser) => {
    setUser((prev) => (typeof nextUser === 'function' ? nextUser(prev) : nextUser));
  }, []);

  const value = useMemo(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(token && user),
      loading,
      login,
      register,
      loginWithGoogle,
      logout,
      updateUser,
    }),
    [user, token, loading, login, register, loginWithGoogle, logout, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
