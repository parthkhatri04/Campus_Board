/* =====================================================================
   SITE MAP: WHERE EACH PAGE IS IN THIS FILE  (Ctrl+F the function name)
   =====================================================================
   This site is a SINGLE-PAGE APP. index.html is only an empty shell
   (<div id="app">). This file draws every page inside it, depending on
   the address after the # in the browser's address bar.

   PAGE                     ADDRESS                             FUNCTION
   ---------------------------------------------------------------------
   Login                    (shown first, before sign in)       loginView()
   Home (4 + 1 tiles)       #/home                              homeView()
   Lost and found           #/lost      #/lost/post             lostView()
   Mess                     #/mess  #/mess/feedback
                            #/mess/complaints                   messView()
   Academic doubts          #/doubts    #/doubts/ask            doubtsView()
   Events                   #/events    #/events/all            eventsView()
   Hostel complaints        #/hostel    #/hostel/file           hostelView()
   Clubs                    #/clubs  #/clubs/non-technical      clubsView()
   One club (+ its pages)   #/clubs/club/<name>/<news|gallery|members|sports>   clubPage()
   Club head (staff)        opens straight on their own club     clubPage()
   Teacher page (staff)     shown after teacher login           teacherView()
   Mess committee (staff)   shown after mess staff login        messView()

   OTHER IMPORTANT PARTS
   - render()   : the ROUTER, decides which page function above to run
   - ACT{}      : what each button click does
   - FORMS{}    : what happens when a form is submitted
   - SEC{}      : titles, descriptions and tabs of each section
   - seed()     : the sample data shown when the site is first opened
   - api()      : talks to the backend server (login, hostel, mess (menu, feedback, complaints), doubts and events use it)
   ===================================================================== */
(function(){
'use strict';

/* ---------- helpers ---------- */
const $ = (s, el=document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Math.random().toString(36).slice(2, 9);
const DAY = 864e5, KEY = 'campusboard-v1';
const DAYS = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const DAYFULL = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const todayIdx = (new Date().getDay() + 6) % 7;
const d0 = new Date(); d0.setHours(0,0,0,0);
const iso = d => { const z = new Date(d.getTime() - d.getTimezoneOffset()*6e4); return z.toISOString().slice(0,10); };
const fmtDate = ts => new Date(ts).toLocaleDateString('en-IN', {day:'numeric', month:'short'});
const skel = () => '<div class="skel" role="status" aria-label="Loading"><i></i><i></i><i></i></div>';
const plural = (n, w) => n + ' ' + (n === 1 ? w : (/[^aeiou]y$/i.test(w) ? w.slice(0, -1) + 'ies' : w + 's'));
function ago(ts){
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return plural(m, 'minute') + ' ago';
  const h = Math.round(m / 60);
  if (h < 24) return plural(h, 'hour') + ' ago';
  return plural(Math.round(h / 24), 'day') + ' ago';
}
const svg = p => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const ICON = {
  lost: svg('<circle cx="11" cy="11" r="6.5"/><path d="M20.5 20.5l-4.7-4.7"/>'),
  mess: svg('<path d="M7 3v7.5M4 3v4.5a3 3 0 0 0 6 0V3M7 10.5V21"/><path d="M17 21V3c-2.6 1.6-3.6 4.2-3.6 7.2V13H17"/>'),
  doubts: svg('<circle cx="12" cy="12" r="9"/><path d="M9.3 9.4a2.7 2.7 0 1 1 3.9 2.4c-.8.4-1.2 1-1.2 1.9"/><path d="M12 17.2h.01"/>'),
  events: svg('<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
  hostel: svg('<path d="M3 20.5V9.5L12 4l9 5.5v11"/><path d="M9 20.5v-6h6v6M2.5 20.5h19"/>'),
  clubs: svg('<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19.5c.4-3.3 2.7-5.2 5.5-5.2s5.1 1.9 5.5 5.2"/><circle cx="17" cy="9.5" r="2.4"/><path d="M16 14.4c2.6-.2 4.5 1.4 4.9 4.2"/>'),
  back: svg('<path d="M15 5l-7 7 7 7"/>')
};
const SITE = 'IIIT Naya Raipur Campus Board';
const logo = cls => `<img class="logo ${cls}" src="logo.png" alt="IIIT Naya Raipur logo">`;

/* ---------- data ---------- */
const MEALS = [['Breakfast','7:30 to 9:00 am'],['Lunch','12:30 to 2:30 pm'],['Snacks','5:00 to 6:00 pm'],['Dinner','7:30 to 9:30 pm']];
const MENU = {
  Mon:{Breakfast:['Poha','Boiled egg or banana','Tea and milk'],Lunch:['Steamed rice','Dal tadka','Aloo gobi','Roti and salad'],Snacks:['Samosa','Chai'],Dinner:['Jeera rice','Paneer butter masala','Roti','Gulab jamun']},
  Tue:{Breakfast:['Idli and sambar','Coconut chutney','Tea and milk'],Lunch:['Steamed rice','Rajma','Bhindi fry','Roti and curd'],Snacks:['Veg sandwich','Chai'],Dinner:['Veg pulao','Raita','Chicken curry or paneer bhurji','Roti']},
  Wed:{Breakfast:['Aloo paratha','Curd and pickle','Tea and milk'],Lunch:['Steamed rice','Chana dal','Mix veg','Roti and salad'],Snacks:['Bread pakora','Chai'],Dinner:['Fried rice','Veg manchurian','Roti','Fruit custard']},
  Thu:{Breakfast:['Upma','Boiled egg or banana','Tea and milk'],Lunch:['Steamed rice','Kadhi','Aloo jeera','Roti and papad'],Snacks:['Biscuits','Masala chai'],Dinner:['Jeera rice','Dal makhani','Mushroom masala','Roti']},
  Fri:{Breakfast:['Chole bhature','Tea and milk'],Lunch:['Veg biryani','Boondi raita','Salad','Papad'],Snacks:['Maggi','Chai'],Dinner:['Steamed rice','Egg curry or palak paneer','Roti','Kheer']},
  Sat:{Breakfast:['Masala dosa','Sambar and chutney','Tea and milk'],Lunch:['Steamed rice','Sambar','Cabbage poriyal','Roti and curd'],Snacks:['Pav bhaji','Chai'],Dinner:['Pulao','Malai kofta','Roti','Ice cream']},
  Sun:{Breakfast:['Puri sabzi','Halwa','Tea and milk'],Lunch:['Special thali','Paneer curry','Dal fry','Jeera rice and roti'],Snacks:['Kachori','Chai'],Dinner:['Steamed rice','Dal tadka','Aloo matar','Roti and jalebi']}
};
const SUBJECTS = ['Mathematics','Physics','Programming','Electronics','Other'];
const CATS = ['Food quality','Hygiene','Quantity','Timing','Other'];
const EVCATS = ['All','Tech','Cultural','Sports','Academic','Social'];
const CLUB_POS = ['Head','Co-head','Core member','Member'];
const YEARS = ['','1st year','2nd year','3rd year','4th year'];
const HCATS = ['Water and plumbing','Electricity','Cleaning','Internet and Wi-Fi','Furniture and repairs','Security','Other'];
/* Hostel complaints now come from the SERVER, so there is no sample data here any more. */
function hostelSeed(){ return []; }
function seed(){
  const n = Date.now();
  return {
    user:null,
    lost:[],   /* lost and found now comes from the SERVER */
    complaints:[],   /* mess complaints now come from the SERVER */
    doubts:[],   /* doubts now come from the SERVER */
    remind:{},
    hostel: hostelSeed(),
    menu: JSON.parse(JSON.stringify(MENU))
  };
}
function load(){ try{ const r = localStorage.getItem(KEY); if (r) return JSON.parse(r); }catch(e){} return seed(); }
function save(){ try{ localStorage.setItem(KEY, JSON.stringify(S)); }catch(e){} }
let S = load(); S.lost = [];   /* drop the old browser-only posts; the server is the source now */
S.menu = JSON.parse(JSON.stringify(MENU));   /* the default menu; the real menu is loaded from the server */
if (!S.hostel) S.hostel = hostelSeed();
if (S.user && !S.user.role) S.user.role = 'student';
S.complaints = [];   /* mess complaints are always loaded fresh from the server */
S.doubts = [];       /* so are doubts */
S.feedbackInfo = {count:0, avg:null, recent:[]};   /* and mess feedback */
S.events = [];       /* and events */
S.clubs = [];        /* and clubs */
if (S.user && !S.user.token) S.user = null;   /* old prototype sign-in has no server token: ask to sign in again */
const ui = {postType:'lost', lostF:'all', lostQ:'', day:todayIdx, rating:0, dSub:'All', dUnsolved:false, open:null, evCat:'All', evTab:'upcoming', lostLoaded:false, lostErr:'', img:{lost:null, doubt:null}, loginMode:'student', staffRole:'teacher', editingMeal:null, hostelF:'all', hostelLoaded:false, hostelErr:'', complaintsLoaded:false, complaintsErr:'', doubtsLoaded:false, doubtsErr:'', feedbackLoaded:false, feedbackErr:'', eventsLoaded:false, eventsErr:'', evArg:'', clubsLoaded:false, clubsErr:'', clubKind:'technical', club:{slug:'', data:null, loaded:false, err:'', section:''}, clubEdit:null};
ui.img.club = null;

/* ---------- BACKEND CONNECTION ----------
   api('/hostel') calls the server at /api/hostel and returns the answer (or throws an Error with a
   message you can show). The login token is sent automatically.
   If you open the site from Live Server or a file, it still talks to http://localhost:3000. */
const API_BASE = (location.protocol === 'file:' || (location.hostname === 'localhost' && location.port !== '3000')) ? 'http://localhost:3000' : '';
async function api(path, opt = {}){
  const headers = {'Content-Type':'application/json'};
  if (S.user && S.user.token) headers.Authorization = 'Bearer ' + S.user.token;
  let res;
  try { res = await fetch(API_BASE + '/api' + path, {method: opt.method || 'GET', headers, body: opt.body ? JSON.stringify(opt.body) : undefined}); }
  catch(e){ throw new Error('Cannot reach the server. Start it with: node server.js'); }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && S.user){ S.user = null; S.hostel = []; save(); location.hash = '#/login'; render(); throw new Error(data.error || 'Please sign in again'); }
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}

/* ---------- toast ---------- */
let tt;
function toast(m){ const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 2600); }

/* ---------- layout ---------- */
/* SECTION INFO: title, description and tab names shown at the top of each section page. */
const SEC = {
  lost:{title:'Lost and found', desc:'Lost something or found something? Post it so the right person sees it.', tabs:[['browse','Browse posts'],['post','Post an item']]},
  mess:{title:'Mess', desc:'Check the menu, rate your meal and follow the status of your complaints.', tabs:[['menu','Food menu'],['feedback','Food feedback'],['complaints','Complaints']]},
  doubts:{title:'Academic doubts', desc:'Ask a question, or help someone with theirs.', tabs:[['list','All doubts'],['ask','Ask a doubt']]},
  events:{title:'Event announcements', desc:'Every event and notice on campus, soonest first.', tabs:[['upcoming','Upcoming'],['all','All notices']]},
  clubs:{title:'Clubs', desc:'Announcements, photos and members of every club on campus.', tabs:[['technical','Technical clubs'],['non-technical','Non-technical clubs']]},
  hostel:{title:'Hostel complaints', desc:'Something broken or not working in the hostel? Report it and follow its status.', tabs:[['list','All complaints'],['file','File a complaint']]}
};
function homeHref(){ return S.user.role === 'clubhead' ? '#/clubs/club/' + S.user.club : S.user.role === 'mess' ? '#/mess' : S.user.role === 'teacher' ? '#/teacher' : S.user.role === 'warden' ? '#/hostel' : '#/home'; }
function whoLabel(){
  const n = S.user.name || S.user.id;
  if (S.user.role === 'teacher') return `${n} — ${S.user.subject} teacher`;
  if (S.user.role === 'mess') return `${n} — Mess committee`;
  if (S.user.role === 'warden') return `${n} — Hostel warden`;
  if (S.user.role === 'clubhead') return `${n} — ${S.user.clubName || S.user.club} club head`;
  return `${n} (${S.user.id})`;
}
function shell(inner){
  return `<header class="wrap top"><a class="brand" href="${homeHref()}">${logo('')}<span>${SITE}</span></a>
    <div class="who"><span>Signed in as ${esc(whoLabel())}</span><button class="btn ghost small" data-act="logout">Log out</button></div></header>${inner}`;
}
/* The "Back" link at the top of a section page: students go home, teachers go back to their doubts page. */
function backLink(){
  if (S.user.role === 'student') return `<a class="back" href="#/home">${ICON.back}Back to home</a>`;
  if (S.user.role === 'teacher') return `<a class="back" href="#/teacher">${ICON.back}Back to doubts</a>`;
  return '';
}
function secPage(key, active, body){
  const m = SEC[key];
  const tabs = key === 'hostel' && S.user.role === 'warden' ? m.tabs.slice(0,1)   /* warden cannot file complaints */
    : key === 'events' && canEditEvents() ? [...m.tabs, ['new','Post an event']]    /* teachers and 2nd year+ students can post events */
    : m.tabs;
  const staffDesc = key === 'mess' && S.user.role === 'mess' ? 'Manage the weekly menu, and respond to feedback and complaints.' : m.desc;
  return shell(`<div class="sechead" data-s="${key}"><div class="wrap">
    ${backLink()}
    <h1>${m.title}</h1><p>${staffDesc}</p>
    <nav class="tabs" aria-label="${m.title} options">${tabs.map(([k,l],i) => `<a href="#/${key}${i ? '/' + k : ''}"${k === active ? ' aria-current="page"' : ''}>${l}</a>`).join('')}</nav>
  </div></div><main class="wrap body" data-s="${key}">${body}</main>`);
}
const empty = (h, p, href, label) => `<div class="empty"><h3>${h}</h3><p>${p}</p>${href ? `<a class="btn accent small" href="${href}">${label}</a>` : ''}</div>`;
const pressed = b => b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));

