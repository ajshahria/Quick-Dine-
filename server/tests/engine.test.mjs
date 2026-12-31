import { beforeAll, afterAll, beforeEach, describe, test, expect } from "@jest/globals";
import http from "node:http";
import request from "supertest";
import { clear, client as connect, contact, day, start, stop, utc } from "./helpers.mjs";
import { createApp } from "../dist/app.js";
import { User } from "../dist/models/User.js";
import { Restaurant } from "../dist/models/Restaurant.js";
import { Booking } from "../dist/models/Booking.js";
import { WaitlistEntry } from "../dist/models/WaitlistEntry.js";
import { DemoState } from "../dist/models/DemoState.js";
import { expireOffers } from "../dist/services/reservations.js";

let app, diner, second, third, owner, admin, venue;
const tables = [{label:"T1",seats:2,x:10,y:10},{label:"T2",seats:4,x:40,y:10,group:"mid"},{label:"T3",seats:4,x:60,y:10,group:"mid"}];
const profile = { name:"Table House", slug:"table-house", description:"Test", cuisine:"Italian", priceRange:"$$", location:"Sylhet", address:"Test address", chef:"Chef", availableSlots:["18:00","19:00","19:30"], status:"approved" };
const client = user => connect(app, user);
const body = (overrides={}) => ({restaurantId:venue.id,date:day(),time:"18:00",guests:2,contact,...overrides});
const spot = (overrides={}) => ({restaurantId:venue.id,date:day(),time:"18:00",guests:2,...overrides});
const fill = (time="18:00") => Booking.insertMany(tables.map((t,i)=>({user:admin._id,restaurant:venue._id,date:utc(day()),time,guests:t.seats,tables:[t.label],durationMinutes:90,status:"confirmed",bookingId:`FILL-${time}-${i}`})));
const conflicts = async () => {
  const all=await Booking.find({status:"confirmed"});const minute=b=>{const [h,m]=b.time.split(":").map(Number);return b.date.getTime()/60000+h*60+m;};
  return all.flatMap(a=>all.filter(b=>a.id<b.id&&a.restaurant.equals(b.restaurant)&&a.tables.some(l=>b.tables.includes(l))&&Math.abs(minute(a)-minute(b))<90));
};
beforeAll(start);afterAll(stop);
beforeEach(async () => {
  await clear();delete process.env.DEMO_MODE;
  [diner,second,third,owner,admin]=await User.create(["user","user","user","owner","admin"].map((role,i)=>({name:`Person ${i}`,email:`p${i}@example.test`,password:"unused-hash",role})));
  venue=await Restaurant.create({...profile,owner:owner._id,tables,totalSeats:10,diningMinutes:90});
  app=createApp();
});

describe("table bookings", () => {
  test("a sitting blocks later overlapping times, and joined tables seat a large party", async () => {
    const c=await client(diner);
    const big=await c.send("post","/api/bookings",body({guests:8})).expect(201);expect(big.body.tables).toEqual(["T2","T3"]);
    const r=await request(app).get(`/api/restaurants/${venue.id}/availability?date=${day()}`).expect(200);
    expect(r.body.map(s=>s.availableSeats)).toEqual([2,2,8]);
    const refused=await (await client(second)).send("post","/api/bookings",body({time:"19:00",guests:4})).expect(409);
    expect(refused.body.message).toMatch(/largest party we can seat is 2/);
    await (await client(second)).send("post","/api/bookings",body({time:"19:30",guests:8})).expect(201);
  });
  test("many diners racing for one table: exactly one wins", async () => {
    await Booking.insertMany(tables.slice(1).map((t,i)=>({user:admin._id,restaurant:venue._id,date:utc(day()),time:"18:00",guests:4,tables:[t.label],status:"confirmed",bookingId:`X${i}`})));
    const people=await User.create(Array.from({length:12},(_,i)=>({name:`R${i}`,email:`r${i}@example.test`,password:"unused-hash",role:"user"})));
    const clients=await Promise.all(people.map(client));
    const results=await Promise.all(clients.map((c,i)=>c.send("post","/api/bookings",body({time:i%2?"18:00":"19:00"}))));
    expect(results.filter(r=>r.status===201)).toHaveLength(1);expect(results.filter(r=>r.status===409)).toHaveLength(11);
    expect(await conflicts()).toHaveLength(0);
  });
});

