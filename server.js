const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const multer = require('multer');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Upload တင်မယ့် ဖိုင်တွေ သိမ်းမယ့် Folder
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);
app.use('/uploads', express.static(uploadDir));

// ဖိုင်နာမည် မပျက်အောင် သိမ်းဆည်းခြင်း
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const uniqueName = Date.now() + '-' + Buffer.from(file.originalname, 'latin1').toString('utf8');
    cb(null, uniqueName);
  }
});
const upload = multer({ storage });

// Local Database (JSON ဖိုင်ဖြင့် သိမ်းထားမည် - စက်ပိတ်သွားလည်း မပျက်ပါ)
const DB_FILE = path.join(__dirname, 'data.json');
let db = { users: [], posts: [], messages: [] };
if (fs.existsSync(DB_FILE)) {
  db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
}
function saveDB() {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

// လက်ရှိ Online ဖြစ်နေသူများကို မှတ်ထားရန်
const onlineUsers = new Map(); // socket.id -> username

// 1. Account Register / Login API
app.post('/api/auth', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'နာမည်နှင့် Password ထည့်ပါ' });

  let user = db.users.find(u => u.username.toLowerCase() === username.toLowerCase());
  if (user) {
    if (user.password !== password) {
      return res.status(401).json({ error: 'Password မှားနေပါသည်' });
    }
  } else {
    user = { username, password, createdAt: Date.now() };
    db.users.push(user);
    saveDB();
  }
  res.json({ success: true, username: user.username });
});

// 2. Post & File Upload API
app.post('/api/posts', upload.array('files', 10), (req, res) => {
  const { author, text } = req.body;
  const files = (req.files || []).map(f => ({
    originalName: Buffer.from(f.originalname, 'latin1').toString('utf8'),
    url: '/uploads/' + f.filename,
    size: (f.size / (1024 * 1024)).toFixed(2) + ' MB',
    mimetype: f.mimetype
  }));

  const newPost = {
    id: Date.now(),
    author,
    text: text || '',
    files,
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  };

  db.posts.unshift(newPost);
  saveDB();
  io.emit('new_post', newPost);
  res.json({ success: true, post: newPost });
});

// 3. Real-time Socket (Online Status + Messenger Chat)
io.on('connection', (socket) => {
  socket.on('user_online', (username) => {
    onlineUsers.set(socket.id, username);
    broadcastUsers();
  });

  socket.on('send_message', (data) => {
    const msg = {
      id: Date.now(),
      sender: data.sender,
      text: data.text,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    db.messages.push(msg);
    if (db.messages.length > 200) db.messages.shift();
    saveDB();
    io.emit('receive_message', msg);
  });

  socket.on('disconnect', () => {
    onlineUsers.delete(socket.id);
    broadcastUsers();
  });

  socket.emit('init_data', {
    posts: db.posts,
    messages: db.messages
  });
  broadcastUsers();
});

function broadcastUsers() {
  const activeSet = new Set(onlineUsers.values());
  const userStatuses = db.users.map(u => ({
    username: u.username,
    online: activeSet.has(u.username)
  }));
  io.emit('users_update', userStatuses);
}

const PORT = 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`=========================================`);
  console.log(`Ray Linn Server စတင်နေပါပြီ! Port: ${PORT}`);
  console.log(`=========================================`);
});
