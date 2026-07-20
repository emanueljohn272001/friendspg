import { createContext, useContext, useState } from "react";
import { login as apiLogin, signup as apiSignup } from "../api/client";

const AuthContext = createContext(null);

function storeSession(data) {
  localStorage.setItem("pg_token", data.access_token);
  const sess = {
    name: data.name,
    role: data.role,
    mustChangePassword: data.must_change_password,
    tenantId: data.tenant_id,
  };
  localStorage.setItem("pg_user", JSON.stringify(sess));
  return sess;
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => {
    const raw = localStorage.getItem("pg_user");
    return raw ? JSON.parse(raw) : null;
  });

  const login = async (phone, password) => {
    const data = await apiLogin(phone, password);
    const sess = storeSession(data);
    setSession(sess);
    return sess;
  };

  const signup = async (name, phone, password, roomId) => {
    const data = await apiSignup(name, phone, password, roomId);
    const sess = storeSession(data);
    setSession(sess);
    return sess;
  };

  const logout = () => {
    localStorage.removeItem("pg_token");
    localStorage.removeItem("pg_user");
    setSession(null);
  };

  const clearMustChange = () => {
    const next = { ...session, mustChangePassword: false };
    localStorage.setItem("pg_user", JSON.stringify(next));
    setSession(next);
  };

  return (
    <AuthContext.Provider value={{ session, login, signup, logout, clearMustChange }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
