import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";
import { cleanup, configure } from "@testing-library/react";
import toast from "react-hot-toast";
Object.defineProperty(window, "matchMedia", { writable:true, value:(query:string) => ({ matches:false, media:query, onchange:null, addListener:()=>{}, removeListener:()=>{}, addEventListener:()=>{}, removeEventListener:()=>{}, dispatchEvent:()=>false }) });
window.scrollTo=()=>{};
configure({ asyncUtilTimeout:5000 });
afterEach(() => { cleanup(); localStorage.clear(); toast.remove(); });