/* ---------- login ---------- */
function signinCard(){
  const mode = ui.loginMode, staff = mode === 'staff', reg = mode === 'register';
  const role = ui.staffRole;
  const intro = staff ? 'For teachers, the mess committee, the hostel warden and club heads.' : reg ? 'Create your student account. You only do this once.' : 'Use your student ID and password.';
  return `<h2>${reg ? 'Create account' : 'Sign in'}</h2><p class="soft" style="margin-bottom:18px">${intro}</p>
      <div data-form="login">
        <div class="seg" role="group" aria-label="Sign in as" style="margin-bottom:18px">
          <button type="button" data-act="loginMode" data-v="student" aria-pressed="${mode === 'student'}">Student</button>
          <button type="button" data-act="loginMode" data-v="register" aria-pressed="${reg}">New student</button>
          <button type="button" data-act="loginMode" data-v="staff" aria-pressed="${staff}">Staff</button>
        </div>
        ${staff ? `
        <div class="seg" role="group" aria-label="Staff role" style="margin-bottom:18px">
          <button type="button" data-act="staffRole" data-v="teacher" aria-pressed="${role === 'teacher'}">Teacher</button>
          <button type="button" data-act="staffRole" data-v="mess" aria-pressed="${role === 'mess'}">Mess committee</button>
          <button type="button" data-act="staffRole" data-v="warden" aria-pressed="${role === 'warden'}">Warden</button>
          <button type="button" data-act="staffRole" data-v="clubhead" aria-pressed="${role === 'clubhead'}">Club head</button>
        </div>
        <label class="f"><span>Username</span><input type="text" name="id" required autocomplete="username" placeholder="${role === 'clubhead' ? 'e.g. tsoc' : 'e.g. warden'}"></label>
        <label class="f"><span>Password</span><input type="password" name="pw" required autocomplete="current-password"></label>
        ` : reg ? `
        <label class="f"><span>Student ID</span><input type="text" name="id" required maxlength="20" autocomplete="username" placeholder="e.g. 25BEC001"></label>
        <label class="f"><span>Full name</span><input type="text" name="name" required maxlength="60" autocomplete="name" placeholder="e.g. Parth"></label>
        <label class="f"><span>Year of study (B.Tech)</span><select name="year" required><option value="">Choose your year</option><option value="1">1st year</option><option value="2">2nd year</option><option value="3">3rd year</option><option value="4">4th year</option></select></label>
        <label class="f"><span>Password (at least 6 characters)</span><input type="password" name="pw" required minlength="6" autocomplete="new-password"></label>
        ` : `
        <label class="f"><span>Student ID</span><input type="text" name="id" required autocomplete="username" placeholder="e.g. 25BEC001"></label>
        <label class="f"><span>Password</span><input type="password" name="pw" required autocomplete="current-password"></label>
        `}
        <button type="button" class="btn" data-submit>${reg ? 'Create account' : 'Sign in'}</button>
      </div>
      <p class="fine">${staff ? 'Staff accounts are created by the admin.' : 'Your account is saved on the campus server.'}</p>`;
}
/* PAGE: LOGIN (shown first, before sign in). Student / Staff sign-in card is in signinCard() above. */
function loginView(){
  return `<div class="wrap login"><section>
    ${logo('xl')}
    <h1 class="hero">${SITE}</h1>
    <p class="lede">Lost a charger? Bad dal? Stuck on a proof? Sign in to post, ask and stay in the loop.</p>
    <div class="board" aria-hidden="true">
      <div class="note"><b>Found: steel bottle</b>Left on the library bench. Ask at Room 214.</div>
      <div class="note"><b>Dinner tonight</b>Paneer butter masala, roti and gulab jamun.</div>
      <div class="note"><b>Doubt: determinants</b>Why no inverse when it is zero? 2 replies.</div>
      <div class="note"><b>Open mic, Saturday</b>7 pm at the amphitheatre.</div>
    </div></section>
    <section class="card signin" id="signinCard">${signinCard()}</section></div>`;
}

