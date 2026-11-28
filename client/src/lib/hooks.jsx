import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { api, token } from "./api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!token.get()) return setUser(null);
    try {
      setUser((await api("/auth/me")).user);
    } catch {
      token.clear();
      setUser(null);
    }
  }, []);

  useEffect(() => {
    refresh().finally(() => setLoading(false));
  }, [refresh]);

  const signIn = async (path, body) => {
    const res = await api(path, { method: "POST", body });
    token.set(res.token);
    setUser(res.user);
    return res.user;
  };

  const value = {
    user,
    loading,
    refresh,
    login: (email, password) => signIn("/auth/login", { email, password }),
    register: (name, email, password) => signIn("/auth/register", { name, email, password }),
    logout: () => {
      token.clear();
      setUser(null);
    },
    isFavourite: (id) => !!user?.favourites?.some((f) => String(f) === String(id)),
    toggleFavourite: async (id) => {
      const { favourite } = await api(`/favourites/${id}`, { method: "POST" });
      setUser((u) => ({ ...u, favourites: favourite ? [...u.favourites, id] : u.favourites.filter((f) => String(f) !== String(id)) }));
      return favourite;
    },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

/** Fetch helper with loading/error state and a reload(). */
export function useFetch(path, deps = [path]) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const latest = useRef(0);
  const load = useCallback(async () => {
    if (!path) return;
    const id = ++latest.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await api(path);
      if (id === latest.current) setState({ data, error: null, loading: false });
    } catch (e) {
      if (id === latest.current) setState({ data: null, error: e.message, loading: false });
    }
  }, [path]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => void load(), deps);
  return { ...state, reload: load };
}
