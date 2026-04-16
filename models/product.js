const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
    name: { type: String, required: true },
    price: { type: Number, required: true },
    category: { 
        type: String, 
        enum: ['Interior', 'Exterior', 'Gadgets', 'Lighting', 'Performance'], 
        required: true 
    },
    image: { type: String, required: true },
    description: { type: String },
    compatibility: { type: String, default: 'Universal' }, 
    isAvailable: { type: Boolean, default: true },
    createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Product', productSchema);