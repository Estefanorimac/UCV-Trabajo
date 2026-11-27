import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { api } from "./api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("tsb_token");
    if (!token) {
      setReady(true);
      return;
    }
    api.me()
      .then((data) => setUser(data.user))
      .catch(() => localStorage.removeItem("tsb_token"))
      .finally(() => setReady(true));
  }, []);

  const value = useMemo(() => ({
    user,
    ready,
    setUser,
    async login(email, password) {
      const data = await api.login({ email, password });
      localStorage.setItem("tsb_token", data.token);
      setUser(data.user);
      return data.user;
    },
    async register(payload) {
      const data = await api.register(payload);
      localStorage.setItem("tsb_token", data.token);
      setUser(data.user);
      return data.user;
    },
    logout() {
      localStorage.removeItem("tsb_token");
      setUser(null);
    },
  }), [user, ready]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth debe usarse dentro de AuthProvider");
  return context;
}
