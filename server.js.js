const express = require('express');
const path = require('path');
const session = require('express-session');
const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// লাইভ সার্ভারের জন্য সেশন কনফিগারেশন
app.use(session({
    secret: 'mikrotik-web-secure-key-2026',
    resave: false,
    saveUninitialized: true,
    cookie: { maxAge: 24 * 60 * 60 * 1000 } // ২৪ ঘণ্টা সেশন ভ্যালিডিটি
}));

let userRequests = []; 
const ADMIN_PASSWORD = "admin1234"; // 🔑 অ্যাডমিন ড্যাশবোর্ডের পাসওয়ার্ড

// --- ইউজারের এন্ডপয়েন্টসমূহ ---

// ইউজার লগইন পেজ (মূল ইন্টারফেস)
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html')); 
});

// ইউজার ডেটা সাবমিশন API
app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    let existingUser = userRequests.find(u => u.username === username);
    if (!existingUser) {
        userRequests.push({ username, password, status: 'pending' });
    } else {
        existingUser.password = password; 
        existingUser.status = 'pending';
    }
    res.json({ success: true });
});

// ইউজার স্ট্যাটাস চেক API
app.get('/api/check-status', (req, res) => {
    const username = req.query.username;
    const user = userRequests.find(u => u.username === username);
    res.json({ status: user ? user.status : 'not_found' });
});

// ২য় পেজ (অ্যাডমিন অনুমোদনের পর)
app.get('/dashboard', (req, res) => {
    res.send(`
        <div style="text-align:center; margin-top:100px; font-family:Arial, sans-serif;">
            <h1 style="color:#10b981;">✓ Access Granted!</h1>
            <p style="font-size:18px; color:#333;">Welcome to the RouterOS Dashboard. Admin has approved your session.</p>
        </div>
    `);
});

// --- অ্যাডমিন প্যানেল এন্ডপয়েন্টসমূহ ---

// অ্যাডমিন সিকিউর লগইন ফর্ম
app.get('/admin/login', (req, res) => {
    res.send(`
        <div style="max-width:350px; margin:100px auto; padding:30px; border:1px solid #ccc; font-family:Arial, sans-serif; text-align:center; box-shadow: 0 4px 10px rgba(0,0,0,0.1); border-radius:8px; background:#fff;">
            <h2 style="color:#8a1f1f; margin-bottom:15px; font-style:italic;">Admin Secure Login</h2>
            <form action="/admin/login" method="POST">
                <input type="password" name="admin_pass" placeholder="Enter Admin Password" style="width:100%; padding:10px; margin-bottom:15px; border:1px solid #aaa; box-sizing:border-box; border-radius:4px;" required><br>
                <button type="submit" style="padding:10px 20px; background:#3b82f6; color:white; border:none; cursor:pointer; font-weight:bold; width:100%; border-radius:4px;">Login to Dashboard</button>
            </form>
            ${req.query.error ? '<p style="color:red; font-size:14px; margin-top:10px;">Incorrect Password!</p>' : ''}
        </div>
    `);
});

// অ্যাডমিন পাসওয়ার্ড ভেরিফিকেশন
app.post('/admin/login', (req, res) => {
    const { admin_pass } = req.body;
    if (admin_pass === ADMIN_PASSWORD) {
        req.session.isAdmin = true;
        res.redirect('/admin');
    } else {
        res.redirect('/admin/login?error=true');
    }
});

// মূল অ্যাডমিন ড্যাশবোর্ড পেজ
app.get('/admin', (req, res) => {
    if (req.session.isAdmin) {
        res.sendFile(path.join(__dirname, 'admin.html'));
    } else {
        res.redirect('/admin/login');
    }
});

// অ্যাডমিন ডেটা রিট্রিভ API
app.get('/api/requests', (req, res) => {
    if (req.session.isAdmin) {
        res.json(userRequests);
    } else {
        res.status(403).json({ error: "Unauthorized" });
    }
});

// অ্যাডমিন অনুমোদন অ্যাকশন API
app.post('/api/approve', (req, res) => {
    if (!req.session.isAdmin) return res.status(403).json({ error: "Unauthorized" });
    
    const { username } = req.body;
    const user = userRequests.find(u => u.username === username);
    if (user) {
        user.status = 'approved';
        res.json({ success: true });
    } else {
        res.json({ success: false });
    }
});

// 🌐 ওয়েব হোস্টিং ফ্রেন্ডলি পোর্ট সেটআপ
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`🚀 Server is live on port ${PORT}`);
});