describe("bookable search", () => {
  test("returns only restaurants that can seat the party, with the times that work", async () => {
    await Restaurant.create({...profile,name:"Tiny",slug:"tiny",owner:admin._id,tables:[tables[0]],totalSeats:2});
    const find=q=>request(app).get(`/api/restaurants?date=${day()}&${q}`);
    expect((await find("guests=2").expect(200)).body.total).toBe(2);
    const six=(await find("guests=6").expect(200)).body;expect(six.items.map(r=>r.name)).toEqual(["Table House"]);
    expect(six.items[0].availableTimes).toEqual(["18:00","19:00","19:30"]);
    expect((await find("guests=6&time=20:15")).body.items[0].availableTimes).toEqual(["19:30"]);
    await fill();const after=(await find("guests=6")).body.items[0];expect(after.availableTimes).toEqual(["19:30"]);
    expect((await find("guests=2&limit=1&page=2")).body.items).toHaveLength(1);
    for(const bad of ["guests=0","guests=x","time=9","guests=2&page=0"]) await find(bad).expect(400);
    await request(app).get("/api/restaurants?date=2020-01-01").expect(400);
  });
  test("ratings come only from stored reviews", async () => {
    await Restaurant.updateOne({_id:venue._id},{$set:{rating:4.9,reviewCount:124,featured:true}});
    for(const path of ["/api/restaurants","/api/restaurants/featured"]) expect((await request(app).get(path)).body[0]).toMatchObject({rating:0,reviewCount:0});
    expect((await request(app).get("/api/restaurants/table-house")).body).toMatchObject({rating:0,reviewCount:0});
    expect((await request(app).get("/api/restaurants?rating=4")).body).toEqual([]);
    expect((await request(app).get("/api/restaurants?sort=rating&page=1")).body.total).toBe(1);
  });
});

describe("rescheduling", () => {
  test("moves a booking, frees the old table and ignores its own seats", async () => {
    const c=await client(diner);const b=(await c.send("post","/api/bookings",body({guests:8})).expect(201)).body;
    const path=`/api/bookings/${b._id}/reschedule`;
    const moved=await c.send("put",path,{date:day(),time:"19:00",guests:7}).expect(200);
    expect(moved.body).toMatchObject({time:"19:00",guests:7,bookingId:b.bookingId,tables:["T2","T3"]});
    await (await client(second)).send("put",path,{date:day(),time:"18:00",guests:2}).expect(403);
    await c.send("put",path,{date:day(),time:"17:00",guests:2}).expect(400);
    await c.send("put",path,{date:day(),time:"18:00",guests:9}).expect(409);
    expect((await Booking.findById(b._id)).time).toBe("19:00");
    const other=(await c.send("post","/api/bookings",body({date:day(2)})).expect(201)).body;
    await c.send("put",`/api/bookings/${other._id}/reschedule`,{date:day(),time:"19:00",guests:2}).expect(409);
    await c.send("put",`/api/bookings/${other._id}/cancel`,{}).expect(200);
    await c.send("put",`/api/bookings/${other._id}/reschedule`,{date:day(),time:"18:00",guests:2}).expect(409);
    await Booking.updateOne({_id:b._id},{$set:{date:utc("2020-01-01")}});
    await c.send("put",path,{date:day(),time:"18:00",guests:2}).expect(409);
  });
  test("two diners rescheduling into the last table: one succeeds", async () => {
    await Booking.create(tables.slice(1).map((t,i)=>({user:admin._id,restaurant:venue._id,date:utc(day()),time:"18:00",guests:4,tables:[t.label],bookingId:`Y${i}`})));
    const clients=await Promise.all([diner,second].map(client));
    const own=await Promise.all(clients.map(c=>c.send("post","/api/bookings",body({date:day(3)})).expect(201)));
    const results=await Promise.all(clients.map((c,i)=>c.send("put",`/api/bookings/${own[i].body._id}/reschedule`,{date:day(),time:"18:00",guests:2})));
    expect(results.map(r=>r.status).sort()).toEqual([200,409]);expect(await conflicts()).toHaveLength(0);
  });
});

