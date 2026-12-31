 
import { Document, model, Schema } from "mongoose"; 
 
export interface IUser extends Document{
    id: string;
    name: string;
    email: string;
    password?: string;
    phone?: string;
    role: "user" | "admin" | "owner";
    isDemo?: boolean;
    createdAt : Date;
    updatedAt : Date;
}
const UserSchema = new Schema<IUser>(
    {
        name: {type:String,required:true,trim:true},
        email: {type:String,required:true,unique:true,trim:true,lowercase:true},
        password: {type:String,required:true,minlength:6},
        phone: {type:String,trim:true,minlength:11},
        role: {type:String,enum:[ "user" , "admin" , "owner"],default:"user"},
        isDemo: {type:Boolean},
    },
    {timestamps:true}
)

//remove password when converting to JSON
UserSchema.set("toJSON",{
    transform:(doc,ret)=>{
        delete ret.password;
        return ret;
    }

})


export const User =model<IUser>("User",UserSchema)



