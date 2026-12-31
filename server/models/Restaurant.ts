  
import { Document, model, Schema, Types } from "mongoose";
import { DEFAULT_DINING_MINUTES, type Table } from "../services/tables.js";
 
export interface IRestaurant extends Document{
    id: string;
    name: string;
    slug: string;
    description: string;
    cuisine: string;
    priceRange: "$" | "$$" | "$$$" | "$$$$";
    rating:number;
    reviewCount:number;
    location:string;
    address:string;
    image:string;
    chef:string;
    tags:string[];
    availableSlots:string[];
    featured:boolean;
    exclusive :boolean;
    owner:Types.ObjectId;
    status:"pending"|"approved"|"rejected";
    totalSeats:number;
    bookingRevision:number;
    tables:Table[];
    diningMinutes:number;
    isDemo:boolean;
    createdAt:Date;
    updatedAt:Date;
}
const RestaurantSchema = new Schema<IRestaurant>(
    {
        name: {type:String,required:true,trim:true},
        slug: {type:String,required:true,unique:true,trim:true,lowercase:true},
        description: {type:String,required:true},
        cuisine: {type:String,trim:true, required:true},
        priceRange: {type:String,enum:[ "$" , "$$" , "$$$","$$$$"],required:true},
        rating:{type:Number,default :5.0,min:1,max:5},
        reviewCount:{type:Number,default:0},
        location:{type:String,required:true,trim:true},
        address:{type:String,required:true},
        image:{type:String,default:""},
        chef:{type: String, required:true},
        tags:[{type:String }],
        availableSlots:[{type:String}],
        featured:{type:Boolean,default:false},
        exclusive:{type:Boolean,default:false},
        owner:{type:Schema.Types.ObjectId,ref:"User",required:true},
        status:{type:String ,enum:["pending","approved","rejected"],default:"pending"},
        totalSeats:{type:Number,default:20,min:1,max:10000,validate:Number.isInteger},
        bookingRevision:{type:Number,default:0,select:false},
        // Empty until the owner draws a floor plan; until then totalSeats is a seat pool per slot.
        tables:{type:[new Schema<Table>({ label:{type:String,required:true}, seats:{type:Number,required:true,min:1}, x:{type:Number,required:true}, y:{type:Number,required:true}, group:{type:String} }, { _id:false })],default:[]},
        diningMinutes:{type:Number,default:DEFAULT_DINING_MINUTES,min:30,max:360},
        isDemo:{type:Boolean,default:false},
    },
    {timestamps:true}
)




export const Restaurant =model<IRestaurant>("Restaurant",RestaurantSchema)



