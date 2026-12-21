import "dotenv/config"
import { createClient } from "redis"

const redis_uri=process.env.REDIS_URL;

export const redisClient=createClient({
    url:redis_uri
})

redisClient.on("error",(error)=>{
    console.error("Redis error:", error.message)

})

export const connectRedis=async()=>{

    if (!redis_uri) {
    throw new Error("REDIS_URL is missing from your .env file")
    }

    await redisClient.connect();

    const reply=await redisClient.ping();
    console.log("Connected to Upstash Redis! PING reply:", reply);

  }

