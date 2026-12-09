import mongoose from "mongoose";
import dns from "node:dns";

// On local dev networks where router/ISP DNS fails SRV lookups (mongodb+srv://),
// fall back to public resolvers. In production containers, use the platform's resolver.
if (process.env.NODE_ENV !== "production") {
  dns.setServers(["8.8.8.8", "1.1.1.1"]);
}

async function ConnectoDB() {
  try {
    const mongouri = process.env.MONGODB_URI;

    if (!mongouri) {
      throw new Error("MONGODB_URI is not defined in environment variables");
    }

    await mongoose.connect(mongouri);

    console.log("MongoDB connection successful");
  } catch (error) {
    console.error("MongoDB connection error:", error);
    process.exit(1);
  }
}

export default ConnectoDB;
