import mongoose from "mongoose";

export interface SubjectRequest {
    code : string;
    reason? : string;
    status : "pending" | "approved" | "rejected";
    requestedAt : Date;
    reviewedAt? : Date;
}

export interface UserInterface {
    name : string;
    email: string;
    password? : string;
    isEmailVerified : boolean;
    twoFactorEnabled : boolean;
    twoFactorSecret? : string;
    tokenVersion : number;
    resetPassword? : string;
    resetPasswordExpires? : Date;
    role : "student" | "admin";
    googleId? : string;
    refreshTokenHash? : string;
    examSession? : string;
    subjects? : string[];
    onboardingCompleted? : boolean;
    bookmarks? : mongoose.Types.ObjectId[];
    subjectRequests? : SubjectRequest[];

}


const Userschema = new mongoose.Schema<UserInterface>({
    name : {
        type : String, 
        required : true
    }, 

    email : { 
        type : String, 
        required : true, 
        unique : true
    },

    password : { 
        type : String,  
    },

    isEmailVerified : { 
        type : Boolean, 
        default : false
    },

    twoFactorEnabled : { 
        type : Boolean, 
        default : false
    },

    twoFactorSecret  : { 
        type : String, 
        default : undefined
    },

    tokenVersion  : { 
        type : Number, 
        default : 0
    },

    resetPassword  : { 
        type : String, 
        default : undefined
    },

    resetPasswordExpires  : {
        type : Date,
        default : undefined
    },

    role : {
        type : String,
        enum : ["student", "admin"],
        default : "student"
    },

    googleId : {
        type : String,
        unique : true,
        sparse : true
    },

    refreshTokenHash : {
        type : String,
        default : undefined
    },

    examSession : {
        type : String,
        default : "May/June 2026"
    },

    subjects : {
        type : [String],
        default : ["9709"]
    },

    onboardingCompleted : {
        type : Boolean,
        default : false
    },

    bookmarks : {
        type : [{ type : mongoose.Schema.Types.ObjectId, ref : "Question" }],
        default : []
    },

    subjectRequests : {
        type : [
            {
                code : { type : String, required : true },
                reason : { type : String, default : "" },
                status : {
                    type : String,
                    enum : ["pending", "approved", "rejected"],
                    default : "pending",
                },
                requestedAt : { type : Date, default : Date.now },
                reviewedAt : { type : Date, default : undefined },
            },
        ],
        default : []
    },

}, {timestamps : true})


export const User = mongoose.model<UserInterface>("User", Userschema)