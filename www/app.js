const state = {
  connMode: 'wifi',
  isHost: false,
  currentUser: { name: 'Ye Linn Oo', id: '@yelinn-01' },
  profile: {
    cover: 'Default Hub Banner',
    avatar: 'YL',
    bio: ''
  },
  draft: null,
  activeChatPeerId: null,
  posts: [
    { id: 'p1', cat: 'news', delivery: 'app-data', title: 'Local Hub Ready', body: 'Welcome to Linn Social.', ref: '' },
    { id: 'p2', cat: 'feed', delivery: 'app-data', title: 'Shared Photo', body: 'Cached in app data.', ref: 'photo-01.jpg' },
    { id: 'p3', cat: 'shorts', delivery: 'stream', title: 'Song Clip', body: 'On-demand stream.', ref: 'stream://shorts/01.mp4' },
    { id: 'p4', cat: 'long', delivery: 'on-demand', title: 'Long Video', body: 'Stream or download on demand.', ref: 'ondemand://long/01.mp4' }
  ],
  peers: [
    { id: '@minkhant-01', name: 'Min Khant', online: true, status: 'none', blocked: false },
    { id: '@suhlaing-01', name: 'Su Hlaing', online: true, status: 'accepted', blocked: false },
    { id: '@kyawzin-01', name: 'Kyaw Zin', online: false, status: 'incoming', blocked: false }
  ],
  messages: { '@suhlaing-01': [{ id: 'm1', sender: '@suhlaing-01', text: 'Hi!' }] }
};

const slugify = (raw) => raw.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim().replace(/\s+/g, '') || 'user';

function makeId(name) {
  const base = slugify(name);
  const taken = new Set([...state.peers.map(p => p.id), state.currentUser.id]);
  let n = 1;
  while (taken.has(`@${base}-${String(n).padStart(2, '0')}`)) n++;
  return `@${base}-${String(n).padStart(2, '0')}`;
}

function renderHeader() {
  const online = state.peers.filter(p => p.online && !p.blocked).length + 1;
  document.getElementById('liveCount').textContent = `● ${online} Online`;
  document.getElementById('roleBadge').textContent = state.isHost ? 'HOST' : 'Public';
  document.getElementById('connBadge').textContent = state.connMode === 'hotspot' ? 'Hotspot (Host)' : 'Wi-Fi';
  document.getElementById('myIdDisplay').textContent = `Profile: ${state.currentUser.name} (${state.currentUser.id})`;
  document.getElementById('hostStudio').classList.toggle('hidden', !state.isHost);
}

function renderProfile() {
  document.getElementById('coverPreview').textContent = `Cover: ${state.profile.cover || 'Default Hub Banner'}`;
  document.getElementById('avatarBox').textContent = (state.profile.avatar || 'YL').slice(0, 3).toUpperCase();
  document.getElementById('pName').textContent = state.currentUser.name;
  document.getElementById('pId').textContent = state.currentUser.id;
  document.getElementById('bioDisplay').textContent = state.profile.bio || 'No bio yet.';
}

function renderTabs() {
  const byCat = (c) => state.posts.filter(p => p.cat === c);
  document.getElementById('homeFeedList').innerHTML = [...byCat('news'), ...byCat('feed')].map(p =>
    `<div class="card"><span class="badge">${p.cat.toUpperCase()} • ${p.delivery}</span><div><strong>${p.title}</strong></div><div class="muted">${p.body}</div></div>`
  ).join('') || '<div class="muted">Empty</div>';
  document.getElementById('shortsList').innerHTML = byCat('shorts').map(p =>
    `<div class="card"><span class="badge">STREAM</span><div><strong>${p.title}</strong></div><div class="muted">${p.body}</div><button onclick="alert('Stream: ${p.ref}')">▶ Stream</button></div>`
  ).join('') || '<div class="muted">Empty</div>';
  document.getElementById('longList').innerHTML = byCat('long').map(p =>
    `<div class="card"><span class="badge">ON-DEMAND</span><div><strong>${p.title}</strong></div><div class="muted">${p.body}</div><div class="row" style="margin-top:6px;"><button onclick="alert('Stream: ${p.ref}')">▶ Stream</button><button onclick="alert('Download: ${p.ref}')">⬇ Download</button></div></div>`
  ).join('') || '<div class="muted">Empty</div>';
}

function renderMessenger() {
  document.getElementById('peerList').innerHTML = state.peers.map(peer => {
    let act = '';
    if (peer.blocked) act = `<button onclick="unblockPeer('${peer.id}')">Unblock</button>`;
    else {
      if (peer.status === 'none') act += `<button class="primary" onclick="sendReq('${peer.id}')">Request</button>`;
      if (peer.status === 'outgoing') act += `<span class="pill">Sent</span>`;
      if (peer.status === 'incoming') act += `<button class="ok" onclick="accReq('${peer.id}')">Accept</button>`;
      if (peer.status === 'accepted') act += `<button class="primary" onclick="openChat('${peer.id}')">Chat</button>`;
      act += `<button class="danger" onclick="delPeer('${peer.id}')">Delete</button><button onclick="blkPeer('${peer.id}')">Block</button>`;
    }
    return `<div class="card"><div class="row" style="justify-content:space-between;"><div><strong>${peer.name}</strong> <span class="muted">${peer.id}</span> <span class="pill">${peer.blocked ? 'Blocked' : (peer.online ? '● Live' : 'Offline')}</span></div><div class="row">${act}</div></div></div>`;
  }).join('');

  const box = document.getElementById('chatBox');
  const peer = state.peers.find(p => p.id === state.activeChatPeerId);
  if (!peer || peer.blocked || peer.status !== 'accepted') return box.classList.add('hidden');
  box.classList.remove('hidden');
  document.getElementById('chatHeader').textContent = `Chat — ${peer.name} (${peer.id})`;
  document.getElementById('chatMessages').innerHTML = (state.messages[peer.id] || []).map(m =>
    `<div class="card" style="margin:0;"><div class="muted">${m.sender === state.currentUser.id ? 'Me' : peer.name}</div><div>${m.text}</div></div>`
  ).join('');
}

