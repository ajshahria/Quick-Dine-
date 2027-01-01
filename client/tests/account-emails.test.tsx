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
const owner={_id:"o1",name:"New Owner",email:"new.owner@gmail.com",role:"owner"};
let signedIn=false;
let calls:{path:string;body:Record<string,unknown>}[]=[];
const record=(reply:()=>Response)=>async({request}:{request:Request})=>{
  calls.push({path:new URL(request.url).pathname.replace("/api/auth/",""),body:await request.json() as Record<string,unknown>});return reply();
};
const signIn=()=>{signedIn=true;return HttpResponse.json(owner);};
const server=setupServer(
  http.get("http://localhost/api/auth/demo",()=>HttpResponse.json({enabled:false})),
  http.get("http://localhost/api/auth/csrf",()=>HttpResponse.json({csrfToken:"test-csrf"})),
  http.get("http://localhost/api/auth/me",()=>signedIn?HttpResponse.json(owner):HttpResponse.json({message:"Sign in"},{status:401})),
  http.post("http://localhost/api/auth/register",record(()=>HttpResponse.json({message:"Check"},{status:202}))),
  http.post("http://localhost/api/auth/forgot-password",record(()=>HttpResponse.json({message:"Sent"},{status:202}))),
  http.post("http://localhost/api/auth/confirm-email",record(signIn)),
  http.post("http://localhost/api/auth/reset-password",record(signIn)),
  http.get("http://localhost/api/*",()=>HttpResponse.json([])),
);
beforeAll(()=>server.listen({onUnhandledRequest:"error"}));
beforeEach(()=>{signedIn=false;calls=[];});
afterEach(()=>server.resetHandlers());
afterAll(()=>server.close());
function Where(){return <output data-testid="path">{useLocation().pathname}</output>;}
const open=(path:string)=>render(<MemoryRouter initialEntries={[path]}><AppContextProvider><App/><Where/></AppContextProvider></MemoryRouter>);
const path=()=>screen.getByTestId("path").textContent;
const click=async(name:string)=>userEvent.click(await screen.findByRole("button",{name}));
async function fillSignUp(email:string){
  open("/dashboard");await click("AUTHENTICATE");await click("SIGN UP");
  await userEvent.type(screen.getByLabelText("FULL NAME"),"New Owner");await userEvent.type(screen.getByLabelText("EMAIL ADDRESS"),email);
  await userEvent.type(screen.getByLabelText("PASSWORD"),"Password123!");await userEvent.click(screen.getByLabelText("I am a Restaurant Owner / Manager"));
  await click("CREATE ACCOUNT");
}
describe("sign-up confirmation",()=>{
  it("asks for the inbox, sends again and lets the address be corrected",async()=>{
    await fillSignUp("new.owner@gmail.com");
    expect(await screen.findByRole("heading",{name:"Check your inbox"})).toHaveFocus();
    expect(screen.getByText("new.owner@gmail.com")).toBeInTheDocument();expect(screen.getByText("Login to continue")).toBeInTheDocument();
    await click("Send again");await expect.poll(()=>calls.length).toBe(2);
    expect(calls[1]).toEqual(calls[0]);expect(calls[0].body).toMatchObject({email:"new.owner@gmail.com",role:"owner"});
    await click("Use a different email");expect(screen.getByLabelText("EMAIL ADDRESS")).toHaveValue("new.owner@gmail.com");expect(screen.getByLabelText("FULL NAME")).toHaveValue("New Owner");
  });
  it("does not submit an address that is not Gmail",async()=>{
    await fillSignUp("new.owner@outlook.com");
    expect(screen.getByLabelText("EMAIL ADDRESS")).toBeInvalid();expect(calls).toHaveLength(0);
  });
  it("shows why an email was not sent and keeps the form",async()=>{
    server.use(http.post("http://localhost/api/auth/register",()=>HttpResponse.json({message:"We couldn't send it"},{status:502})));
    await fillSignUp("new.owner@gmail.com");await screen.findByText("We couldn't send it");expect(screen.getByLabelText("FULL NAME")).toHaveValue("New Owner");
  });
  it("confirms only when the button is pressed, then opens the dashboard",async()=>{
    open("/confirm-email?token=abc");await screen.findByRole("button",{name:"Confirm my email"});expect(calls).toHaveLength(0);
    await click("Confirm my email");await expect.poll(path).toBe("/owner/dashboard");expect(calls).toEqual([{path:"confirm-email",body:{token:"abc"}}]);
  });
  it("explains an expired link",async()=>{
    server.use(http.post("http://localhost/api/auth/confirm-email",()=>HttpResponse.json({message:"This link has expired"},{status:400})));
    open("/confirm-email?token=abc");await click("Confirm my email");await screen.findByText("This link has expired");expect(path()).toBe("/confirm-email");
  });
});
describe("forgotten password",()=>{
  it("sends a reset link from the sign-in window",async()=>{
    open("/dashboard");await click("AUTHENTICATE");await click("Forgot password?");
    expect(screen.queryByLabelText("PASSWORD")).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("EMAIL ADDRESS"),"old@example.test");await click("Send reset link");
    await screen.findByText(/If an account uses/);expect(calls).toEqual([{path:"forgot-password",body:{email:"old@example.test"}}]);
    await click("Back to sign in");expect(screen.getByLabelText("PASSWORD")).toBeInTheDocument();
  });
  it("needs matching passwords, then signs in",async()=>{
    open("/reset-password?token=abc");
    await userEvent.type(await screen.findByLabelText("NEW PASSWORD"),"Password123!");await userEvent.type(screen.getByLabelText("REPEAT NEW PASSWORD"),"Different123!");
    await click("Save new password");await screen.findByText("The passwords don't match");expect(calls).toHaveLength(0);
    await userEvent.clear(screen.getByLabelText("REPEAT NEW PASSWORD"));await userEvent.type(screen.getByLabelText("REPEAT NEW PASSWORD"),"Password123!");
    await click("Save new password");await expect.poll(path).toBe("/owner/dashboard");expect(calls).toEqual([{path:"reset-password",body:{token:"abc",password:"Password123!"}}]);
  });
});

