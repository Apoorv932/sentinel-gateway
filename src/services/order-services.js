import express from "express"
const app=express();

const port=4002

app.get("/health",(req,res)=>{
    res.status(200).json({service:"order_services", health:"UP"})
})

app.get("/orders",(req,res)=>{
    res.json({
        service:"order_services",
        timestamp:new Date().toISOString(),
        data:[
            { orderId: "ORD-101", item: "Mechanical Keyboard", amount: 4500 },
            { orderId: "ORD-102", item: "USB-C Hub", amount: 1800 },
        ]
    })

})
app.listen(port,()=>{
    console.log(`Order Service running on http://localhost:${port}`)})