const sendReq = (id) => { const p = state.peers.find(x => x.id === id); if (p && !p.blocked) { p.status = 'outgoing'; renderMessenger(); } };
const accReq = (id) => { const p = state.peers.find(x => x.id === id); if (p && !p.blocked) { p.status = 'accepted'; renderMessenger(); } };
const delPeer = (id) => { state.peers = state.peers.filter(x => x.id !== id); delete state.messages[id]; if (state.activeChatPeerId === id) state.activeChatPeerId = null; renderMessenger(); };
const blkPeer = (id) => { const p = state.peers.find(x => x.id === id); if (p) { p.blocked = true; p.status = 'none'; if (state.activeChatPeerId === id) state.activeChatPeerId = null; renderHeader(); renderMessenger(); } };
const unblockPeer = (id) => { const p = state.peers.find(x => x.id === id); if (p) { p.blocked = false; renderHeader(); renderMessenger(); } };
const openChat = (id) => { state.activeChatPeerId = id; renderMessenger(); };

document.getElementById('toggleRoleBtn').onclick = () => document.getElementById('setupPanel').classList.toggle('hidden');
document.getElementById('connMode').onchange = (e) => { state.connMode = e.target.value; if (state.connMode === 'hotspot') state.isHost = true; renderHeader(); };
document.getElementById('claimHostBtn').onclick = () => { state.isHost = !state.isHost; renderHeader(); };

document.getElementById('saveProfileBtn').onclick = () => {
  const clean = document.getElementById('englishNameInput').value.replace(/[^A-Za-z0-9\s]/g, '').trim();
  if (!clean) return alert('Enter English name (A-Z, 0-9).');
  state.currentUser.name = clean;
  state.currentUser.id = makeId(clean);
  renderHeader();
  renderProfile();
};

document.getElementById('saveProfileCardBtn').onclick = () => {
  const cov = document.getElementById('coverInput').value.trim();
  const ava = document.getElementById('avatarInput').value.trim();
  const bio = document.getElementById('bioInput').value.trim();
  if (cov) state.profile.cover = cov;
  if (ava) state.profile.avatar = ava;
  state.profile.bio = bio;
  renderProfile();
};

document.getElementById('openPreReviewBtn').onclick = () => {
  if (!document.getElementById('hostPrivacyCheck').checked) return alert('Check privacy confirmation first.');
  const cat = document.getElementById('hostCategory').value;
  const title = document.getElementById('hostTitleInput').value.trim() || 'Untitled';
  const body = document.getElementById('hostBodyInput').value.trim();
  const ref = document.getElementById('hostMediaRefInput').value.trim();
  state.draft = { cat, delivery: (cat === 'news' || cat === 'feed') ? 'app-data' : 'on-demand', title, body, ref };
  document.getElementById('editTitleInput').value = title;
  document.getElementById('editBodyInput').value = body;
  document.getElementById('preReviewSummary').textContent = `${cat} | ${state.draft.delivery} | ${ref || 'None'}`;
  document.getElementById('preReviewBox').classList.remove('hidden');
};

document.getElementById('publishConfirmedBtn').onclick = () => {
  if (!state.draft) return;
  state.posts.unshift({
    id: 'p_' + Date.now(),
    ...state.draft,
    title: document.getElementById('editTitleInput').value.trim() || state.draft.title,
    body: document.getElementById('editBodyInput').value.trim()
  });
  state.draft = null;
  document.getElementById('preReviewBox').classList.add('hidden');
  ['hostTitleInput', 'hostBodyInput', 'hostMediaRefInput'].forEach(id => document.getElementById(id).value = '');
  document.getElementById('hostPrivacyCheck').checked = false;
  renderTabs();
};

document.getElementById('cancelPreReviewBtn').onclick = () => {
  state.draft = null;
  document.getElementById('preReviewBox').classList.add('hidden');
};

document.getElementById('sendMsgBtn').onclick = () => {
  const inp = document.getElementById('chatInput');
  const text = inp.value.trim();
  if (!state.activeChatPeerId || !text) return;
  state.messages[state.activeChatPeerId] = state.messages[state.activeChatPeerId] || [];
  state.messages[state.activeChatPeerId].push({ id: 'm_' + Date.now(), sender: state.currentUser.id, text });
  inp.value = '';
  renderMessenger();
};

document.querySelectorAll('.nav button').forEach(btn => btn.onclick = () => {
  document.querySelectorAll('.nav button').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  document.querySelectorAll('.tab-view').forEach(v => v.classList.add('hidden'));
  document.getElementById('tab-' + btn.dataset.tab).classList.remove('hidden');
});


state.currentUser.id = makeId(state.currentUser.name);
renderHeader();
renderProfile();
renderTabs();
renderMessenger();
