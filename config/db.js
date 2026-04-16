const mongoose = require('mongoose');

const connectDB = async () => {
    try {
        console.log("⏳ Attempting direct connection to Cloud Shards...");
        const conn = await mongoose.connect(process.env.MONGO_URI, {
            family: 4 // Forces IPv4 connection
        });
        console.log(`🔌 MongoDB Connected: ${conn.connection.host}`);
    } catch (err) {
        console.error(`❌ Connection Failed: ${err.message}`);
        process.exit(1);
    }
};

module.exports = connectDB;