describe("show password",()=>{
  it("starts hidden, shows on request without submitting, and hides again on submit",async()=>{
    server.use(http.post("http://localhost/api/auth/login",()=>HttpResponse.json({message:"Invalid email or password"},{status:401})));
    open("/about");await userEvent.click((await screen.findAllByRole("button",{name:/^(login|sign in)$/i}))[0]);
    const field=screen.getByLabelText("PASSWORD");await userEvent.type(screen.getByLabelText("EMAIL ADDRESS"),"old@example.test");await userEvent.type(field,"Password123!");
    expect(field).toHaveAttribute("type","password");
    await userEvent.click(screen.getByRole("button",{name:"Show password"}));
    expect(field).toHaveAttribute("type","text");expect(field).toHaveValue("Password123!");expect(calls).toHaveLength(0);
    await userEvent.click(screen.getByRole("button",{name:"Hide password"}));expect(field).toHaveAttribute("type","password");
    await userEvent.click(screen.getByRole("button",{name:"Show password"}));await userEvent.type(field,"{Enter}");
    await screen.findByText("Invalid email or password");expect(field).toBeInTheDocument();expect(field).toHaveAttribute("type","password");
  });
  it("shows each reset field separately",async()=>{
    open("/reset-password?token=abc");
    const first=await screen.findByLabelText("NEW PASSWORD"),second=screen.getByLabelText("REPEAT NEW PASSWORD");
    await userEvent.click(screen.getByRole("button",{name:"Show repeated password"}));
    expect(first).toHaveAttribute("type","password");expect(second).toHaveAttribute("type","text");
    await userEvent.click(screen.getByRole("button",{name:"Show new password"}));expect(first).toHaveAttribute("type","text");
  });
});

describe("wrong password",()=>{
  it("keeps what was typed on a page that needs sign-in",async()=>{
    server.use(http.post("http://localhost/api/auth/login",()=>HttpResponse.json({message:"Invalid email or password"},{status:401})));
    open("/dashboard");await click("AUTHENTICATE");
    await userEvent.type(screen.getByLabelText("EMAIL ADDRESS"),"old@example.test");await userEvent.type(screen.getByLabelText("PASSWORD"),"Password123!{Enter}");
    await screen.findByText("Invalid email or password");await screen.findByRole("button",{name:"LOGIN"});
    expect(screen.getByLabelText("EMAIL ADDRESS")).toHaveValue("old@example.test");expect(screen.getByLabelText("PASSWORD")).toHaveValue("Password123!");
  });
});
