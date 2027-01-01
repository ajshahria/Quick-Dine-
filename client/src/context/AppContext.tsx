/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useContext, useState, useEffect, useRef } from "react";
import axios from "axios";
import api from "../lib/api.js";
import { clearSavedList } from "../lib/savedList.ts";
import toast from "react-hot-toast";
export type Role = "user" | "admin" | "owner";
interface UserType { _id:string; name:string; email:string; phone?:string; role:Role; isDemo?:boolean }
type AuthMode = "login" | "register";
interface AppContextType {
  user:UserType | null; loading:boolean; isAuthenticated:boolean;
  isAuthModalOpen:boolean; authMode:AuthMode;
  setAuthModalOpen:(open:boolean) => void; setAuthMode:(mode:AuthMode) => void;
  openAuthModal:(mode?:AuthMode) => void;
  login:(email:string, password:string) => Promise<UserType | null>;
  register:(name:string, email:string, password:string, phone?:string, role?:"user" | "owner") => Promise<boolean>;
  confirmEmail:(token:string) => Promise<UserType | null>;
  forgotPassword:(email:string) => Promise<boolean>;
  resetPassword:(token:string, password:string) => Promise<UserType | null>;
  demoEnabled:boolean;
  demoLogin:(role:Role) => Promise<UserType | null>;
  logout:() => Promise<boolean>;
}
const AppContext = createContext<AppContextType | null>(null);
const message = (error: unknown) => axios.isAxiosError(error) ? error.response?.data?.message || error.message : "Unable to complete request";
export const AppContextProvider = ({ children }: { children:React.ReactNode }) => {
  const [user, setUser] = useState<UserType | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAuthModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>("login");
  const [demoEnabled, setDemoEnabled] = useState(false);
  const sessionRevision = useRef(0);
  const openAuthModal = (mode:AuthMode = "login") => { setAuthMode(mode); setAuthModalOpen(true); };
  const authenticate = async (path:string, body:Record<string, unknown>) => {
    sessionRevision.current += 1;
    setLoading(true);
    try {
      const { data } = await api.post<UserType>(path, body);
      if (data.isDemo) clearSavedList();
      setUser(data);
      toast.success(`Welcome, ${data.name}`);
      return data;
    } catch (error) { toast.error(message(error)); return null; }
    finally { setLoading(false); }
  };
  // Asks for an emailed link. Nobody is signed in until the link is used.
  const requestEmail = async (path:string, body:Record<string, unknown>) => {
    try { await api.post(path, body); return true; }
    catch (error) { toast.error(message(error)); return false; }
  };
  const login = (email:string, password:string) => authenticate("/auth/login", {email:email.trim().toLowerCase(), password});
  const register = (name:string, email:string, password:string, phone?:string, role?:"user" | "owner") => requestEmail("/auth/register", {name:name.trim(), email:email.trim().toLowerCase(), password, phone:phone?.trim() || undefined, role});
  const confirmEmail = (token:string) => authenticate("/auth/confirm-email", {token});
  const forgotPassword = (email:string) => requestEmail("/auth/forgot-password", {email:email.trim().toLowerCase()});
  const resetPassword = (token:string, password:string) => authenticate("/auth/reset-password", {token, password});
  const demoLogin = (role:Role) => authenticate("/auth/demo", {role});
  const logout = async () => {
    sessionRevision.current += 1;
    try { await api.post("/auth/logout"); setUser(null); toast.success("Signed out"); return true; }
    catch (error) { toast.error(message(error)); return false; }
  };
  useEffect(() => {
    let active = true;
    const revision = sessionRevision.current;
    // Remove only the legacy credential, preserving unrelated preferences.
    localStorage.removeItem("token");
    api.get<UserType>("/auth/me").then(({data}) => {
      if (active && revision === sessionRevision.current) setUser(data);
    }).catch(error => {
      if (active && revision === sessionRevision.current && (!axios.isAxiosError(error) || error.response?.status !== 401)) toast.error("Could not restore your session. Please sign in again.");
    }).finally(() => { if (active && revision === sessionRevision.current) setLoading(false); });
    // An API without demo mode answers 404, which leaves the buttons hidden.
    api.get<{enabled:boolean}>("/auth/demo").then(({data}) => { if (active) setDemoEnabled(data.enabled === true); }).catch(() => {});
    return () => { active = false; };
  }, []);
  return <AppContext.Provider value={{user, loading, isAuthenticated:!!user, isAuthModalOpen, authMode, setAuthModalOpen, setAuthMode, openAuthModal, login, register, confirmEmail, forgotPassword, resetPassword, demoEnabled, demoLogin, logout}}>{children}</AppContext.Provider>;
};
export const useAppContext = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error("useAppContext must be used within AppContextProvider");
  return context;
};
