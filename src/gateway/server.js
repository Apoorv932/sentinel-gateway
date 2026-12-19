import express, { urlencoded } from "express"
import axios from "axios"

const app=express();

const PORT=3000;

app.use(express.json())

//maping the services url

const SERVICES={
    orders: "http://localhost:4002",
    users:"http://localhost:4001"
}
  
//checking health of the gatway

 app.get("/health",(req,res)=>{
    res.status(200).json({service:"api-gateway", health:"UP"})
 })

app.get("/api/:service",async(req,res)=>{
    //striping the api from the url
    const servicename=req.params.service
    const URL=SERVICES[servicename]

    if(!URL)
    {
        return res.status(404).json({
            error:"Particular service not avaialable"})

    }
    const forwardPath = req.originalUrl.replace(/^\/api/, "");
    const targetURL=`${URL}${forwardPath}`

    try{

        const response=await axios({
            method:req.method,
            url:targetURL,
            timeout:2000
        })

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
                return res.status(504).json({error:`GATEWAY TIMEOUT! ${servicename} took longer time than expected`})
            }
           
            //Backend service is alive, and returned a 4xx/5xx error response
        if(error.response)
        {
            return res.status(error.response.status).json({error:error.response.data})
        }
        //Backend service is completely down / refused connection
        res.status(502).json({error:`BAD GATEWAY! ${servicename} is unreachable`})

    }

    


})

app.listen(PORT,()=>{
   console.log(`Sentinel API Gateway running on http://localhost:${PORT}`);
})
  