describe("waitlist", () => {
  test("offers released seats in order, holds them, and books them for the right diner", async () => {
    const [a,b,c,d]=await Promise.all([diner,second,third,admin].map(client));
    await a.send("post","/api/waitlist",spot()).expect(409);
    await fill();
    await a.send("post","/api/waitlist",spot({guests:9})).expect(409);
    await a.send("post","/api/waitlist",spot()).expect(201);await a.send("post","/api/waitlist",spot()).expect(409);
    await b.send("post","/api/waitlist",spot()).expect(201);
    const booked=await Booking.findOne({tables:"T1"});
    await d.send("put",`/api/bookings/${booked.id}/cancel`,{}).expect(200);
    const mine=(await a.get("/api/waitlist/my").expect(200)).body;
    expect(mine[0]).toMatchObject({status:"offered",tables:["T1"],restaurant:{name:"Table House"}});
    expect((await b.get("/api/waitlist/my")).body[0].status).toBe("waiting");
    // Held for the first diner: nobody else can take it.
    await c.send("post","/api/bookings",body()).expect(409);
    expect((await request(app).get(`/api/restaurants/${venue.id}/availability?date=${day()}`)).body[0].availableSeats).toBe(0);
    await a.send("post","/api/bookings",body()).expect(201);
    expect((await a.get("/api/waitlist/my")).body).toEqual([]);expect(await conflicts()).toHaveLength(0);
  });
  test("an unused offer passes to the next diner; leaving does the same", async () => {
    const [a,b,c]=await Promise.all([diner,second,third].map(client));await fill();
    for(const x of [a,b,c]) await x.send("post","/api/waitlist",spot()).expect(201);
    await (await client(admin)).send("put",`/api/bookings/${(await Booking.findOne({tables:"T1"})).id}/cancel`,{}).expect(200);
    await WaitlistEntry.updateOne({user:diner._id},{$set:{expiresAt:new Date(Date.now()-1000)}});
    await Promise.all([expireOffers(),expireOffers()]);
    expect((await a.get("/api/waitlist/my")).body).toEqual([]);
    const entry=(await b.get("/api/waitlist/my")).body[0];expect(entry.status).toBe("offered");
    expect((await c.get("/api/waitlist/my")).body[0].status).toBe("waiting");
    await a.send("delete",`/api/waitlist/${entry._id}`).expect(404);
    await b.send("delete",`/api/waitlist/${entry._id}`).expect(204);
    expect((await c.get("/api/waitlist/my")).body[0].status).toBe("offered");
  });
  test("a large party at the front does not block a smaller one", async () => {
    const [a,b]=await Promise.all([diner,second].map(client));await fill();
    await a.send("post","/api/waitlist",spot({guests:4})).expect(201);await b.send("post","/api/waitlist",spot({guests:2})).expect(201);
    await (await client(owner)).send("put",`/api/owner/bookings/${(await Booking.findOne({tables:"T1"})).id}/status`,{status:"cancelled"}).expect(200);
    expect((await a.get("/api/waitlist/my")).body[0].status).toBe("waiting");expect((await b.get("/api/waitlist/my")).body[0].status).toBe("offered");
  });
});

