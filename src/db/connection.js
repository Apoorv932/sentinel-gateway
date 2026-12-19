import mongoose  from "mongoose";

export const connectDB=async()=>{
    const URI=process.env.MONGO_URI;

    if(!URI)
    {
        throw new Error("MONGO_URI is missing in your .env file");
    }

    await mongoose.connect(URI,{
        maxPoolSize:20,
    });

    console.log("Connected to MONGODB SUCCESSFULLY")

}