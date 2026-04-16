const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    name: { type: String, required: true },
    email: { type: String, unique: true, required: true },
    password: { type: String, required: true },
    isAdmin: { type: Boolean, default: false },
    // NEW: Default Shipping Address saved to profile
    address: {
        street: String,
        city: String,
        pincode: String,
        phone: String
    }
});

module.exports = mongoose.model('User', userSchema);