describe("owner floor plan", () => {
  test("validates and saves tables, moving bookings that need it", async () => {
    const o=await client(owner);await Restaurant.updateOne({_id:venue._id},{$set:{tables:[],totalSeats:10}});
    const old=await Booking.create({user:diner._id,restaurant:venue._id,date:utc(day()),time:"18:00",guests:6});
    for(const bad of [[],[{label:"A",seats:0,x:1,y:1}],[{label:"A",seats:2,x:101,y:1}],[tables[0],tables[0]],[null],"x",Array.from({length:7},(_,i)=>({label:`L${i}`,seats:2,x:1,y:1,group:"g"})),[{label:"A",seats:31,x:1,y:1}]]) await o.send("put","/api/owner/tables",{tables:bad,diningMinutes:90}).expect(400);
    await o.send("put","/api/owner/tables",{tables,diningMinutes:10}).expect(400);
    await o.send("put","/api/owner/tables",{tables:[tables[0]],diningMinutes:90}).expect(409);
    expect((await Restaurant.findById(venue._id)).tables).toHaveLength(0);
    const r=await o.send("put","/api/owner/tables",{tables,diningMinutes:120}).expect(200);expect(r.body).toMatchObject({totalSeats:10,diningMinutes:120});
    expect((await Booking.findById(old._id)).tables).toEqual(["T2","T3"]);
    await o.send("put","/api/owner/restaurant",{totalSeats:50}).expect(409);await o.send("put","/api/owner/restaurant",{totalSeats:10,name:"Renamed"}).expect(200);
    await (await client(diner)).send("put","/api/owner/tables",{tables,diningMinutes:90}).expect(403);
  });
  test("shows who is seated at a moment", async () => {
    const o=await client(owner);await (await client(diner)).send("post","/api/bookings",body({guests:8})).expect(201);
    const at=async time=>(await o.get(`/api/owner/floor?date=${day()}&time=${time}`).expect(200)).body.tables.map(t=>t.booking?.name??null);
    expect(await at("19:00")).toEqual([null,"Booking Guest","Booking Guest"]);expect(await at("19:30")).toEqual([null,null,null]);
    await o.get(`/api/owner/floor?date=${day()}&time=99`).expect(400);await (await client(admin)).get(`/api/owner/floor?date=${day()}&time=18:00`).expect(404);
  });
  test("streams a change event to the owner only", async () => {
    await request(app).get("/api/owner/events").expect(401);await (await client(admin)).get("/api/owner/events").expect(404);
    await client(owner);
    const server=app.listen(0);
    try {
      const { port }=server.address();
      const { AuthSession }=await import("../dist/models/AuthSession.js");const jwt=(await import("jsonwebtoken")).default;
      const session=await AuthSession.findOne({user:owner._id});
      const token=`qd_session=${jwt.sign({},process.env.JWT_SECRET,{subject:owner.id,jwtid:session.id,expiresIn:3600,issuer:"quickdine",audience:"quickdine-web"})}`;
      let text="";
      const seen=new Promise((resolve,reject)=>{const req=http.get({port,path:"/api/owner/events",headers:{cookie:token}},res=>{expect(res.headers["content-type"]).toMatch(/event-stream/);res.on("data",async chunk=>{text+=chunk;if(text.includes("event: bookings")){req.destroy();resolve();}else if(text.includes("retry")&&!text.includes("sent")){text+="sent";(await client(diner)).send("post","/api/bookings",body()).then(()=>{},reject);}});});req.on("error",e=>e.code==="ECONNRESET"||reject(e));});
      await seen;expect(text).not.toContain("Booking Guest");
    } finally { server.closeAllConnections();await new Promise(r=>server.close(r)); }
  });
});

