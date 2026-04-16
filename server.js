require('dotenv').config();
const express = require('express');
const path = require('path');
const http = require('http');
const socketIo = require('socket.io');
const morgan = require('morgan');
const connectDB = require('./config/db');

// Models
const User = require('./models/user');
const Product = require('./models/product');
const Order = require('./models/order');

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

connectDB();

app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.set('view engine', 'ejs');

// Global State
let currentUser = null;
let cart = [];

// Admin Credentials
const ADMIN_ID = "admin@carhub.com";
const ADMIN_PW = "admin123";

// ====================== USER ROUTES ======================

app.get('/', async (req, res) => {
    try {
        const perPage = 6;
        const page = parseInt(req.query.page) || 1;
        const category = req.query.category || 'All';
        let filter = { isAvailable: true };
        if (category !== 'All') filter.category = category;

        const products = await Product.find(filter)
            .sort({ createdAt: -1 })
            .skip((perPage * page) - perPage)
            .limit(perPage);

        const count = await Product.countDocuments(filter);
        res.render('user/index', { products, user: currentUser, cartCount: cart.length, current: page, pages: Math.ceil(count / perPage), activeCategory: category });
    } catch (err) { res.status(500).send("Error"); }
});

app.get('/login', (req, res) => res.render('login', { user: currentUser, error: null }));
app.get('/signup', (req, res) => res.render('signup', { user: currentUser }));

app.post('/signup', async (req, res) => {
    try {
        const { name, email, password, street, city, pincode, phone } = req.body;
        const newUser = new User({ name, email, password, address: { street, city, pincode, phone } });
        await newUser.save();
        res.redirect('/login');
    } catch (err) { res.status(500).send("Signup Failed"); }
});

app.post('/login', async (req, res) => {
    const { email, password } = req.body;

    // 1. Check for admin credentials first
    if (email === ADMIN_ID && password === ADMIN_PW) {
        currentUser = { _id: "admin-123", name: "Master Admin", email: ADMIN_ID, isAdmin: true };
        return res.redirect('/admin/dashboard');
    }

    // 2. Otherwise, check the database for a regular user
    const user = await User.findOne({ email, password });
    if (user) {
        currentUser = user;
        res.redirect('/');
    } else {
        res.render('login', { user: currentUser, error: "Invalid Credentials" });
    }
});

// ====================== ADMIN AUTH ======================

app.post('/admin/login', (req, res) => {
    const { email, password } = req.body;
    if (email === ADMIN_ID && password === ADMIN_PW) {
        currentUser = { name: "Master Admin", email: ADMIN_ID, isAdmin: true };
        res.redirect('/admin/dashboard');
    } else {
        res.render('login', { user: currentUser, error: "Unauthorized Admin Access" });
    }
});

// ====================== CART & CHECKOUT ======================

app.post('/add-to-cart', async (req, res) => {
    const product = await Product.findById(req.body.productId);
    if (product && product.isAvailable) {
        cart.push(product);
        res.json({ success: true, cartCount: cart.length });
    } else { res.json({ success: false }); }
});

app.get('/cart', (req, res) => res.render('user/cart', { user: currentUser, cart, cartCount: cart.length }));

app.get('/checkout', (req, res) => {
    if (!currentUser || cart.length === 0) return res.redirect('/');
    const total = cart.reduce((sum, item) => sum + item.price, 0);
    res.render('user/checkout', { user: currentUser, cart, total, cartCount: cart.length });
});

app.post('/place-order', async (req, res) => {
    const newOrder = new Order({
        orderId: 'CH-' + Date.now().toString().slice(-6),
        customerName: currentUser.name,
        items: cart.map(i => ({ name: i.name, price: i.price, quantity: 1 })),
        totalPrice: cart.reduce((sum, item) => sum + item.price, 0),
        shippingAddress: currentUser.address 
    });
    await newOrder.save();
    cart = []; 
    res.redirect('/my-orders');
});

app.get('/my-orders', async (req, res) => {
    const orders = await Order.find({ customerName: currentUser.name }).sort({ createdAt: -1 });
    res.render('user/my-orders', { user: currentUser, orders, cartCount: cart.length });
});

// ====================== ADMIN DASHBOARD ROUTES ======================

app.get('/admin/dashboard', async (req, res) => {
    if(!currentUser || !currentUser.isAdmin) return res.redirect('/login');
    const menu = await Product.find().sort({ createdAt: -1 });
    res.render('admin/dashboard', { menu, user: currentUser, cartCount: cart.length });
});

app.post('/admin/add-product', async (req, res) => {
    await new Product(req.body).save();
    res.redirect('/admin/dashboard');
});

app.get('/admin/edit-product/:id', async (req, res) => {
    const product = await Product.findById(req.params.id);
    res.render('admin/edit-product', { product, user: currentUser, cartCount: cart.length });
});

app.post('/admin/update-product/:id', async (req, res) => {
    await Product.findByIdAndUpdate(req.params.id, req.body);
    res.redirect('/admin/dashboard');
});

app.post('/admin/toggle-stock/:id', async (req, res) => {
    const product = await Product.findById(req.params.id);
    product.isAvailable = !product.isAvailable;
    await product.save();
    res.redirect('/admin/dashboard');
});

app.post('/admin/delete-product', async (req, res) => {
    await Product.findByIdAndDelete(req.body.productId);
    res.redirect('/admin/dashboard');
});

app.get('/admin/orders', async (req, res) => {
    const orders = await Order.find().sort({ createdAt: -1 });
    res.render('admin/orders', { orders, user: currentUser, cartCount: cart.length });
});

app.post('/admin/update-order', async (req, res) => {
    const { orderId, status } = req.body;
    const order = await Order.findOneAndUpdate({ orderId }, { status }, { new: true });
    io.emit('order-status-updated', { orderId, status, customer: order.customerName });
    res.json({ success: true });
});

app.get('/logout', (req, res) => {
    currentUser = null; cart = [];
    res.redirect('/');
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`🚀 CarHub Running: http://localhost:${PORT}`));