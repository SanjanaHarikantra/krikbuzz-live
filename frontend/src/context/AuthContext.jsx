
import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

const AuthContext = createContext(null);

function getSavedUser() {
  try {
    const token = localStorage.getItem("token");
    const savedUser = localStorage.getItem("user");
    if (!token || !savedUser) return null;
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    if (!payload.exp || payload.exp * 1000 <= Date.now()) {
      localStorage.removeItem("user");
      localStorage.removeItem("token");
      return null;
    }
    return JSON.parse(savedUser);
  } catch (error) {
    console.error("Unable to restore user:", error);
    localStorage.removeItem("user");
    localStorage.removeItem("token");
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(getSavedUser);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return undefined;
    try {
      const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
      const remaining = payload.exp * 1000 - Date.now();
      if (!Number.isFinite(remaining) || remaining <= 0) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        setUser(null);
        return undefined;
      }
      const timer = window.setTimeout(() => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        setUser(null);
      }, Math.min(remaining, 2147483647));
      return () => window.clearTimeout(timer);
    } catch {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      setUser(null);
      return undefined;
    }
  }, [user]);

  const login = (data) => {
    if (!data?.token || !data?.user) {
      throw new Error("Invalid login response.");
    }

    localStorage.setItem("token", data.token);
    localStorage.setItem("user", JSON.stringify(data.user));

    setUser(data.user);
  };

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        login,
        logout,
        isAuthenticated: Boolean(
          user && localStorage.getItem("token")
        ),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