describe("demo mode", () => {
  test("is off by default", async () => {
    expect((await request(app).get("/api/auth/demo")).body).toEqual({enabled:false});
    await (await client()).send("post","/api/auth/demo",{role:"user"}).expect(404);expect(await User.countDocuments({isDemo:true})).toBe(0);
  });
  test("signs in each role and keeps demo and real data apart", async () => {
    process.env.DEMO_MODE="true";await Restaurant.updateOne({_id:venue._id},{$set:{featured:true}});
    await (await client(diner)).send("post","/api/bookings",body()).expect(201);
    const visitor=await client();expect((await visitor.get("/api/auth/demo")).body).toEqual({enabled:true});
    await visitor.send("post","/api/auth/demo",{role:"root"}).expect(400);
    const me=(await visitor.send("post","/api/auth/demo",{role:"user"}).expect(200)).body;expect(me).toMatchObject({role:"user",isDemo:true});expect(me.password).toBeUndefined();
    const list=(await visitor.get("/api/restaurants").expect(200)).body;expect(list).toHaveLength(3);expect(list.every(r=>r.isDemo)).toBe(true);
    expect((await visitor.get("/api/restaurants/featured")).body.every(r=>r.isDemo)).toBe(true);
    await visitor.get("/api/restaurants/table-house").expect(404);await visitor.get(`/api/restaurants/${venue.id}/availability?date=${day()}`).expect(404);
    await visitor.get(`/api/restaurants/${venue.id}/reviews`).expect(404);
    await visitor.send("post","/api/bookings",body({time:"19:30"})).expect(404);await visitor.send("post","/api/waitlist",spot()).expect(404);
    expect((await visitor.get("/api/bookings/my")).body).toHaveLength(2);
    expect((await request(app).get("/api/restaurants")).body.map(r=>r.slug)).toEqual(["table-house"]);
    await request(app).get("/api/restaurants/demo-riverside-table").expect(404);
    await (await client(diner)).send("post","/api/bookings",body({restaurantId:list[0]._id,time:"19:30"})).expect(404);

    const boss=await client();await boss.send("post","/api/auth/demo",{role:"admin"}).expect(200);
    const seen=JSON.stringify([(await boss.get("/api/admin/restaurants").expect(200)).body,(await boss.get("/api/admin/stats").expect(200)).body]);
    expect(seen).not.toContain("example.test");expect(seen).toContain("New Place");
    await boss.send("put",`/api/admin/restaurants/${venue.id}/approve`,{status:"rejected"}).expect(404);
    const real=JSON.stringify([(await (await client(admin)).get("/api/admin/restaurants")).body,(await (await client(admin)).get("/api/admin/stats")).body]);
    expect(real).not.toContain("demo.invalid");
    const keeper=await client();await keeper.send("post","/api/auth/demo",{role:"owner"}).expect(200);
    expect((await keeper.get("/api/owner/restaurant")).body.slug).toBe("demo-riverside-table");expect(await conflicts()).toHaveLength(0);
  });
  test("resets once when stale, even with simultaneous visitors, and never touches real bookings", async () => {
    process.env.DEMO_MODE="true";const kept=(await (await client(diner)).send("post","/api/bookings",body()).expect(201)).body;
    const enter=async()=>{const v=await client();await v.send("post","/api/auth/demo",{role:"user"}).expect(200);return v;};
    await Promise.all([enter(),enter(),enter()]);expect(await User.countDocuments({isDemo:true})).toBe(7);
    const v=await enter();const count=(await v.get("/api/bookings/my")).body;await v.send("put",`/api/bookings/${count.find(b=>b.status==="confirmed")._id}/cancel`,{}).expect(200);
    await enter();expect((await v.get("/api/bookings/my")).body.some(b=>b.status==="confirmed")).toBe(false);
    await DemoState.updateOne({_id:"demo"},{$set:{resetAt:new Date(0)}});await enter();
    expect((await v.get("/api/bookings/my")).body.some(b=>b.status==="confirmed")).toBe(true);expect(await Booking.findById(kept._id)).not.toBeNull();
  });
});

describe("uploads and request ids", () => {
  const form=(c,buffer)=>c.upload("put","/api/owner/restaurant").field("name","Table House").attach("image",buffer,{filename:"a.png",contentType:"image/png"});
  test("rejects oversized files and files that only claim to be images", async () => {
    const o=await client(owner);
    expect((await form(o,Buffer.alloc(6*1024*1024))).status).toBe(413);
    const fake=await form(o,Buffer.from("<script>alert(1)</script>"));expect(fake.status).toBe(400);expect(fake.body.message).toMatch(/JPEG, PNG or WebP/);
  });
  test("every response carries a request id", async () => {
    const [a,b]=await Promise.all([request(app).get("/health/live"),request(app).get("/missing")]);
    expect(a.headers["x-request-id"]).toMatch(/^[0-9a-f-]{36}$/);expect(b.headers["x-request-id"]).not.toBe(a.headers["x-request-id"]);
  });
});
