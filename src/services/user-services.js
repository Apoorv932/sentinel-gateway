import express from "express"
import "dotenv/config"
import mongoose from "mongoose";
import { User } from "../models/User.js";
import { connectDB } from "../db/connection.js";

const app=express();
const port=4001;

app.get("/health",(req,res)=>{

    if(mongoose.connection.readyState===1)
    {
        return res.status(200).json({service:"user_service", health: "UP"})

    }
    return res.status(503).json({service:"user_service", health: "DOWN"})
    
})

app.get("/users",async(req,res)=>{

    try{
        const filter={};
    const role=req.query.role;

    if(role && typeof role =="string")
        filter.role=role;

    const users=await User.find(filter).sort({createdAt:-1}).limit(50);

    const totalMatching=await User.countDocuments(filter);
    


    res.json({service: "user_service",
    timestamp:new Date().toISOString(),
    data:users,
    size:users.length,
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
