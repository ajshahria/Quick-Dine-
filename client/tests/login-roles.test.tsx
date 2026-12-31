import { beforeAll, beforeEach, afterAll, afterEach, describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router-dom";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { AppContextProvider } from "../src/context/AppContext";
import App from "../src/App";
import api from "../src/lib/api";

api.defaults.baseURL="http://localhost/api";
api.defaults.adapter="fetch";
type Role="user"|"owner"|"admin";
let session:Role|null=null;
const account=(role:Role)=>({_id:role,name:`Test ${role}`,email:`${role}@example.test`,role});
const server=setupServer(
  http.get("http://localhost/api/auth/demo",()=>HttpResponse.json({enabled:false})),
  http.get("http://localhost/api/auth/csrf",()=>HttpResponse.json({csrfToken:"test-csrf"})),
  http.get("http://localhost/api/auth/me",()=>session?HttpResponse.json(account(session)):HttpResponse.json({message:"Sign in"},{status:401})),
  http.post("http://localhost/api/auth/login",async({request})=>{
    session=((await request.json()) as {email:string}).email.split("@")[0] as Role;return HttpResponse.json(account(session));
  }),
  http.post("http://localhost/api/auth/logout",()=>{session=null;return new HttpResponse(null,{status:204});}),
  // These tests only check where a login lands, so page data can stay empty.
  http.get("http://localhost/api/*",()=>HttpResponse.json([])),
);
beforeAll(()=>server.listen({onUnhandledRequest:"error"}));
beforeEach(()=>{session=null;});
afterEach(()=>server.resetHandlers());
afterAll(()=>server.close());
function Where(){return <output data-testid="path">{useLocation().pathname}</output>;}
const open=(path:string)=>render(<MemoryRouter initialEntries={[path]}><AppContextProvider><App/><Where/></AppContextProvider></MemoryRouter>);
const path=()=>screen.getByTestId("path").textContent;
async function signIn(role:Role){
  await userEvent.type(await screen.findByLabelText("EMAIL ADDRESS"),`${role}@example.test`);
  await userEvent.type(screen.getByLabelText("PASSWORD"),"Password123!");
  await userEvent.click(screen.getByRole("button",{name:"LOGIN"}));
}
describe("login by role",()=>{
  it.each([["user","/dashboard"],["owner","/owner/dashboard"],["admin","/admin/dashboard"]] as const)("sends a %s who signs in on the admin page to %s",async(role,target)=>{
    open("/admin/dashboard");await userEvent.click(await screen.findByRole("button",{name:"AUTHENTICATE"}));await signIn(role);
    await expect.poll(path).toBe(target);expect(screen.queryByText("Access Denied")).not.toBeInTheDocument();
  });
  it("keeps a diner on the booking they were making",async()=>{
    open("/booking/test-table");await userEvent.click(await screen.findByRole("button",{name:"AUTHENTICATE"}));await signIn("user");
    await expect.poll(()=>screen.queryByText("Login to continue")).toBeNull();expect(path()).toBe("/booking/test-table");
  });
  it("links from Access Denied to the account's own dashboard",async()=>{
    session="owner";open("/admin/dashboard");await screen.findByText("Access Denied");
    await userEvent.click(screen.getByRole("link",{name:"Go to my dashboard"}));await expect.poll(path).toBe("/owner/dashboard");
  });
  it("lets Access Denied switch to another account",async()=>{
    session="owner";open("/admin/dashboard");await screen.findByText("Access Denied");
    await userEvent.click(screen.getByRole("button",{name:"Sign in as someone else"}));await signIn("admin");
    await expect.poll(()=>session).toBe("admin");await expect.poll(()=>screen.queryByText("Access Denied")).toBeNull();expect(path()).toBe("/admin/dashboard");
  });
});
