import { redisClient } from "./redis.js";

const MAX_REQ=10;
const WINDOW_SECONDS=60

export const rateLimiter=async(req,res,next)=>{

    const ip=req.ip || "unknown"
    const redisKey="rate-limit:"+ip
    try{
        if(!redisClient.isReady)
    {
        return next();
    }

    const reqCount=await redisClient.incr(redisKey)

    if(reqCount==1)
    {
        await redisClient.expire(redisKey,WINDOW_SECONDS)

    }

    let seconds_left=await redisClient.ttl(redisKey)

    if(seconds_left<0)
    {
        await redisClient.expire(redisKey,WINDOW_SECONDS)
        seconds_left=WINDOW_SECONDS
    }

    let remaining=MAX_REQ-reqCount;
    if(remaining<0)
        remaining=0;

    res.set("X-RateLimit-Limit", String(MAX_REQ));
    res.set("X-RateLimit-Remaining", String(remaining));
    res.set("X-RateLimit-Reset", String(seconds_left));

    if(reqCount>MAX_REQ)
    {
        res.set("Retry-After",String(seconds_left))
        return res.status(429).json({
            error:"Too many request",
            retryAfterSeconds: seconds_left,

        })
    }
    next();

    }
    catch(error){

        console.error("Rate limtier error",error.message)
        next();

    }

    

}