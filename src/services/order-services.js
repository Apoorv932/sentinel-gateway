import express from "express"
import "dotenv/config"
import mongoose from "mongoose";
import { Order } from "../models/Order.js";
import { connectDB } from "../db/connection.js";

const app=express();
const port=4002;

app.get("/health",(req,res)=>{

    if(mongoose.connection.readyState===1)
    {
        return res.status(200).json({service:"order_service", health: "UP"})

    }
    return res.status(503).json({service:"order_service", health: "DOWN"})
    
})

app.get("/orders",async(req,res)=>{

    try{
        const filter={};
    const status=req.query.status;

    if(status && typeof status =="string")
        filter.status=status.toUpperCase();

    const orders=await Order.find(filter).sort({createdAt:-1}).limit(50);

    const totalMatching=await Order.countDocuments(filter);
    


    res.json({service: "order_service",
    timestamp:new Date().toISOString(),
    data:orders,
    size:orders.length,
    totalMatching: totalMatching,
})
    }
    catch(error)
    {
        console.error("Error fetching users:", error.message);
    res.status(500).json({ error: "Failed to fetch users from database" });

    }
    
   
    

})

const start=async()=>{
    try{
    await connectDB();
    app.listen(port,()=>{
    console.log(`Users Service running on http://localhost:${port}` )})
        
    }
    catch(error)
    {
        console.error("error connecting database",error.message);
        process.exit(1);
    }

}
start();
