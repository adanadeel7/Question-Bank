import mongoose from "mongoose";

interface attemptInterface{
    user : mongoose.Types.ObjectId; 
    question : mongoose.Types.ObjectId;  
    marksScored : number; 
    timeTaken : number; 
}


const AttemptSchema = new mongoose.Schema<attemptInterface>({
    user : {
    type : mongoose.Schema.Types.ObjectId,
    ref : "User",
    required : true
},
question : {
    type : mongoose.Schema.Types.ObjectId,
    ref : "Question",
    required : true
}, 

marksScored: { 
    type : Number,
    required : true
}, 
timeTaken : { 
    type : Number, 
    required : true
}

},{timestamps : true})

AttemptSchema.index({ user: 1, question: 1 });
AttemptSchema.index({ user: 1, createdAt: -1 });
AttemptSchema.index({ createdAt: -1 });

export const Attempt = mongoose.model<attemptInterface>("Attempt", AttemptSchema)