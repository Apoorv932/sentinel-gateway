import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "./connection.js";
import { User } from "../models/User.js";
import { Order } from "../models/Order.js";

const ITEMS = [
  { name: "Mechanical Keyboard", price: 4500 },
  { name: "USB-C Hub", price: 1800 },
  { name: "27-inch Monitor", price: 16500 },
  { name: "Wireless Mouse", price: 2200 },
  { name: "Laptop Stand", price: 1400 },
  { name: "Noise-Canceling Headphones", price: 8900 },
];

const STATUSES = ["PENDING", "SHIPPED", "DELIVERED"];

async function seed() {
  try {
    await connectDB();

    // Clear old test data so re-running never fails on duplicate unique keys
    await Promise.all([User.deleteMany({}), Order.deleteMany({})]);

    // 1. Build and insert 200 users
    const users = Array.from({ length: 200 }, (_, i) => ({
      name: `User ${i + 1}`,
      email: `user${i + 1}@example.com`,
      role: i % 10 === 0 ? "Admin" : "Member",
      createdAt: new Date(Date.now() - i * 60 * 60 * 1000),
    }));

    await User.insertMany(users);
    console.log(`Inserted ${users.length} users`);

    // 2. Build and insert 2,000 orders spread across the last 30 days
    const orders = Array.from({ length: 2000 }, (_, i) => {
      const pickedItem = ITEMS[i % ITEMS.length];
      const customer = users[i % users.length];
      const status = STATUSES[i % STATUSES.length];
      const randomMinutesAgo = Math.floor(Math.random() * 60 * 24 * 30);

      return {
        orderId: `ORD-${1001 + i}`,
        customerEmail: customer.email,
        item: pickedItem.name,
        amount: pickedItem.price,
        status,
        createdAt: new Date(Date.now() - randomMinutesAgo * 60 * 1000),
      };
    });

    await Order.insertMany(orders);
    console.log(`Inserted ${orders.length} orders`);
  } catch (err) {
    console.error("Seed failed:", err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
    console.log("Disconnected from MongoDB");
  }
}

seed();