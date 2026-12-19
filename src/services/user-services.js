import express from "express"

const app=express();
const port=4001;

app.get("/health",(req,res)=>{
    res.status(200).json({service:"user_service", health: "UP"})
})

app.get("/users",(req,res)=>{

    res.json({service: "user_service",
    timestamp:new Date().toISOString(),
    data:[
        {id:1,name:"Apoorv Singh", role: "ADMIN"},
        {id:2, name:"ROHIT DHAKA", role: "memeber"},
    ]})

   
    

})
 app.listen(port,()=>{
    console.log(`Users Service running on http://localhost:${port}` )})