import mongoose from "mongoose";

const orderSchema = new mongoose.Schema({
   orderId:{type:String,required:true,unique:true},
   customerEmail:{type:String,required:true},
    item:{type:String,required:true},
    amount:{type:Number,required:true},
    status:{type:String,enum:["PENDING", "SHIPPED", "DELIVERED"],default:"PENDING"},
    createdAt:{type:Date,default:Date.now}
})

export const Order=mongoose.model("Order",orderSchema);