import "dotenv/config";
import mongoose from "mongoose";
import { User } from "./models/User.js";
import { Restaurant } from "./models/Restaurant.js";
import { Booking } from "./models/Booking.js";
import bcrypt from "bcrypt";
import { randomBytes } from "node:crypto";
import { AuthSession } from "./models/AuthSession.js";
import { Review } from "./models/Review.js";
import { WaitlistEntry } from "./models/WaitlistEntry.js";

const MONGODB_URI = process.env.MONGODB_URI;

const seedData = async ()=>{
    try {
        if (!MONGODB_URI) {
            throw new Error("MONGODB_URI is not defined in the .env file");
        }

        // This script deletes everything, so a hosted database needs an explicit opt-in.
        if (!/^mongodb:\/\/([^@/]*@)?(localhost|127\.0\.0\.1|\[::1\]|mongo)(:|\/)/.test(MONGODB_URI) && process.env.SEED_ALLOW_REMOTE !== "true") {
            throw new Error("Refusing to erase a database that is not local. Set SEED_ALLOW_REMOTE=true only if you really mean it.");
        }

        console.log("Connecting to database for seeding...");
        await mongoose.connect(MONGODB_URI)

        console.log("Database connected.Clearing existing collections...");

        await User.deleteMany({})
        await Restaurant.deleteMany({})
        await Booking.deleteMany({})
        await Review.deleteMany({})
        await WaitlistEntry.deleteMany({})
        await AuthSession.deleteMany({})
        
        console.log("Creating default users...");

        const salt = await bcrypt.genSalt(10);
        // Passwords come from the environment or are random, so none is ever published in the repository.
        const password = (name: string) => process.env[name] || randomBytes(12).toString("base64url");
        const passwords = { admin:password("SEED_ADMIN_PASSWORD"), user:password("SEED_USER_PASSWORD"), owner:password("SEED_OWNER_PASSWORD") };
        const adminPassword= await bcrypt.hash(passwords.admin,salt)
        const userPassword= await bcrypt.hash(passwords.user,salt)
        const ownerPassword= await bcrypt.hash(passwords.owner,salt)

        const adminUser = await User.create({
            name:"Saima Suchi",
            email:"admin@example.com",
            password:adminPassword,
            phone:"01711111111",
            role:"admin",

        })
        const testUser = await User.create({
            name:"Suheli Suchi",
            email:"user@example.com",
            password:userPassword,
            phone:"01715545411",
            role:"user",

        })
        const ownerUser = await User.create({
            name:"Suheli",
            email:"owner@example.com",
            password:ownerPassword,
            phone:"01715545411",
            role:"owner",

        })
        console.log("Creating restaurants...");


        
 const restaurantData = [
    {
        name: "Nawab's Kitchen",
        slug: "l-essence",
        description:
            "An intimate, Parisian-inspired fine dining chamber wrapped in dark velvet and soft golden candle glow. L'Essence specializes in meticulous plating of haute gastronomy, creating a rich sensory dialogue between modern culinary innovation and classic romance.",
        cuisine: "French",
        priceRange: "$$$$",
        location: "Noyasarak, SYL",
        address: "115 Greenwich St, Noyasarak, SYL 10006",
        image: "/restaurant_5.png",
        chef: "Mr. Shahria",
        tags: ["Romantic", "Velvet Booths", "Candlelit", "Haute Cuisine"],
        availableSlots: ["18:00", "19:00", "20:00", "21:00", "22:00"],
        featured: true,
        exclusive: false,
       
    },
    {
     
        name: "Rain Terrace",
        slug: "terraza-cielo",
        description:
            "A sun-drenched rooftop oasis celebrating Italian and Mediterranean lifestyles. Featuring floor-to-ceiling foliage, white marble bistro tables, and panoramic skyline views, Terraza Cielo serves hand-crafted pastas and coastal seafood paired with bright botanical cocktails.",
        cuisine: "Italian",
        priceRange: "$$$",
        location: "Noyasarak, SYL",
        address: "244 Fifth Ave Rooftop, SYL 10001",
        image: "/restaurant_3.jpg",
        chef: "Oishee",
        tags: ["Rooftop", "Skyline Views", "Handmade Pasta", "Craft Cocktails"],
        availableSlots: ["12:00", "13:00", "17:00", "18:00", "19:00", "20:00", "21:00"],
        featured: true,
        exclusive: false,
        
    },
    {
       
        name: "Yokoso",
        slug: "kuro-omakase",
        description:
            "An atmospheric, moody sanctuary of premium Japanese gastronomy. Seated at a dark, polished basalt-stone counter, guests experience a deeply focused sushi omakase. Chef Kenji Sato translates the freshest seasonal ingredients directly from Tokyo's fish markets into elegant, edible poetry.",
        cuisine: "Japanese",
        priceRange: "$$$$",
        location: "Noyasarak, SYL",
        address: "18 Orchard St, Noyasarak, SYL 10002",
        image: "/restaurant_2.jpg",
        chef: "Saima",
        tags: ["Omakase", "Basalt Counter", "Japanese", "Zen Atmosphere"],
        availableSlots: ["18:00", "20:30"],
        featured: true,
        exclusive: true,
       
    },
    {
       
        name: "SEASONS",
        slug: "flora-garden",
        description:
            "A bright, airy conservatory celebrating organic, plant-forward gastronomy. Nestled under glass ceilings with floor-to-ceiling botanicals, Flora Garden transforms fresh seasonal crops into delicate, high-end editorial culinary works of art.",
        cuisine: "Vegetarian",
        priceRange: "$$$",
        location: "Noyasarak, SYL",
        address: "90 Grand St, Noyasarak, SYL 10013",
        image: "/restaurant_6.png",
        chef: "Suchi",
        tags: ["Plant-Based", "Glasshouse", "Organic", "Bright & Airy"],
        availableSlots: ["11:30", "13:00", "14:30", "17:30", "19:00", "20:30"],
        featured: false,
        exclusive: false,
        
    },
    {

        name: "The Mad Grille",
        slug: "ember-grille",
        description:
            "An upscale modern steakhouse with exposed brick walls, leather booths, and warm, industrial-chic pendant lighting. Offering Prime dry-aged cuts grilled over live hickory and cherrywood embers. Gourmet dining elevated into a sophisticated nocturnal experience.",
        cuisine: "Steakhouse",
        priceRange: "$$$$",
        location: "Nayasarak, SYL",
        address: "320 Bowery, SYL 10012",
        image: "/restaurant_1.png",
        chef: "Abdul Julil",
        tags: ["Dry-Aged Beef", "Wood Fire", "Moody Lighting", "Wine Room"],
        availableSlots: ["17:00", "18:00", "19:00", "20:00", "21:00", "22:00"],
        featured: false,
        exclusive: false,
      
    },
    {
        name: "BON",
        slug: "l-artiste",
        description:
            "An avant-garde journey through modern French gastronomy. L'Artiste blends classic French culinary foundations with contemporary visual artistry, resulting in a sensory dining experience that is both theatrical and deeply satisfying. Set in a gorgeous high-ceilinged room with minimal charcoal and gold design language.",
        cuisine: "French",
        priceRange: "$$$$",
        location: "MirBoxtula, SYL",
        address: "420 Mercer St, SYL 10003",
        image: "/restaurant_4.png",
        chef: "Sabika",
        tags: ["Michelin Star", "Fine Dining", "Tasting Menu", "Romantic"],
        availableSlots: ["17:00", "17:30", "18:00", "18:30", "19:00", "19:30", "20:00", "20:30", "21:00", "21:30"],
        featured: true,
        exclusive: true,
       
    },
   
];

    console.log("Inserting restaurants...");
    const updatedRestaurantData= restaurantData.map((rest,idx)=>{
        const {...restInfo} = rest;
        return {
            ...restInfo,
            owner:ownerUser._id,
            status:"approved",
            totalSeats:20+idx*5,
        }
    })
    await Restaurant.insertMany(updatedRestaurantData)
    console.log("Seeding complete. Sign in with:");
    console.log(`  admin@example.com / ${passwords.admin}\n  owner@example.com / ${passwords.owner}\n  user@example.com / ${passwords.user}`);

    await mongoose.disconnect();
    console.log("Disconnected from database.");

    } catch (error:any) {
        console.error("Seeding failed:",error);
        process.exit(1);
    }
}
seedData();