/* ---------- home ---------- */
/* ---- events helpers ---- */
const parseISO = s => { const [y,m,d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
/* Teachers, and students from 2nd year onwards, can post and edit events (the server checks this too). */
function canEditEvents(){ return !!S.user && (S.user.role === 'teacher' || (S.user.role === 'student' && S.user.year >= 2)); }
function upcoming(){ return S.events.filter(e => e.date >= d0).sort((a,b) => a.date - b.date); }
function nextHTML(){
  return upcoming().slice(0,3).map(e => `<li><a href="#/events"><b>${e.date.toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short'})}</b><span>${esc(e.title)}</span></a></li>`).join('');
}
/* PAGE: HOME  ->  address #/home  (the 5 coloured tiles + 'Coming up' list) */
function homeView(){
  const stats = {
    lost: plural(S.lost.filter(p => !p.resolved).length, 'open post'),
    mess: plural(S.complaints.filter(c => c.status < 2).length, 'complaint') + ' in progress',
    doubts: plural(S.doubts.filter(d => !d.solved).length, 'unsolved doubt'),
    events: plural(upcoming().length, 'upcoming event'),
    hostel: plural(S.hostel.filter(c => c.status < 2).length, 'open complaint'),
    clubs: ui.clubsLoaded ? plural(S.clubs.filter(c => !c.parent).length, 'club') : 'Technical and non-technical'
  };
  const desc = {
    lost:'Post what you lost or found, and see what others have posted.',
    mess:'See the menu, rate your meal and track your complaints.',
    doubts:'Ask a question or help someone with theirs.',
    events:'Every event and notice on campus, in one list.',
    hostel:'Report hostel problems like water, power, Wi-Fi or cleaning.',
    clubs:'Announcements, photos and members of every technical and non-technical club.'
  };
  const links = {
    lost:[['#/lost','Browse posts'],['#/lost/post','Post an item']],
    mess:[['#/mess','Food menu'],['#/mess/feedback','Food feedback'],['#/mess/complaints','Complaints']],
    doubts:[['#/doubts','All doubts'],['#/doubts/ask','Ask a doubt']],
    events:[['#/events','Upcoming'],['#/events/all','All notices']],
    hostel:[['#/hostel','All complaints'],['#/hostel/file','File a complaint']],
    clubs:[['#/clubs','Technical'],['#/clubs/non-technical','Non-technical']]
  };
  const tile = k => `<article class="tile" data-s="${k}"><div class="ico">${ICON[k]}</div>
    <h2><a href="#/${k}">${SEC[k].title}</a></h2><p>${desc[k]}</p><p class="stat" id="stat-${k}">${stats[k]}</p>
    <div class="pills">${links[k].map(([h,l]) => `<a class="pill" href="${h}">${l}</a>`).join('')}</div></article>`;
  return shell(`<div class="wrap greet">${logo('xl')}<div><h1>${SITE}</h1><p class="soft">What do you need today?</p></div></div>
    <main class="wrap"><div class="tiles">${['lost','mess','doubts','events','hostel','clubs'].map(tile).join('')}</div>
    <section class="next"><h2>Coming up</h2><ul id="nextList">${nextHTML()}</ul></section></main>`);
}

/* ---------- lost and found ---------- */
function lostCard(p){
  const img = p.img ? `<img class="thumb" src="${p.img}" alt="Photo of ${esc(p.title)}">` : `<div class="thumb ph" aria-hidden="true">${ICON.lost}</div>`;
  return `<article class="card post${p.resolved ? ' done' : ''}">${img}
    <div><span class="badge ${p.type}">${p.type === 'lost' ? 'Lost' : 'Found'}</span> ${p.resolved ? '<span class="badge done">Returned</span>' : ''}</div>
    <h3>${esc(p.title)}</h3><p>${esc(p.desc)}</p>
    <div class="facts"><span>Where: ${esc(p.place)}</span><span>Date: ${esc(p.date)}</span><span>Contact: ${esc(p.contact)}</span></div>
    ${(p.mine && !p.resolved) || p.canDelete ? `<div>${p.mine && !p.resolved ? `<button class="btn ghost small" data-act="resolve" data-v="${p.id}">Mark as returned</button> ` : ''}${p.canDelete ? `<button class="btn ghost small" data-act="lostDelete" data-v="${p.id}">Delete</button>` : ''}</div>` : ''}</article>`;
}
function lostList(){
  if (ui.lostErr) return `<div class="empty"><h3>Could not load posts</h3><p>${esc(ui.lostErr)}</p><button type="button" class="btn accent small" data-act="lostReload">Try again</button></div>`;
  if (!ui.lostLoaded) return `${skel()}`;
  let l = S.lost.slice().sort((a,b) => b.ts - a.ts);
  if (ui.lostF !== 'all') l = l.filter(p => p.type === ui.lostF);
  const q = ui.lostQ.trim().toLowerCase();
  if (q) l = l.filter(p => (p.title + ' ' + p.desc + ' ' + p.place).toLowerCase().includes(q));
  return l.length ? l.map(lostCard).join('') : empty('No posts match', 'Try a different search, or post the item yourself so others can help.', '#/lost/post', 'Post an item');
}
/* Ask the server for the latest Lost and found posts, then redraw the list and the home tile. */
async function refreshLost(){
  if (!S.user || !['student','teacher'].includes(S.user.role)) return;
  try { S.lost = (await api('/lost')).map(p => ({...p, id:String(p.id)})); ui.lostErr = ''; ui.lostLoaded = true; }
  catch(e){ ui.lostErr = e.message; }
  const el = $('#lostList'); if (el) el.innerHTML = lostList();
  const st = $('#stat-lost'); if (st && ui.lostLoaded) st.textContent = plural(S.lost.filter(p => !p.resolved).length, 'open post');
}
/* PAGE: LOST AND FOUND  ->  #/lost (browse posts) and #/lost/post (post an item form) */
function lostView(tab){
  if (tab === 'post'){
    return secPage('lost','post',`<div class="card formcard" data-form="lost"><h2>Post an item</h2>
      <div class="seg" role="group" aria-label="Post type" style="margin-bottom:18px">
        <button type="button" data-act="postType" data-v="lost" aria-pressed="${ui.postType === 'lost'}">I lost something</button>
        <button type="button" data-act="postType" data-v="found" aria-pressed="${ui.postType === 'found'}">I found something</button></div>
      <label class="f"><span>Item name</span><input type="text" name="title" required maxlength="60" placeholder="e.g. Blue water bottle"></label>
      <label class="f"><span>Description</span><textarea name="desc" required maxlength="300" placeholder="Colour, brand, anything that helps someone recognise it"></textarea></label>
      <div class="two"><label class="f"><span>Where</span><input type="text" name="place" required maxlength="60" placeholder="e.g. Library, ground floor"></label>
      <label class="f"><span>Date</span><input type="date" name="date" required value="${iso(new Date())}"></label></div>
      <label class="f"><span>How to reach you</span><input type="text" name="contact" required maxlength="60" placeholder="Room number or phone"></label>
      <div class="f"><label for="img-lost"><span>Photo (optional)</span></label><input id="img-lost" type="file" accept="image/*" data-img="lost"><div id="preview-lost"></div></div>
      <button type="button" class="btn accent" data-submit>Post item</button></div>`);
  }
  const seg = [['all','All'],['lost','Lost'],['found','Found']].map(([v,l]) => `<button data-act="lostFilter" data-v="${v}" aria-pressed="${ui.lostF === v}">${l}</button>`).join('');
  return secPage('lost','browse',`<div class="toolbar"><div class="seg" role="group" aria-label="Filter posts">${seg}</div>
    <label class="sr" for="lostQ">Search posts</label><input type="text" id="lostQ" placeholder="Search posts" value="${esc(ui.lostQ)}"></div>
    <div class="grid" id="lostList">${lostList()}</div>`);
}

/* ---------- mess ---------- */
function menuBody(){
  const staff = S.user.role === 'mess';
  const m = S.menu[DAYS[ui.day]];
  return MEALS.map(([k,t]) => {
    if (staff && ui.editingMeal === k){
      return `<article class="card meal"><h3>${k}</h3><p class="soft">${t}</p>
        <textarea id="menuEdit-${k}" rows="5">${esc(m[k].join('\n'))}</textarea>
        <div style="display:flex;gap:8px;margin-top:10px">
          <button type="button" class="btn accent small" data-act="saveMenu" data-v="${k}">Save</button>
          <button type="button" class="btn ghost small" data-act="cancelMenu" data-v="${k}">Cancel</button>
        </div></article>`;
    }
    return `<article class="card meal"><h3>${k}</h3><p class="soft">${t}</p><ul>${m[k].map(i => `<li>${esc(i)}</li>`).join('')}</ul>
      ${staff ? `<button type="button" class="btn ghost small" data-act="editMenu" data-v="${k}" style="margin-top:10px">Edit</button>` : ''}</article>`;
  }).join('');
}
const stars = v => [1,2,3,4,5].map(i => `<button type="button" class="${i <= v ? 'on' : ''}" data-act="rate" data-v="${i}" aria-label="${plural(i,'star')}" aria-pressed="${i === v}">★</button>`).join('');
const starText = n => '★'.repeat(n) + '☆'.repeat(5 - n);
/* Merge the server's menu over the built-in default, so a missing meal never leaves a blank card. */
function mergeMenu(server){
  const m = JSON.parse(JSON.stringify(MENU));
  for (const d of DAYS) for (const [k] of MEALS)
    if (server && server[d] && Array.isArray(server[d][k]) && server[d][k].length) m[d][k] = server[d][k];
  return m;
}
/* Ask the server for the latest weekly menu and redraw it (unless the committee is in the middle of editing). */
async function refreshMenu(){
  if (!S.user) return;
  try { S.menu = mergeMenu(await api('/mess/menu')); } catch(e){ return; }
  if (!ui.editingMeal){ const el = $('#menuBody'); if (el) el.innerHTML = menuBody(); }
}
/* The "Recent feedback" box: loading / error / list. */
function feedbackPanel(){
  if (ui.feedbackErr) return `<h2>Recent feedback</h2><div class="empty"><h3>Could not load feedback</h3><p>${esc(ui.feedbackErr)}</p><button type="button" class="btn accent small" data-act="feedbackReload">Try again</button></div>`;
  if (!ui.feedbackLoaded) return `<h2>Recent feedback</h2>${skel()}`;
  const f = S.feedbackInfo;
  return `<h2>Recent feedback</h2>${f.avg ? `<p class="soft" style="margin-bottom:14px">Average rating ${f.avg} out of 5 from ${plural(f.count,'response')}</p>` : ''}
    <div class="stack">${f.recent.length ? f.recent.map(x => `<article class="card"><div><b>${esc(x.meal)}</b> <span class="rating" aria-label="${plural(x.rating,'star')}">${starText(x.rating)}</span></div><p>${esc(x.comment)}</p><p class="soft" style="font-size:14px">${ago(x.ts)}</p></article>`).join('') : empty('No feedback yet','Nothing has come in yet.')}</div>`;
}
async function refreshFeedback(){
  if (!S.user || !['student','mess'].includes(S.user.role)) return;
  try { S.feedbackInfo = await api('/mess/feedback'); ui.feedbackErr = ''; ui.feedbackLoaded = true; }
  catch(e){ ui.feedbackErr = e.message; }
  const el = $('#feedbackPanel'); if (el) el.innerHTML = feedbackPanel();
}
/* Which server data does each Mess tab need? */
function messRefresh(tab){ if (tab === 'complaints') refreshComplaints(); else if (tab === 'feedback') refreshFeedback(); else refreshMenu(); }
const STATUS_LABELS = ['Submitted','In review','Resolved'];
function complaintCard(c, staff){
  const controls = staff ? `<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px">
      ${STATUS_LABELS.map((l,i) => `<button type="button" class="btn ${i === c.status ? 'accent' : 'ghost'} small" data-act="setStatus" data-id="${c.id}" data-v="${i}">${l}</button>`).join('')}
    </div>
    <label class="f" style="margin-top:12px"><span>Reply to student</span><textarea id="reply-c-${c.id}" rows="2" placeholder="Let the student know what's being done">${esc(c.reply || '')}</textarea></label>
    <button type="button" class="btn accent small" data-act="saveReply" data-v="${c.id}">Save reply</button>`
    : (c.reply ? `<p class="reply-note"><b>Mess committee:</b> ${esc(c.reply)}</p>` : '');
  return `<article class="card"><div class="facts" style="margin-bottom:6px"><span class="chip">${esc(c.cat)}</span><span>${esc(c.ref)}</span><span>${ago(c.ts)}</span></div>
      <h3>${esc(c.title)}</h3><p style="margin-top:6px">${esc(c.desc)}</p>
      <ol class="steps" aria-label="Status: ${STATUS_LABELS[c.status]}">${STATUS_LABELS.map((l,i) => `<li class="${i <= c.status ? 'done' : ''}${i === c.status ? ' now' : ''}">${l}</li>`).join('')}</ol>
      ${controls}</article>`;
}
function complaintsListHTML(){
  if (ui.complaintsErr) return `<div class="empty"><h3>Could not load complaints</h3><p>${esc(ui.complaintsErr)}</p><button type="button" class="btn accent small" data-act="complaintsReload">Try again</button></div>`;
  if (!ui.complaintsLoaded) return `${skel()}`;
  const staff = S.user.role === 'mess';
  const list = S.complaints.slice().sort((a,b) => b.ts - a.ts).map(c => complaintCard(c, staff)).join('');
  return list || empty('No complaints yet','Anything filed will show up here with its status.');
}
function glanceText(){
  if (!ui.complaintsLoaded) return 'Loading...';
  return `${plural(S.complaints.filter(c => c.status < 2).length,'complaint')} still open, out of ${plural(S.complaints.length,'total complaint')}.`;
}
/* Ask the server for the latest mess complaints, then refresh the list, the "at a glance" text and the home tile. */
async function refreshComplaints(){
  if (!S.user || !['student','mess'].includes(S.user.role)) return;
  try { S.complaints = await api('/mess/complaints'); ui.complaintsErr = ''; ui.complaintsLoaded = true; }
  catch(e){ ui.complaintsErr = e.message; }
  const el = $('#complaintsList'); if (el) el.innerHTML = complaintsListHTML();
  const g = $('#complaintsGlance'); if (g) g.textContent = glanceText();
  const st = $('#stat-mess'); if (st && ui.complaintsLoaded) st.textContent = plural(S.complaints.filter(c => c.status < 2).length, 'complaint') + ' in progress';
}
/* Send a change (status / reply) for a mess complaint to the server, then reload the list. */
async function complaintPatch(id, body, msg){
  try { await api('/mess/complaints/' + id, {method:'PATCH', body}); await refreshComplaints(); toast(msg); }
  catch(e){ toast(e.message); }
}
/* PAGE: MESS  ->  #/mess (food menu), #/mess/feedback (rate meals), #/mess/complaints (mess complaints).
   The Mess Committee staff login also opens this page, with extra edit/manage options. */
function messView(tab){
  const staff = S.user.role === 'mess';
  if (tab === 'feedback'){
    const form = staff ? '' : `<div class="card" data-form="feedback"><h2>Rate a meal</h2>
      <label class="f"><span>Meal</span><select name="meal">${MEALS.map(([k]) => `<option>${k}</option>`).join('')}</select></label>
      <div class="f"><span id="rate-l">Your rating</span><div class="stars" id="stars" role="group" aria-labelledby="rate-l">${stars(ui.rating)}</div></div>
      <label class="f"><span>What was good or bad?</span><textarea name="comment" required maxlength="240" placeholder="Taste, quantity, temperature, anything"></textarea></label>
      <button type="button" class="btn accent" data-submit>Send feedback</button></div>`;
    const feedList = `<div id="feedbackPanel">${feedbackPanel()}</div>`;
    return secPage('mess','feedback', staff ? feedList : `<div class="split">${form}${feedList}</div>`);
  }
  if (tab === 'complaints'){
    const form = staff ? `<div><h2>At a glance</h2><p class="soft" id="complaintsGlance">${glanceText()}</p></div>`
      : `<div class="card" data-form="complaint"><h2>File a complaint</h2>
      <label class="f"><span>Category</span><select name="cat">${CATS.map(c => `<option>${c}</option>`).join('')}</select></label>
      <label class="f"><span>Short title</span><input type="text" name="title" required maxlength="80" placeholder="e.g. Rice was undercooked"></label>
      <label class="f"><span>Details</span><textarea name="desc" required maxlength="400" placeholder="What happened, which meal, and when"></textarea></label>
      <button type="button" class="btn accent" data-submit>File complaint</button></div>`;
    return secPage('mess','complaints',`<div class="split">${form}
      <div><h2>${staff ? 'All complaints' : 'Your complaints'}</h2><div class="stack" id="complaintsList">${complaintsListHTML()}</div></div></div>`);
  }
  const seg = DAYS.map((d,i) => `<button data-act="day" data-v="${i}" aria-pressed="${i === ui.day}">${d}${i === todayIdx ? ' (today)' : ''}</button>`).join('');
  return secPage('mess','menu',`<div class="seg scroll" role="group" aria-label="Choose a day">${seg}</div>
    <h2 id="menuTitle" style="margin-top:22px">${DAYFULL[ui.day]}</h2><div class="meals" id="menuBody">${menuBody()}</div>`);
}

/* ---------- doubts ---------- */
function doubtCard(d, canSolve){
  const open = ui.open === d.id;
  const allowSolve = canSolve === undefined ? d.mine : canSolve;
  const replies = open ? `<div class="replies">${d.replies.map(r => `<div class="reply"><b>${esc(r.mine ? 'You' : r.author)}</b><small>${ago(r.ts)}</small>${esc(r.text)}</div>`).join('') || '<p class="soft">No replies yet. Be the first to help.</p>'}
    <div class="reply-form" data-form="reply" data-id="${d.id}"><label class="f"><span class="sr">Your reply</span><textarea id="reply-${d.id}" name="text" required maxlength="500" placeholder="Write a reply"></textarea></label>
    <div style="display:flex;gap:10px;flex-wrap:wrap"><button type="button" class="btn accent small" data-submit>Post reply</button>${allowSolve && !d.solved ? `<button type="button" class="btn ghost small" data-act="solve" data-v="${d.id}">Mark as solved</button>` : ''}</div></div></div>` : '';
  return `<article class="card doubt"><div><span class="chip">${esc(d.subject)}</span> ${d.solved ? '<span class="badge solved">Solved</span>' : ''}</div>
    <h3>${esc(d.title)}</h3><p>${esc(d.desc)}</p>${d.img ? `<img class="preview" src="${d.img}" alt="Photo attached to the doubt">` : ''}
    <div class="foot"><span>Asked by ${esc(d.mine ? 'You' : d.author)}</span><span>${ago(d.ts)}</span>
    <button class="btn ghost small" data-act="toggleDoubt" data-v="${d.id}" aria-expanded="${open}">${open ? 'Hide replies' : plural(d.replies.length,'reply')}</button></div>${replies}</article>`;
}
/* Shows "Loading..." or an error box until the doubts have arrived from the server. Empty text = ready. */
function doubtState(){
  if (ui.doubtsErr) return `<div class="empty"><h3>Could not load doubts</h3><p>${esc(ui.doubtsErr)}</p><button type="button" class="btn accent small" data-act="doubtsReload">Try again</button></div>`;
  if (!ui.doubtsLoaded) return `${skel()}`;
  return '';
}
function doubtList(){
  const st = doubtState(); if (st) return st;
  let l = S.doubts.slice().sort((a,b) => b.ts - a.ts);
  if (ui.dSub !== 'All') l = l.filter(d => d.subject === ui.dSub);
  if (ui.dUnsolved) l = l.filter(d => !d.solved);
  return l.length ? l.map(d => doubtCard(d)).join('') : empty('No doubts here yet', 'Ask the first one and someone will reply.', '#/doubts/ask', 'Ask a doubt');
}
function teacherDoubts(){ return S.doubts.filter(d => d.subject === S.user.subject).sort((a,b) => b.ts - a.ts); }
function doubtListHTML(){
  if (S.user.role === 'teacher'){
    const st = doubtState(); if (st) return st;
    const mine = teacherDoubts();
    return mine.length ? mine.map(d => doubtCard(d, true)).join('') : empty('No doubts yet', `No ${S.user.subject} doubts have been asked yet.`);
  }
  return doubtList();
}
/* Ask the server for the latest doubts (with replies), then refresh the list, the teacher's count and the home tile. */
async function refreshDoubts(){
  if (!S.user || !['student','teacher'].includes(S.user.role)) return;
  try { S.doubts = (await api('/doubts')).map(d => ({...d, id:String(d.id)})); ui.doubtsErr = ''; ui.doubtsLoaded = true; }
  catch(e){ ui.doubtsErr = e.message; }
  const el = $('#doubtList'); if (el) el.innerHTML = doubtListHTML();
  refreshDoubtCount();
  const st = $('#stat-doubts'); if (st && ui.doubtsLoaded) st.textContent = plural(S.doubts.filter(d => !d.solved).length, 'unsolved doubt');
}
/* Send a change for a doubt (e.g. mark solved) to the server, then reload. */
async function doubtPatch(id, body, msg){
  try { await api('/doubts/' + id, {method:'PATCH', body}); await refreshDoubts(); toast(msg); }
  catch(e){ toast(e.message); }
}
/* PAGE: TEACHER PAGE (staff)  ->  shown after a teacher logs in; only doubts of that teacher's subject */
function teacherView(){
  const unsolved = teacherDoubts().filter(d => !d.solved).length;
  return shell(`<div class="sechead" data-s="doubts"><div class="wrap">
      <h1>${esc(S.user.subject)} doubts</h1><p>Doubts students have asked under ${esc(S.user.subject)}. Reply to them or mark them solved.</p>
      <nav class="tabs" aria-label="Teacher pages"><a href="#/teacher" aria-current="page">Doubts</a><a href="#/events">Events</a><a href="#/clubs">Clubs</a></nav>
    </div></div><main class="wrap body" data-s="doubts">
      <p class="soft" id="doubtCount" style="margin-bottom:16px">${plural(unsolved,'doubt')} awaiting a reply</p>
      <div class="stack" id="doubtList">${doubtListHTML()}</div></main>`);
}
/* PAGE: ACADEMIC DOUBTS  ->  #/doubts (all doubts) and #/doubts/ask (ask a doubt form) */
function doubtsView(tab){
  if (tab === 'ask'){
    return secPage('doubts','ask',`<div class="card formcard" data-form="doubt"><h2>Ask a doubt</h2>
      <label class="f"><span>Subject</span><select name="subject">${SUBJECTS.map(s => `<option>${s}</option>`).join('')}</select></label>
      <label class="f"><span>Your question</span><input type="text" name="title" required maxlength="120" placeholder="Write it as a question"></label>
      <label class="f"><span>Details</span><textarea name="desc" required maxlength="600" placeholder="What have you tried and where are you stuck?"></textarea></label>
      <div class="f"><label for="img-doubt"><span>Photo of the problem (optional)</span></label><input id="img-doubt" type="file" accept="image/*" data-img="doubt"><div id="preview-doubt"></div></div>
      <button type="button" class="btn accent" data-submit>Post doubt</button></div>`);
  }
  const seg = ['All', ...SUBJECTS].map(s => `<button data-act="dSub" data-v="${s}" aria-pressed="${ui.dSub === s}">${s}</button>`).join('');
  return secPage('doubts','list',`<div class="toolbar"><div class="seg scroll" role="group" aria-label="Filter by subject">${seg}</div>
    <button class="btn ghost small" data-act="dUnsolved" aria-pressed="${ui.dUnsolved}">Unsolved only</button></div>
    <div class="stack" id="doubtList">${doubtList()}</div>`);
}

/* ---------- events ---------- */
function evList(){
  if (ui.eventsErr) return `<div class="empty"><h3>Could not load events</h3><p>${esc(ui.eventsErr)}</p><button type="button" class="btn accent small" data-act="eventsReload">Try again</button></div>`;
  if (!ui.eventsLoaded) return `${skel()}`;
  const edit = canEditEvents();
  let l = S.events.slice();
  if (ui.evCat !== 'All') l = l.filter(e => e.cat === ui.evCat);
  const up = l.filter(e => e.date >= d0).sort((a,b) => a.date - b.date);
  const past = l.filter(e => e.date < d0).sort((a,b) => b.date - a.date);
  l = ui.evTab === 'all' ? [...up, ...past] : up;
  if (!l.length) return empty('Nothing here', 'No notices match this filter right now.');
  return l.map(e => {
    const isPast = e.date < d0, on = !!S.remind[e.id];
    const btns = `${isPast ? '' : `<button class="btn ghost small" data-act="remind" data-v="${e.id}" aria-pressed="${on}">${on ? 'Reminder on' : 'Remind me'}</button>`}`
      + `${edit ? `<button type="button" class="btn ghost small" data-act="evEdit" data-v="${e.id}">Edit</button>` : ''}`
      + `${e.canDelete ? `<button type="button" class="btn ghost small" data-act="evDelete" data-v="${e.id}">Delete</button>` : ''}`;
    return `<article class="notice${isPast ? ' past' : ''}" data-s="events"><div class="date"><b>${e.date.getDate()}</b><span>${e.date.toLocaleDateString('en-IN',{month:'short'})}</span><span>${e.date.toLocaleDateString('en-IN',{weekday:'short'})}</span></div>
      <div><span class="chip line">${e.cat}</span> ${isPast ? '<span class="badge done">Past</span>' : ''}<h3>${esc(e.title)}</h3>
      <div class="facts"><span>Time: ${esc(e.time)}</span><span>Venue: ${esc(e.venue)}</span><span>By: ${esc(e.org)}</span></div><p>${esc(e.desc)}</p></div>
      <div class="act" style="display:flex;flex-wrap:wrap;gap:8px;align-content:flex-start">${btns}</div></article>`;
  }).join('');
}
/* The "Post an event" / "Edit event" form. arg = the event id when editing. */
function eventFormHTML(arg){
  if (!canEditEvents()) return empty('Not allowed', 'Only teachers and students from 2nd year onwards can post or edit events.');
  let e = null;
  if (arg){
    if (ui.eventsErr) return empty('Could not load the event', ui.eventsErr, '#/events', 'Back to events');
    if (!ui.eventsLoaded) return `${skel()}`;
    e = S.events.find(x => x.id === arg);
    if (!e) return empty('Event not found', 'It may have been deleted.', '#/events', 'Back to events');
  }
  const v = k => e ? esc(e[k]) : '';
  return `<div class="card formcard" data-form="event" data-id="${e ? e.id : ''}"><h2>${e ? 'Edit event' : 'Post an event'}</h2>
    <label class="f"><span>Category</span><select name="cat">${EVCATS.filter(c => c !== 'All').map(c => `<option${e && e.cat === c ? ' selected' : ''}>${c}</option>`).join('')}</select></label>
    <label class="f"><span>Title</span><input type="text" name="title" required maxlength="100" value="${v('title')}" placeholder="e.g. Hackathon kickoff"></label>
    <div class="two"><label class="f"><span>Date</span><input type="date" name="date" required value="${e ? iso(e.date) : ''}"></label>
    <label class="f"><span>Time</span><input type="text" name="time" required maxlength="20" value="${v('time')}" placeholder="e.g. 6:00 pm or All day"></label></div>
    <label class="f"><span>Venue</span><input type="text" name="venue" required maxlength="60" value="${v('venue')}" placeholder="e.g. Seminar hall"></label>
    <label class="f"><span>Organised by</span><input type="text" name="org" required maxlength="60" value="${v('org')}" placeholder="e.g. Coding Club"></label>
    <label class="f"><span>Details</span><textarea name="desc" required maxlength="400" placeholder="What is it, who can join, what should people bring?">${e ? esc(e.desc) : ''}</textarea></label>
    <button type="button" class="btn accent" data-submit>${e ? 'Save changes' : 'Post event'}</button></div>`;
}
/* Ask the server for the latest events, then redraw the list, the home tile and the "Coming up" list. */
async function refreshEvents(){
  if (!S.user) return;
  try { S.events = (await api('/events')).map(e => ({...e, id:String(e.id), date:parseISO(e.date)})); ui.eventsErr = ''; ui.eventsLoaded = true; }
  catch(e){ ui.eventsErr = e.message; }
  const el = $('#evList'); if (el) el.innerHTML = evList();
  const st = $('#stat-events'); if (st && ui.eventsLoaded) st.textContent = plural(upcoming().length, 'upcoming event');
  const nl = $('#nextList'); if (nl && ui.eventsLoaded) nl.innerHTML = nextHTML();
  const fw = $('#evFormWrap'); if (fw && ui.evArg && !fw.querySelector('[data-form]')) fw.innerHTML = eventFormHTML(ui.evArg);   /* edit form was waiting for the event */
}
/* PAGE: EVENTS  ->  #/events (upcoming), #/events/all (all notices); editors also get #/events/new and #/events/edit/<id> */
function eventsView(tab, arg){
  if (tab === 'new' || tab === 'edit'){
    ui.evArg = tab === 'edit' ? (arg || '') : '';
    return secPage('events', 'new', `<div id="evFormWrap">${eventFormHTML(ui.evArg)}</div>`);
  }
  ui.evTab = tab === 'all' ? 'all' : 'upcoming';
  const seg = EVCATS.map(c => `<button data-act="evCat" data-v="${c}" aria-pressed="${ui.evCat === c}">${c}</button>`).join('');
  return secPage('events', ui.evTab, `<div class="toolbar"><div class="seg scroll" role="group" aria-label="Filter by category">${seg}</div></div><div class="list" id="evList">${evList()}</div>`);
}

/* ---------- clubs ---------- */
/* Everyone signed in can read the clubs. Only the head of a club sees the edit buttons and forms
   (the server checks this again, so it cannot be faked from the browser). */
const clubHasSports = slug => slug === 'atharv' || S.clubs.some(c => c.parent === slug);
function clubCard(c){
  const sub = c.parent || c.full === c.name ? '' : esc(c.full);
  const bits = [plural(c.posts, 'announcement'), plural(c.members, 'member')];
  if (c.last) bits.push('last notice ' + ago(c.last));
  const sports = c.parent ? '' : (c.slug === 'atharv' ? `<span class="chip">${plural(S.clubs.filter(x => x.parent === 'atharv').length || 9, 'sport')}</span>` : '');
  return `<article class="card clubcard"><h3><a href="#/clubs/club/${esc(c.slug)}">${esc(c.name)}</a></h3>
    <p class="soft">${sub}</p>${sports ? `<div>${sports}</div>` : ''}<div class="facts">${bits.map(b => `<span>${b}</span>`).join('')}</div></article>`;
}
function clubsListHTML(kind){
  if (ui.clubsErr) return `<div class="empty"><h3>Could not load clubs</h3><p>${esc(ui.clubsErr)}</p><button type="button" class="btn accent small" data-act="clubsReload">Try again</button></div>`;
  if (!ui.clubsLoaded) return skel();
  const l = S.clubs.filter(c => !c.parent && c.kind === kind);
  return l.length ? l.map(clubCard).join('') : empty('No clubs here', 'No clubs are listed under this heading yet.');
}
async function refreshClubs(){
  if (!S.user || !['student','teacher','clubhead'].includes(S.user.role)) return;
  try { S.clubs = await api('/clubs'); ui.clubsErr = ''; ui.clubsLoaded = true; }
  catch(e){ ui.clubsErr = e.message; }
  const el = $('#clubList'); if (el) el.innerHTML = clubsListHTML(ui.clubKind);
  const st = $('#stat-clubs'); if (st && ui.clubsLoaded) st.textContent = plural(S.clubs.filter(c => !c.parent).length, 'club');
}
/* PAGE: CLUBS  ->  #/clubs (technical) and #/clubs/non-technical; one club is #/clubs/club/<name>/<news|gallery|members|sports> */
function clubsView(tab, arg, arg2){
  if (tab === 'club') return clubPage(arg, arg2);
  ui.clubKind = tab === 'non-technical' ? 'non-technical' : 'technical';
  return secPage('clubs', ui.clubKind, `<div class="grid" id="clubList">${clubsListHTML(ui.clubKind)}</div>`);
}
function clubsRefresh(tab){ if (tab === 'club') refreshClub(); else refreshClubs(); }

/* ---- one club ---- */
function clubInfo(){
  const d = ui.club.data;
  if (d) return {name:d.club.name, full:d.club.full, kind:d.club.kind, parent:d.club.parent, canEdit:d.club.canEdit};
  const c = S.clubs.find(x => x.slug === ui.club.slug);
  if (!c) return {name:'Club', full:'', kind:'technical', parent:null, canEdit:false};
  const p = c.parent ? S.clubs.find(x => x.slug === c.parent) : null;
  return {name:c.name, full:c.full, kind:c.kind, parent:p ? {slug:p.slug, name:p.name} : (c.parent ? {slug:c.parent, name:'Atharv'} : null), canEdit:false};
}
function clubHeadHTML(){
  const i = clubInfo(), sec = ui.club.section, slug = ui.club.slug;
  const back = i.parent ? `<a class="back" href="#/clubs/club/${esc(i.parent.slug)}">${ICON.back}Back to ${esc(i.parent.name)}</a>`
    : `<a class="back" href="#/clubs${i.kind === 'non-technical' ? '/non-technical' : ''}">${ICON.back}${i.kind === 'non-technical' ? 'Non-technical clubs' : 'Technical clubs'}</a>`;
  const tabs = [...(clubHasSports(slug) ? [['sports','Sports']] : []), ['news','Announcements'], ['gallery','Gallery'], ['members','Members']];
  return `${back}<h1>${esc(i.name)}</h1><p>${esc(i.full)}${i.canEdit ? '. You manage this club.' : ''}</p>
    <nav class="tabs" aria-label="${esc(i.name)} pages">${tabs.map(([k,l]) => `<a href="#/clubs/club/${esc(slug)}/${k}"${k === sec ? ' aria-current="page"' : ''}>${l}</a>`).join('')}</nav>`;
}
function clubPage(slug, section){
  slug = slug || '';
  if (ui.club.slug !== slug) ui.club = {slug, data:null, loaded:false, err:'', section:''};
  ui.club.section = ['sports','news','gallery','members'].includes(section) && (section !== 'sports' || clubHasSports(slug)) ? section : (clubHasSports(slug) ? 'sports' : 'news');
  ui.clubEdit = null; ui.img.club = null;
  return shell(`<div class="sechead" data-s="clubs"><div class="wrap" id="clubHead">${clubHeadHTML()}</div></div>
    <main class="wrap body" data-s="clubs" id="clubBody">${clubBodyHTML()}</main>`);
}
function clubRedraw(){
  const h = $('#clubHead'), b = $('#clubBody');
  if (h) h.innerHTML = clubHeadHTML();
  if (b) b.innerHTML = clubBodyHTML();
}
/* Reload the club from the server and redraw. force = true after our own change (always redraw).
   Otherwise the page is left alone when nothing changed, or while someone is typing in a form,
   so a background reload can never wipe what they are writing. */
async function refreshClub(force){
  const slug = ui.club.slug; if (!S.user || !slug) return;
  let skipBody = false;
  try {
    const r = await api('/clubs/' + encodeURIComponent(slug)); if (ui.club.slug !== slug) return;
    const same = ui.club.loaded && !ui.club.err && JSON.stringify(r) === JSON.stringify(ui.club.data);
    const a = document.activeElement, typing = !!(a && a.closest && a.closest('#clubBody') && a.matches('input:not([type=file]),textarea') && a.value);
    if (!force && same) return;
    skipBody = !force && typing;
    ui.club.data = r; ui.club.err = ''; ui.club.loaded = true;
  }
  catch(e){ if (ui.club.slug !== slug) return; ui.club.err = e.message; }
  if (!S.clubs.length) await refreshClubs();   /* the page header needs the club list for sports pages */
  if (ui.club.slug !== slug) return;
  if (skipBody){ const h = $('#clubHead'); if (h) h.innerHTML = clubHeadHTML(); } else clubRedraw();
}
function clubBodyHTML(){
  if (ui.club.err) return `<div class="empty"><h3>Could not load this club</h3><p>${esc(ui.club.err)}</p><button type="button" class="btn accent small" data-act="clubReload">Try again</button> <a class="btn ghost small" href="#/clubs">All clubs</a></div>`;
  if (!ui.club.loaded) return skel();
  const sec = ui.club.section;
  return sec === 'sports' ? clubSportsHTML() : sec === 'gallery' ? clubGalleryHTML() : sec === 'members' ? clubMembersHTML() : clubNewsHTML();
}
const editBtns = (kind, id) => `<button type="button" class="btn ghost small" data-act="clubEdit" data-v="${kind}:${id}">Edit</button> <button type="button" class="btn ghost small" data-act="club${kind[0].toUpperCase() + kind.slice(1)}Delete" data-v="${id}">Delete</button>`;

/* Atharv: one card per sport; each sport has its own announcements, photos and members. */
function clubSportsHTML(){
  const d = ui.club.data;
  return `<div class="grid">${d.sports.map(s => `<article class="card clubcard"><h3><a href="#/clubs/club/${esc(s.slug)}">${esc(s.name)}</a></h3>
    <div class="facts"><span>${plural(s.posts, 'announcement')}</span><span>${plural(s.members, 'player')}</span></div></article>`).join('')}</div>`;
}

/* Announcements (plus the club's "about" box) */
function clubAboutHTML(){
  const d = ui.club.data, c = d.club, edit = c.canEdit;
  if (edit && ui.clubEdit === 'about'){
    return `<div class="card formcard" data-form="clubAbout"><h2>Edit about</h2>
      ${c.parent ? '' : `<label class="f"><span>Head's name</span><input type="text" name="headName" required minlength="2" maxlength="60" value="${esc(c.head || '')}"></label>`}
      <label class="f"><span>About this ${c.parent ? 'sport' : 'club'}</span><textarea name="about" maxlength="400" placeholder="What does the club do, when does it meet, how can someone join?">${esc(c.about)}</textarea></label>
      <div style="display:flex;gap:8px"><button type="button" class="btn accent small" data-submit>Save changes</button><button type="button" class="btn ghost small" data-act="clubCancel">Cancel</button></div></div>`;
  }
  const text = c.about ? `<p class="pre">${esc(c.about)}</p>` : `<p class="soft">${edit ? 'Add a short description so new students know what this club does.' : 'The club head has not added a description yet.'}</p>`;
  return `<div class="card"><h2>About</h2><div style="margin-top:10px">${text}</div>
    ${c.head ? `<p class="facts" style="margin-top:10px"><span>Club head: ${esc(c.head)}</span></p>` : ''}${edit ? `<div style="margin-top:12px"><button type="button" class="btn ghost small" data-act="clubEdit" data-v="about">Edit about</button></div>` : ''}</div>`;
}
function clubPostForm(p){
  return `<div class="card formcard" data-form="clubPost"${p ? ` data-id="${p.id}"` : ''}><h2>${p ? 'Edit announcement' : 'Post an announcement'}</h2>
    <label class="f"><span>Title</span><input type="text" name="title" required maxlength="100" value="${p ? esc(p.title) : ''}" placeholder="e.g. Workshop on Saturday"></label>
    <label class="f"><span>Details</span><textarea name="body" required maxlength="600" placeholder="What, when, where, who can join?">${p ? esc(p.body) : ''}</textarea></label>
    <div style="display:flex;gap:8px"><button type="button" class="btn accent small" data-submit>${p ? 'Save changes' : 'Post announcement'}</button>${p ? '<button type="button" class="btn ghost small" data-act="clubCancel">Cancel</button>' : ''}</div></div>`;
}
function clubNewsHTML(){
  const d = ui.club.data, edit = d.club.canEdit;
  const list = d.posts.map(p => ui.clubEdit === 'post:' + p.id && edit ? clubPostForm(p)
    : `<article class="card"><div class="facts"><span>${ago(p.ts)}</span></div><h3 style="margin:6px 0">${esc(p.title)}</h3><p class="pre">${esc(p.body)}</p>${edit ? `<div style="margin-top:12px">${editBtns('post', p.id)}</div>` : ''}</article>`).join('');
  return `<div class="split"><div class="stack">${clubAboutHTML()}${edit ? clubPostForm(null) : ''}</div>
    <div><h2>Announcements</h2><div class="stack" style="margin-top:14px">${list || empty('No announcements yet', edit ? 'Post the first one using the form.' : 'Nothing has been posted yet.')}</div></div></div>`;
}

/* Gallery */
function clubGalleryHTML(){
  const d = ui.club.data, edit = d.club.canEdit;
  const form = edit ? `<div class="card formcard" data-form="clubPhoto" style="margin-bottom:20px"><h2>Add a photo</h2>
    <div class="f"><label for="img-club"><span>Photo</span></label><input id="img-club" type="file" accept="image/*" data-img="club"><div id="preview-club"></div></div>
    <label class="f"><span>Caption (optional)</span><input type="text" name="caption" maxlength="80" placeholder="e.g. Annual fest, 2026"></label>
    <button type="button" class="btn accent small" data-submit>Add photo</button><p class="soft" style="font-size:14px;margin-top:10px">${d.gallery.length} of 20 photos used.</p></div>` : '';
  const items = d.gallery.map(g => `<figure class="card fig"><button type="button" class="zoombtn" data-act="zoom" aria-label="View photo larger"><img src="${g.img}" alt="${esc(g.caption || 'Club photo')}"></button>
    ${g.caption ? `<figcaption>${esc(g.caption)}</figcaption>` : ''}${edit ? `<button type="button" class="btn ghost small" data-act="clubPhotoDelete" data-v="${g.id}" style="margin-top:8px">Delete</button>` : ''}</figure>`).join('');
  return `${form}<div class="grid">${items || empty('No photos yet', edit ? 'Add the first photo using the form above.' : 'No photos have been added yet.')}</div>`;
}

/* Members: the head first, then everyone grouped by year (4th year down to 1st) */
function clubMemberForm(m){
  return `<div class="card formcard" data-form="clubMember"${m ? ` data-id="${m.id}"` : ''}><h2>${m ? 'Edit member' : 'Add a member'}</h2>
    <label class="f"><span>Name</span><input type="text" name="name" required minlength="2" maxlength="60" value="${m ? esc(m.name) : ''}" placeholder="Full name"></label>
    <div class="two"><label class="f"><span>Year of study</span><select name="year">${[1,2,3,4].map(y => `<option value="${y}"${m && m.year === y ? ' selected' : ''}>${YEARS[y]}</option>`).join('')}</select></label>
    <label class="f"><span>Position</span><select name="position">${CLUB_POS.map(p => `<option${(m ? m.position : 'Member') === p ? ' selected' : ''}>${p}</option>`).join('')}</select></label></div>
    <div style="display:flex;gap:8px"><button type="button" class="btn accent small" data-submit>${m ? 'Save changes' : 'Add member'}</button>${m ? '<button type="button" class="btn ghost small" data-act="clubCancel">Cancel</button>' : ''}</div></div>`;
}
function clubMembersHTML(){
  const d = ui.club.data, edit = d.club.canEdit, c = d.club;
  const row = m => ui.clubEdit === 'member:' + m.id && edit ? `<li>${clubMemberForm(m)}</li>`
    : `<li class="person"><b class="grow">${esc(m.name)}</b>${m.position !== 'Member' ? `<span class="chip">${esc(m.position)}</span>` : ''}${edit ? `<span>${editBtns('member', m.id)}</span>` : ''}</li>`;
  const groups = [4,3,2,1].map(y => [y, d.members.filter(m => m.year === y)]).filter(([, l]) => l.length)
    .map(([y, l]) => `<section class="yeargroup"><h3>${YEARS[y]} <span class="soft">(${l.length})</span></h3><ul class="people">${l.map(row).join('')}</ul></section>`).join('');
  const head = c.head ? `<div class="card headcard"><span class="soft">Club head</span><h2>${esc(c.head)}</h2></div>` : '';
  return `<div class="split"><div class="stack">${head}${edit ? clubMemberForm(null) : ''}</div>
    <div><h2>Members</h2><div class="stack" style="margin-top:14px">${groups || empty('No members listed yet', edit ? 'Add the first member using the form.' : 'The member list has not been added yet.')}</div></div></div>`;
}

/* ---------- hostel complaints ---------- */
function hostelCard(c){
  const warden = S.user.role === 'warden';
  /* The warden gets status buttons and a reply box (same look as the mess committee's). Students see the reply. */
  const controls = warden ? `<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px">
      ${STATUS_LABELS.map((l,i) => `<button type="button" class="btn ${i === c.status ? 'accent' : 'ghost'} small" data-act="hostelSetStatus" data-id="${c.id}" data-v="${i}">${l}</button>`).join('')}
    </div>
    <label class="f" style="margin-top:12px"><span>Reply to student</span><textarea id="hreply-${c.id}" rows="2" maxlength="300" placeholder="Let the student know what is being done">${esc(c.reply || '')}</textarea></label>
    <button type="button" class="btn accent small" data-act="hostelSaveReply" data-v="${c.id}">Save reply</button>`
    : (c.reply ? `<p class="reply-note"><b>Warden:</b> ${esc(c.reply)}</p>` : '');
  return `<article class="card"><div class="facts" style="margin-bottom:6px"><span class="chip">${esc(c.cat)}</span><span>${esc(c.ref)}</span><span>${ago(c.ts)}</span></div>
    <h3>${esc(c.title)}</h3><p style="margin-top:6px">${esc(c.desc)}</p>
    <div class="facts" style="margin-top:8px"><span>Block: ${esc(c.block)}</span>${c.room ? `<span>Room: ${esc(c.room)}</span>` : ''}</div>
    <ol class="steps" aria-label="Status: ${STATUS_LABELS[c.status]}">${STATUS_LABELS.map((l,i) => `<li class="${i <= c.status ? 'done' : ''}${i === c.status ? ' now' : ''}">${l}</li>`).join('')}</ol>
    ${!warden && c.mine && c.status < 2 ? `<div style="margin-top:12px"><button type="button" class="btn ghost small" data-act="hostelResolve" data-v="${c.id}">Mark as resolved</button></div>` : ''}${controls}</article>`;
}
function hostelList(){
  if (ui.hostelErr) return `<div class="empty"><h3>Could not load complaints</h3><p>${esc(ui.hostelErr)}</p><button type="button" class="btn accent small" data-act="hostelReload">Try again</button></div>`;
  if (!ui.hostelLoaded) return `${skel()}`;
  let l = S.hostel.slice().sort((a,b) => b.ts - a.ts);
  if (ui.hostelF === 'open') l = l.filter(c => c.status < 2);
  if (ui.hostelF === 'resolved') l = l.filter(c => c.status === 2);
  return l.length ? l.map(hostelCard).join('') : empty('No complaints here', 'Nothing matches this filter right now.', S.user.role === 'warden' ? '' : '#/hostel/file', 'File a complaint');
}
/* Ask the server for the latest complaints, then refresh the list (and the count on the home tile). */
async function refreshHostel(){
  if (!S.user) return;
  try { S.hostel = await api('/hostel'); ui.hostelErr = ''; ui.hostelLoaded = true; }
  catch(e){ ui.hostelErr = e.message; }
  const el = $('#hostelList'); if (el) el.innerHTML = hostelList();
  const st = $('#stat-hostel'); if (st && ui.hostelLoaded) st.textContent = plural(S.hostel.filter(c => c.status < 2).length, 'open complaint');
}
/* Send a change (status / reply) to the server, then reload the list. */
async function hostelPatch(id, body, msg){
  try { await api('/hostel/' + id, {method:'PATCH', body}); await refreshHostel(); toast(msg); }
  catch(e){ toast(e.message); }
}

/* PAGE: HOSTEL COMPLAINTS  ->  #/hostel (all complaints) and #/hostel/file (file a complaint form) */
function hostelView(tab){
  if (tab === 'file' && S.user.role !== 'warden'){
    return secPage('hostel','file',`<div class="card formcard" data-form="hostel"><h2>File a complaint</h2>
      <label class="f"><span>Category</span><select name="cat">${HCATS.map(c => `<option>${c}</option>`).join('')}</select></label>
      <div class="two"><label class="f"><span>Block</span><input type="text" name="block" required maxlength="20" placeholder="e.g. Block B"></label>
      <label class="f"><span>Room number</span><input type="text" name="room" required maxlength="10" placeholder="e.g. 214"></label></div>
      <label class="f"><span>Short title</span><input type="text" name="title" required maxlength="80" placeholder="e.g. Fan not working"></label>
      <label class="f"><span>Details</span><textarea name="desc" required maxlength="400" placeholder="What is the problem and since when?"></textarea></label>
      <button type="button" class="btn accent" data-submit>File complaint</button></div>`);
  }
  const seg = [['all','All'],['open','Open'],['resolved','Resolved']].map(([v,l]) => `<button data-act="hostelFilter" data-v="${v}" aria-pressed="${ui.hostelF === v}">${l}</button>`).join('');
  return secPage('hostel','list',`<div class="toolbar"><div class="seg" role="group" aria-label="Filter complaints">${seg}</div></div>
    <div class="stack" id="hostelList">${hostelList()}</div>`);
}

/* ---------- router ---------- */
const app = $('#app');
/* ROUTER: reads the address after # (e.g. #/mess/complaints) and runs the matching page function.
   To add a NEW page, write a new xxxView() function and add it to the list of pages below. */
function render(){
  if (!S.user){ app.innerHTML = loginView(); return; }
  const [sec = 'home', tab = '', arg = '', arg2 = ''] = location.hash.replace(/^#\/?/, '').split('/');
  if (S.user.role === 'clubhead'){   /* club heads only see the Clubs pages, starting on their own club */
    if (sec !== 'clubs'){ location.hash = homeHref(); return; }
    app.innerHTML = clubsView(tab, arg, arg2); clubsRefresh(tab); return;
  }
  if (S.user.role === 'teacher'){
    if (sec === 'clubs'){ app.innerHTML = clubsView(tab, arg, arg2); clubsRefresh(tab); return; }   /* teachers can read the clubs */
    if (sec === 'events'){ app.innerHTML = eventsView(tab, arg); refreshEvents(); return; }   /* teachers can reach the Events page too */
    app.innerHTML = teacherView(); refreshDoubts(); return;
  }
  if (S.user.role === 'mess'){ app.innerHTML = messView(tab); messRefresh(tab); return; }
  if (S.user.role === 'warden'){ app.innerHTML = hostelView('list'); refreshHostel(); return; }
  const v = {home:homeView, lost:lostView, mess:messView, doubts:doubtsView, events:eventsView, hostel:hostelView, clubs:clubsView}[sec] || homeView;
  app.innerHTML = v(tab, arg, arg2);
  if (v === homeView || v === hostelView) refreshHostel();   /* these pages show server data */
  if (v === homeView || v === eventsView) refreshEvents();
  if (v === homeView || v === lostView) refreshLost();
  if (v === homeView) refreshComplaints();
  if (v === homeView) refreshClubs();
  if (v === clubsView) clubsRefresh(tab);
  if (v === messView) messRefresh(tab);
  if (v === homeView || (v === doubtsView && tab !== 'ask')) refreshDoubts();
}

/* ANIMATION HELPERS: page fade, mobile bottom tab bar (students), and count-up numbers.
   They run after every full page draw. All motion is switched off by the reduce-motion rule in style.css. */
const MOTION_OK = !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const renderPage = render;
render = function(){ renderPage(); finishPage(); };
function bottomBar(){
  const cur = location.hash.replace(/^#\/?/, '').split('/')[0] || 'home';
  const items = [['home','Home',svg('<path d="M3 11l9-7 9 7v9.5H3z"/><path d="M9.5 20.5v-6h5v6"/>')],
    ['lost','Lost',ICON.lost],['mess','Mess',ICON.mess],['doubts','Doubts',ICON.doubts],['events','Events',ICON.events],['hostel','Hostel',ICON.hostel],['clubs','Clubs',ICON.clubs]];
  return `<nav class="bottombar" aria-label="Sections">${items.map(([k,l,i]) => `<a href="#/${k}"${k === cur ? ' aria-current="page"' : ''}>${i}<span>${l}</span></a>`).join('')}</nav>`;
}
function finishPage(){
  app.classList.remove('pgIn'); void app.offsetWidth; app.classList.add('pgIn');
  if (S.user && S.user.role === 'student') app.insertAdjacentHTML('beforeend', bottomBar());
}
function countUp(el){
  const m = el.textContent.match(/^(\d+)(.*)$/);
  if (!m || el._busy || el._done === el.textContent || !MOTION_OK) return;
  const end = +m[1], rest = m[2], final = el.textContent, t0 = performance.now();
  el._busy = true;
  (function f(t){
    const p = Math.min((t - t0) / 800, 1);
    el.firstChild.nodeValue = Math.round(end * (1 - Math.pow(1 - p, 3))) + rest;
    if (p < 1) requestAnimationFrame(f); else { el._busy = false; el._done = final; }
  })(t0);
}
new MutationObserver(() => app.querySelectorAll('.stat').forEach(countUp)).observe(app, {childList:true, subtree:true});
window.addEventListener('hashchange', () => { render(); window.scrollTo(0,0); });
function go(h){ const same = location.hash === h; location.hash = h; if (same) render(); }

/* ---------- actions ---------- */
function refreshDoubtCount(){
  const el = $('#doubtCount');
  if (el && S.user.role === 'teacher') el.textContent = plural(teacherDoubts().filter(d => !d.solved).length, 'doubt') + ' awaiting a reply';
}
/* BUTTON CLICKS: each button in the HTML has data-act="name", and the function with that name below runs. */
const ACT = {
  logout(){ S.clubs = []; ui.clubsLoaded = false; ui.clubsErr = ''; ui.club = {slug:'', data:null, loaded:false, err:'', section:''}; ui.clubEdit = null; S.user = null; S.hostel = []; S.complaints = []; S.doubts = []; S.lost = []; ui.lostLoaded = false; ui.lostErr = ''; ui.open = null; ui.doubtsLoaded = false; ui.doubtsErr = ''; S.feedbackInfo = {count:0, avg:null, recent:[]}; ui.feedbackLoaded = false; ui.feedbackErr = ''; S.events = []; ui.eventsLoaded = false; ui.eventsErr = ''; ui.hostelLoaded = false; ui.hostelErr = ''; ui.complaintsLoaded = false; ui.complaintsErr = ''; ui.loginMode = 'student'; ui.staffRole = 'teacher'; save(); location.hash = '#/login'; render(); },
  loginMode(b,v){ ui.loginMode = v; ui.staffRole = 'teacher'; $('#signinCard').innerHTML = signinCard(); },
  staffRole(b,v){ ui.staffRole = v; $('#signinCard').innerHTML = signinCard(); },
  postType(b,v){ ui.postType = v; pressed(b); },
  lostFilter(b,v){ ui.lostF = v; pressed(b); $('#lostList').innerHTML = lostList(); },
  async resolve(b,v){
    try { await api('/lost/' + v, {method:'PATCH', body:{resolved:true}}); await refreshLost(); toast('Marked as returned'); }
    catch(e){ toast(e.message); }
  },
  async lostDelete(b,v){
    if (!window.confirm('Delete this post? This cannot be undone.')) return;
    try { await api('/lost/' + v, {method:'DELETE'}); await refreshLost(); toast('Post deleted'); }
    catch(e){ toast(e.message); }
  },
  lostReload(){ ui.lostErr = ''; ui.lostLoaded = false; $('#lostList').innerHTML = lostList(); refreshLost(); },
  day(b,v){ ui.day = +v; pressed(b); $('#menuTitle').textContent = DAYFULL[ui.day]; ui.editingMeal = null; $('#menuBody').innerHTML = menuBody(); },
  editMenu(b,v){ ui.editingMeal = v; $('#menuBody').innerHTML = menuBody(); },
  cancelMenu(b,v){ ui.editingMeal = null; $('#menuBody').innerHTML = menuBody(); },
  async saveMenu(b,v){
    const ta = $('#menuEdit-' + v);
    const items = ta.value.split('\n').map(s => s.trim()).filter(Boolean);
    if (!items.length){ toast('Add at least one item'); return; }
    const day = DAYS[ui.day];
    try {
      await api('/mess/menu/' + day + '/' + encodeURIComponent(v), {method:'PUT', body:{items}});
      S.menu[day][v] = items; ui.editingMeal = null; $('#menuBody').innerHTML = menuBody(); toast('Menu updated');
    } catch(e){ toast(e.message); }
  },
  feedbackReload(){ ui.feedbackErr = ''; ui.feedbackLoaded = false; $('#feedbackPanel').innerHTML = feedbackPanel(); refreshFeedback(); },
  rate(b,v){ ui.rating = +v; $('#stars').innerHTML = stars(ui.rating); $('#stars [data-v="' + v + '"]').focus(); },
  setStatus(b,v){ complaintPatch(b.dataset.id, {status:+v}, 'Status updated'); },
  saveReply(b,v){ complaintPatch(v, {reply:$('#reply-c-' + v).value}, 'Reply saved'); },
  complaintsReload(){ ui.complaintsErr = ''; ui.complaintsLoaded = false; $('#complaintsList').innerHTML = complaintsListHTML(); refreshComplaints(); },
  hostelFilter(b,v){ ui.hostelF = v; pressed(b); $('#hostelList').innerHTML = hostelList(); },
  hostelResolve(b,v){ hostelPatch(v, {status:2}, 'Marked as resolved'); },
  hostelSetStatus(b,v){ hostelPatch(b.dataset.id, {status:+v}, 'Status updated'); },
  hostelSaveReply(b,v){ hostelPatch(v, {reply:$('#hreply-' + v).value}, 'Reply saved'); },
  hostelReload(){ ui.hostelErr = ''; ui.hostelLoaded = false; $('#hostelList').innerHTML = hostelList(); refreshHostel(); },
  dSub(b,v){ ui.dSub = v; pressed(b); $('#doubtList').innerHTML = doubtList(); },
  dUnsolved(b){ ui.dUnsolved = !ui.dUnsolved; b.setAttribute('aria-pressed', ui.dUnsolved); $('#doubtList').innerHTML = doubtList(); },
  toggleDoubt(b,v){ ui.open = ui.open === v ? null : v; $('#doubtList').innerHTML = doubtListHTML(); const nb = $('[data-act=toggleDoubt][data-v="' + v + '"]'); if (nb) nb.focus(); },
  solve(b,v){ doubtPatch(v, {solved:true}, 'Marked as solved'); },
  doubtsReload(){ ui.doubtsErr = ''; ui.doubtsLoaded = false; $('#doubtList').innerHTML = doubtListHTML(); refreshDoubts(); },
  clubsReload(){ ui.clubsErr = ''; ui.clubsLoaded = false; $('#clubList').innerHTML = clubsListHTML(ui.clubKind); refreshClubs(); },
  clubReload(){ ui.club.err = ''; ui.club.loaded = false; clubRedraw(); refreshClub(); },
  clubEdit(b,v){ ui.clubEdit = v; clubRedraw(); const f = $('#clubBody [data-form=clubAbout] input, #clubBody [data-form][data-id] input'); if (f) f.focus(); },
  clubCancel(){ ui.clubEdit = null; clubRedraw(); },
  clubPostDelete(b,v){ clubDelete('posts', v, 'Delete this announcement? This cannot be undone.', 'Announcement deleted'); },
  clubMemberDelete(b,v){ clubDelete('members', v, 'Remove this member from the list?', 'Member removed'); },
  clubPhotoDelete(b,v){ clubDelete('gallery', v, 'Delete this photo? This cannot be undone.', 'Photo deleted'); },
  zoom(b){ const im = b.querySelector('img'); closeZoom(); app.insertAdjacentHTML('beforeend', `<div class="zoom" data-act="unzoom" role="dialog" aria-label="Photo"><img src="${im.src}" alt="${esc(im.alt)}"></div>`); },
  unzoom(){ closeZoom(); },
  evEdit(b,v){ go('#/events/edit/' + v); },
  async evDelete(b,v){
    if (!window.confirm('Delete this event? This cannot be undone.')) return;
    try { await api('/events/' + v, {method:'DELETE'}); await refreshEvents(); toast('Event deleted'); }
    catch(e){ toast(e.message); }
  },
  eventsReload(){ ui.eventsErr = ''; ui.eventsLoaded = false; $('#evList').innerHTML = evList(); refreshEvents(); },
  evCat(b,v){ ui.evCat = v; pressed(b); $('#evList').innerHTML = evList(); },
  remind(b,v){ S.remind[v] = !S.remind[v]; save(); b.setAttribute('aria-pressed', !!S.remind[v]); b.textContent = S.remind[v] ? 'Reminder on' : 'Remind me'; toast(S.remind[v] ? 'Reminder set' : 'Reminder removed'); }
};
function closeZoom(){ const z = $('.zoom'); if (z) z.remove(); }
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeZoom(); });
/* Delete one item (announcement, member or photo) of the club being viewed, then reload the club. */
async function clubDelete(kind, id, ask, msg){
  if (!window.confirm(ask)) return;
  try { await api('/clubs/' + encodeURIComponent(ui.club.slug) + '/' + kind + '/' + id, {method:'DELETE'}); ui.clubEdit = null; await refreshClub(true); toast(msg); }
  catch(e){ toast(e.message); }
}
app.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const fn = ACT[b.dataset.act]; if (fn) fn(b, b.dataset.v, e);
});
app.addEventListener('input', e => {
  if (e.target.id === 'lostQ'){ ui.lostQ = e.target.value; $('#lostList').innerHTML = lostList(); }
});

function readImage(file, cb){
  const fr = new FileReader();
  fr.onload = () => {
    const im = new Image();
    im.onload = () => {
      const sc = Math.min(1, 640 / Math.max(im.width, im.height));
      const c = document.createElement('canvas');
      c.width = Math.round(im.width * sc); c.height = Math.round(im.height * sc);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      cb(c.toDataURL('image/jpeg', .78));
    };
    im.onerror = () => toast('That file is not an image. Choose a JPG or PNG.');
    im.src = fr.result;
  };
  fr.readAsDataURL(file);
}
app.addEventListener('change', e => {
  const i = e.target;
  if (!i.matches || !i.matches('input[type=file][data-img]')) return;
  const k = i.dataset.img, f = i.files[0];
  if (!f){ ui.img[k] = null; $('#preview-' + k).innerHTML = ''; return; }
  readImage(f, url => { ui.img[k] = url; $('#preview-' + k).innerHTML = `<img class="preview" src="${url}" alt="Preview of the selected photo">`; });
});

/* FORM SUBMITS: each form has data-form="name", and the function with that name below saves the data. */
const FORMS = {
  /* LOGIN / REGISTER: talks to the server. The server checks the password and gives back a token. */
  async login(d, f){
    const btn = f.querySelector('[data-submit]'); btn.disabled = true;
    try {
      const staff = ui.loginMode === 'staff';
      if (ui.loginMode === 'register') await api('/register', {method:'POST', body:{id:d.id, name:d.name, year:+d.year, password:d.pw}});
      const r = await api('/login', {method:'POST', body:{id:d.id, password:d.pw, mode: staff ? 'staff' : 'student', role: staff ? ui.staffRole : 'student'}});
      S.user = {id:r.user.loginId, name:r.user.name, role:r.user.role, subject:r.user.subject, year:r.user.year, club:r.user.club, clubName:r.user.clubName, token:r.token};
      ui.clubsLoaded = false; ui.clubsErr = ''; ui.club = {slug:'', data:null, loaded:false, err:'', section:''};
      ui.hostelLoaded = false; ui.hostelErr = ''; ui.complaintsLoaded = false; ui.complaintsErr = ''; ui.doubtsLoaded = false; ui.doubtsErr = ''; ui.feedbackLoaded = false; ui.feedbackErr = ''; ui.eventsLoaded = false; ui.eventsErr = ''; save(); go(homeHref());
    } catch(e){ toast(e.message); }
    finally { btn.disabled = false; }
  },
  async lost(d, f){
    const btn = f.querySelector('[data-submit]'); btn.disabled = true;
    try {
      await api('/lost', {method:'POST', body:{type:ui.postType, title:d.title, desc:d.desc, place:d.place, date:d.date, contact:d.contact, img:ui.img.lost}});
      ui.img.lost = null; ui.lostF = 'all'; ui.lostLoaded = false; toast('Item posted'); go('#/lost');
    } catch(e){ toast(e.message); }
    finally { btn.disabled = false; }
  },
  async feedback(d, f){
    if (!ui.rating){ toast('Pick a star rating first'); return; }
    const btn = f.querySelector('[data-submit]'); btn.disabled = true;
    try {
      await api('/mess/feedback', {method:'POST', body:{meal:d.meal, rating:ui.rating, comment:d.comment}});
      ui.rating = 0; ui.feedbackLoaded = false; toast('Feedback sent'); render();
    } catch(e){ toast(e.message); btn.disabled = false; }
  },
  async complaint(d, f){
    const btn = f.querySelector('[data-submit]'); btn.disabled = true;
    try {
      await api('/mess/complaints', {method:'POST', body:{cat:d.cat, title:d.title, desc:d.desc}});
      toast('Complaint filed'); ui.complaintsLoaded = false; render();
    } catch(e){ toast(e.message); btn.disabled = false; }
  },
  /* POST / EDIT AN EVENT: a form with data-id means "edit that event", without it means "new event". */
  async event(d, f){
    const id = f.dataset.id, btn = f.querySelector('[data-submit]'); btn.disabled = true;
    const body = {cat:d.cat, title:d.title, date:d.date, time:d.time, venue:d.venue, org:d.org, desc:d.desc};
    try {
      await api(id ? '/events/' + id : '/events', {method: id ? 'PATCH' : 'POST', body});
      ui.evCat = 'All'; ui.eventsLoaded = false; toast(id ? 'Event updated' : 'Event posted'); go('#/events');
    } catch(e){ toast(e.message); btn.disabled = false; }
  },
  /* CLUB FORMS (club head only; the server checks): announcement, photo, member, about */
  async clubPost(d, f){ await clubSave(f, 'posts', {title:d.title, body:d.body}, 'Announcement'); },
  async clubMember(d, f){ await clubSave(f, 'members', {name:d.name, year:+d.year, position:d.position}, 'Member'); },
  async clubPhoto(d, f){
    if (!ui.img.club){ toast('Choose a photo first'); return; }
    await clubSave(f, 'gallery', {caption:d.caption, img:ui.img.club}, 'Photo');
  },
  async clubAbout(d, f){
    const btn = f.querySelector('[data-submit]'); btn.disabled = true;
    try {
      const body = {about:d.about}; if (d.headName !== undefined) body.headName = d.headName;
      await api('/clubs/' + encodeURIComponent(ui.club.slug), {method:'PATCH', body});
      if (body.headName && S.user.club === ui.club.slug){ S.user.name = body.headName.trim(); save(); }
      toast('Saved'); render();
    } catch(e){ toast(e.message); btn.disabled = false; }
  },
  async hostel(d, f){
    const btn = f.querySelector('[data-submit]'); btn.disabled = true;
    try {
      await api('/hostel', {method:'POST', body:{cat:d.cat, block:d.block, room:d.room, title:d.title, desc:d.desc}});
      ui.hostelF = 'all'; toast('Complaint filed'); go('#/hostel');
    } catch(e){ toast(e.message); btn.disabled = false; }
  },
  async doubt(d, f){
    const btn = f.querySelector('[data-submit]'); btn.disabled = true;
    try {
      await api('/doubts', {method:'POST', body:{subject:d.subject, title:d.title, desc:d.desc, img:ui.img.doubt}});
      ui.img.doubt = null; ui.dSub = 'All'; ui.doubtsLoaded = false; toast('Doubt posted'); go('#/doubts');
    } catch(e){ toast(e.message); btn.disabled = false; }
  },
  async reply(d, f){
    const id = f.dataset.id, btn = f.querySelector('[data-submit]'); btn.disabled = true;
    try {
      await api('/doubts/' + id + '/replies', {method:'POST', body:{text:d.text}});
      await refreshDoubts(); toast('Reply posted');
      const nb = $('[data-act=toggleDoubt][data-v="' + id + '"]'); if (nb) nb.focus();
    } catch(e){ toast(e.message); btn.disabled = false; }
  }
};
/* Create (no data-id) or update (data-id) one club item, then reload the club. */
async function clubSave(f, kind, body, label){
  const id = f.dataset.id, btn = f.querySelector('[data-submit]'); btn.disabled = true;
  try {
    await api('/clubs/' + encodeURIComponent(ui.club.slug) + '/' + kind + (id ? '/' + id : ''), {method: id ? 'PATCH' : 'POST', body});
    ui.clubEdit = null; ui.img.club = null; await refreshClub(true); toast(label + (id ? ' updated' : ' added'));
  } catch(e){ toast(e.message); btn.disabled = false; }
}
/* Forms are plain <div>s (some preview windows block <form> submits), so we validate and submit by hand. */
function submitForm(f){
  const bad = [...f.querySelectorAll('[required]')].find(el => !String(el.value).trim());
  if (bad){
    bad.focus();
    const lab = bad.closest('label'), span = lab && lab.querySelector('span');
    toast('Please fill in: ' + (span ? span.textContent : 'this field'));
    return;
  }
  const d = {};
  f.querySelectorAll('input[name],select[name],textarea[name]').forEach(el => { d[el.name] = el.value; });
  const fn = FORMS[f.dataset.form]; if (fn) fn(d, f);
}
app.addEventListener('click', e => {
  const b = e.target.closest('[data-submit]'); if (!b) return;
  const f = b.closest('[data-form]'); if (f) submitForm(f);
});
app.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || !e.target.matches('input:not([type=file])')) return;
  const f = e.target.closest('[data-form]');
  if (f){ e.preventDefault(); submitForm(f); }
});

/* On start-up, ask the server who I am, so my year / name are always up to date. */
if (S.user) api('/me').then(r => { const u = r.user; if (S.user && (S.user.year !== u.year || S.user.name !== u.name || S.user.clubName !== u.clubName)){ S.user.year = u.year; S.user.name = u.name; S.user.club = u.club; S.user.clubName = u.clubName; save(); render(); } }).catch(() => {});
render();
})();
