import express from "express"
import axios from "axios"
import { rateLimiter } from "./ratelimeter.js";
import { connectRedis } from "./redis.js";
import { circuitBreaker } from "./circuitBreaker.js";



const app=express();

const PORT=3000;

app.use(express.json())

//maping the services url

const SERVICES = {
    orders: process.env.ORDERS_SERVICE_URL || "http://localhost:4002",
    users: process.env.USERS_SERVICE_URL || "http://localhost:4001"
}

const Breaker={
    users:new circuitBreaker({name:"user_service",MAX_TIMEOUT:15000,Threshold:3}),
    orders:new circuitBreaker({ name:"order_service",MAX_TIMEOUT:15000,Threshold:3})
}
  
//checking health of the gatway

 app.get("/health",(req,res)=>{
    res.status(200).json({service:"api-gateway", health:"UP"})
 })
 app.use("/api",rateLimiter)

app.get("/api/:service",async(req,res)=>{
    //striping the api from the url
    const servicename=req.params.service
    const URL=SERVICES[servicename]
    const breaker=Breaker[servicename]

    if(!URL || !breaker)
    {
        return res.status(404).json({
            error:"Particular service not avaialable"})

    }

    if(!breaker.canRequest())
    {
        return res.status(503).json({
            error:` ${servicename} service is not availabel , circuit is open`

        })
    }
    const forwardPath = req.originalUrl.replace(/^\/api/, "");
    const targetURL=`${URL}${forwardPath}`

    try{

        const response=await axios({
            method:req.method,
            url:targetURL,
            timeout:2000
        })

        breaker.recordSuccess();

        return res.status(response.status).json({
            data:response.data,
            proxiedto:targetURL,
            service:"gateway"
        })



    }
    catch(error)
    {
          //service took more than 2 sec to resposnd        
        if(error.code=="ECONNABORTED" || error.code=="ETIMEDOUT")
            {
                breaker.recordFailure()
                return res.status(504).json({error:`GATEWAY TIMEOUT! ${servicename} took longer time than expected`,circuitState: breaker.state,})
            }
           
            //Backend service is alive, and returned a 4xx/5xx error response
        if(error.response)
        {
           if(error.response.status<500)breaker.recordSuccess()
            else breaker.recordFailure()
            return res.status(error.response.status).json({error:error.response.data,circuitState: breaker.state,})
        }
        //Backend service is completely down / refused connection
        breaker.recordFailure()
        res.status(502).json({error:`BAD GATEWAY! ${servicename} service is unreachable`,circuitState: breaker.state,})

    }

    


})

 const startGateway=async()=>{
    try{
        await connectRedis();

    }
    catch(error)
    {
        console.error("Starting without Redis:", error.message);

    }
 

app.listen(PORT,()=>{
   console.log(`Sentinel API Gateway running on http://localhost:${PORT}`);
})
 }
 startGateway();
  





