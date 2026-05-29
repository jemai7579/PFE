import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { clearStoredAdminToken, getStoredAdminToken, storeAdminToken } from "../lib/adminAuth";
import { AdminAuthContext } from "./admin-auth-context";

export function AdminAuthProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  const [token, setToken] = useState(() => getStoredAdminToken());
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let ignore = false;

    async function loadAdmin() {
      if (!token) {
        setIsLoading(false);
        return;
      }

      try {
        const data = await api.adminAuth.me(token);
        if (!ignore) {
          setAdmin(data.user);
        }
      } catch {
        clearStoredAdminToken();
        if (!ignore) {
          setToken(null);
          setAdmin(null);
        }
      } finally {
        if (!ignore) {
          setIsLoading(false);
        }
      }
    }

    loadAdmin();

    return () => {
      ignore = true;
    };
  }, [token]);

  async function login(credentials) {
    const data = await api.adminAuth.login(credentials);

    if (data.requiresTwoFactor) {
      return data;
    }

    storeAdminToken(data.token);
    setToken(data.token);
    setAdmin(data.user);
    return { user: data.user, requiresTwoFactor: false };
  }

  function logout() {
    clearStoredAdminToken();
    setToken(null);
    setAdmin(null);
  }

  return (
    <AdminAuthContext.Provider
      value={{
        admin,
        token,
        isLoading,
        isAuthenticated: Boolean(admin),
        login,
        logout,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}
