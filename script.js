/* ═══════════════════════════════════════════════
   EDUPLAY – script.js
   Modular · Vanilla JS · localStorage state
═══════════════════════════════════════════════ */

'use strict';

/* ─── AUDIO SYSTEM ──────────────────────────── */
let audioEnabled = true;
const AudioCtx = window.AudioContext || window.webkitAudioContext;
let ctx = null;

function getCtx(){
  if(!ctx) ctx = new AudioCtx();
  return ctx;
}
function beep(freq,dur,type='sine',vol=.3){
  if(!audioEnabled) return;
  try{
    const ac=getCtx();
    const osc=ac.createOscillator();
    const gain=ac.createGain();
    osc.connect(gain);gain.connect(ac.destination);
    osc.frequency.value=freq;osc.type=type;
    gain.gain.setValueAtTime(vol,ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(.0001,ac.currentTime+dur);
    osc.start();osc.stop(ac.currentTime+dur);
  }catch(e){}
}
function playSuccess(){ beep(523,.12,'triangle',.35); setTimeout(()=>beep(659,.12,'triangle',.35),130); setTimeout(()=>beep(784,.22,'triangle',.35),260); }
function playWrong(){ beep(200,.18,'sawtooth',.25); setTimeout(()=>beep(150,.28,'sawtooth',.2),200); }
function playClick(){ beep(440,.08,'sine',.15); }
function playLevelUp(){ [523,659,784,1047].forEach((f,i)=>setTimeout(()=>beep(f,.18,'triangle',.4),i*120)); }
function toggleAudio(){
  audioEnabled=!audioEnabled;
  document.getElementById('audioToggle').textContent=audioEnabled?'🔊':'🔇';
  playClick();
}

function speakMathQuestion(q){

  const namaEmoji = {
    '🍎':'apel',
    '🍊':'jeruk',
    '🍌':'pisang',
    '🍇':'anggur',
    '🍓':'stroberi',
    '🐱':'kucing',
    '🐠':'ikan',
    '🐸':'katak',
    '🐰':'kelinci',
    '🐔':'ayam'
  };

  const benda = namaEmoji[q.em] || 'benda';

  const text =
    q.op === '+'
      ? `${q.a} ${benda} ditambah ${q.b} ${benda} berapa`
      : `${q.a} ${benda} dikurangi ${q.b} ${benda} berapa`;

  const utter = new SpeechSynthesisUtterance(text);

  utter.lang = 'id-ID';
  utter.pitch = 1.4;
  utter.rate = 0.9;

  speechSynthesis.cancel();
  speechSynthesis.speak(utter);
}

/* ─── CONFETTI ──────────────────────────────── */
function launchConfetti(duration=2200){
  const canvas=document.getElementById('confettiCanvas');
  const W=canvas.width=canvas.offsetWidth;
  const H=canvas.height=canvas.offsetHeight;
  const c=canvas.getContext('2d');
  const colors=['#7ec8f7','#ffb3c6','#ffe066','#a8edea','#d4b8f0','#ffd6a5','#ff8fa3'];
  const pieces=[];
  for(let i=0;i<90;i++) pieces.push({
    x:Math.random()*W, y:-10-Math.random()*H*.3,
    r:4+Math.random()*6, speed:2.5+Math.random()*3.5,
    drift:(Math.random()-.5)*2, rot:Math.random()*360,
    rotSpeed:(Math.random()-.5)*6,
    color:colors[Math.floor(Math.random()*colors.length)]
  });
  let start=null;
  function draw(ts){
    if(!start) start=ts;
    if(ts-start>duration){c.clearRect(0,0,W,H);return;}
    c.clearRect(0,0,W,H);
    pieces.forEach(p=>{
      p.y+=p.speed;p.x+=p.drift;p.rot+=p.rotSpeed;
      c.save();c.translate(p.x,p.y);c.rotate(p.rot*Math.PI/180);
      c.fillStyle=p.color;c.beginPath();
      c.rect(-p.r/2,-p.r/2,p.r,p.r);c.fill();c.restore();
    });
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
}


/* ─── STORAGE / STATE ───────────────────────── */
const STORAGE_KEY='eduplay_v2';
let state={};

function loadState(){
  try{ state=JSON.parse(localStorage.getItem(STORAGE_KEY))||{}; }catch(e){ state={}; }
}
function saveState(){ localStorage.setItem(STORAGE_KEY,JSON.stringify(state)); }

function getUsers(){ return state.users||{}; }
function setUser(u){ state.users=state.users||{}; state.users[u.username]=u; saveState(); }
function getLeaderboard(){ return state.leaderboard||[]; }

function defaultUser(username,email){
  return{
    username,email,points:0,level:1,xp:0,streak:1,avatar:'🦊',
    badges:[],rewards:[],
    progress:{reading:0,math:0,challenge:0},
    lastLogin:new Date().toDateString()
  };
}

let currentUser=null;

function loadCurrentUser(){
  const uname=state.activeUser;
  if(uname && state.users && state.users[uname]){
    currentUser=state.users[uname];
    checkStreak();
  }
}
function checkStreak(){
  if(!currentUser) return;
  const today=new Date().toDateString();
  const last=currentUser.lastLogin;
  if(last===today) return;
  const yesterday=new Date(Date.now()-86400000).toDateString();
  currentUser.streak=(last===yesterday)?(currentUser.streak||1)+1:1;
  currentUser.lastLogin=today;
  setUser(currentUser);
}
function saveCurrentUser(){ if(currentUser){ setUser(currentUser); updateLeaderboard(); } }

function addXP(amount){
  currentUser.xp+=amount;
  currentUser.points+=amount;
  const xpPerLevel=100+((currentUser.level-1)*50);
  if(currentUser.xp>=xpPerLevel){
    currentUser.xp-=xpPerLevel;
    currentUser.level++;
    saveCurrentUser();
    return true; // leveled up
  }
  saveCurrentUser();
  return false;
}

function updateLeaderboard(){
  const lb=getLeaderboard();
  const idx=lb.findIndex(e=>e.username===currentUser.username);
  const entry={username:currentUser.username,points:currentUser.points,avatar:currentUser.avatar,level:currentUser.level};
  if(idx>=0) lb[idx]=entry; else lb.push(entry);
  lb.sort((a,b)=>b.points-a.points);
  state.leaderboard=lb.slice(0,20);
  saveState();
}

/* ─── ROUTING ───────────────────────────────── */
let activePage='splash';
const GAME_PAGES=['reading','math','challenge'];
const PAGES_WITH_NAV=['home','profile','rewards','leaderboard'];

function goPage(id){
  playClick();
  if(id==='logout'){ doLogout(); return; }

  const prev=document.getElementById('page-'+activePage);
  const next=document.getElementById('page-'+id);
  if(!next) return;

  if(prev) prev.classList.remove('active');
  next.classList.add('active');
  activePage=id;

  // Nav visibility
  const nav=document.getElementById('bottomNav');
  nav.style.display=PAGES_WITH_NAV.includes(id)?'flex':'none';

  // Update nav active state
  document.querySelectorAll('.nav-item[data-page]').forEach(b=>{
    b.classList.remove('active');
    if(b.dataset.page===id) b.classList.add('active');
  });

  // Page-specific init
  if(id==='home')       initHome();
  if(id==='profile')    initProfile();
  if(id==='rewards')    initRewards();
  if(id==='leaderboard')initLeaderboard();
  if(id==='reading')    initReadingGame();
  if(id==='math')       initMathGame();
  if(id==='challenge')  initChallenge();
}

function confirmExit(dest){
  const inGame=GAME_PAGES.includes(activePage);
  if(inGame){
    stopChallenge();
    showModal('👋','Keluar Game?','Progres soal ini tidak akan disimpan.',()=>goPage(dest));
  } else {
    goPage(dest);
  }
}

/* ─── MODAL ─────────────────────────────────── */
let modalCallback=null;
function showModal(icon,title,msg,cb){
  document.getElementById('modalIcon').textContent=icon;
  document.getElementById('modalTitle').textContent=title;
  document.getElementById('modalMsg').textContent=msg;
  document.getElementById('modalOverlay').style.display='flex';
  modalCallback=cb||null;
}
function closeModal(){
  document.getElementById('modalOverlay').style.display='none';
  if(modalCallback){ const cb=modalCallback; modalCallback=null; cb(); }
}

/* ─── AUTH ──────────────────────────────────── */
function switchTab(tab){
  const tabs=['login','register'];
  tabs.forEach(t=>{
    document.getElementById('form'+cap(t)).style.display=t===tab?'block':'none';
    document.getElementById('tab'+cap(t)).classList.toggle('active',t===tab);
  });
}
function cap(s){ return s.charAt(0).toUpperCase()+s.slice(1); }

function doLogin(){
  const uname=document.getElementById('loginUser').value.trim();
  const pass=document.getElementById('loginPass').value;
  const err=document.getElementById('loginErr');
  if(!uname||!pass){ err.textContent='Isi semua kolom ya! 😊'; return; }
  const users=getUsers();
  if(!users[uname]||users[uname].password!==pass){
    err.textContent='Username atau password salah!'; playWrong(); return;
  }
  err.textContent='';
  state.activeUser=uname;
  saveState();
  currentUser=users[uname];
  checkStreak();
  goPage('home');
  playSuccess();
}

function doRegister(){
  const uname=document.getElementById('regUser').value.trim();
  const email=document.getElementById('regEmail').value.trim();
  const pass=document.getElementById('regPass').value;
  const pass2=document.getElementById('regPass2').value;
  const err=document.getElementById('regErr');
  if(!uname||!email||!pass){ err.textContent='Lengkapi semua kolom! ✏️'; return; }
  if(pass.length<6){ err.textContent='Password minimal 6 karakter!'; return; }
  if(pass!==pass2){ err.textContent='Password tidak cocok! 🔑'; playWrong(); return; }
  const users=getUsers();
  if(users[uname]){ err.textContent='Username sudah dipakai!'; playWrong(); return; }
  err.textContent='';
  const nu=defaultUser(uname,email);
  nu.password=pass;
  setUser(nu);
  state.activeUser=uname;
  saveState();
  currentUser=nu;
  goPage('home');
  playSuccess();
  launchConfetti(1500);
}

function doLogout(){
  stopChallenge();
  state.activeUser=null;
  saveState();
  currentUser=null;
  goPage('auth');
}

/* ─── HOME ──────────────────────────────────── */
function initHome(){
  if(!currentUser) return;
  document.getElementById('greetName').textContent=currentUser.username+'!';
  document.getElementById('homeAvatar').textContent=currentUser.avatar;
  document.getElementById('homePoints').textContent=currentUser.points;
  document.getElementById('homeLevel').textContent=currentUser.level;
  document.getElementById('homeStreak').textContent=currentUser.streak||1;

  const xpPerLevel=100+((currentUser.level-1)*50);
  const pct=Math.min((currentUser.xp/xpPerLevel)*100,100);
  document.getElementById('homeXpBar').style.width=pct+'%';
  document.getElementById('homeXpHint').textContent=`${currentUser.xp} / ${xpPerLevel} XP ke Level ${currentUser.level+1}`;

  const statRead = document.getElementById("statRead");

if(statRead){
   statRead.textContent = data;
}
  document.getElementById('statMath').textContent=currentUser.progress.math||0;
  document.getElementById('statChall').textContent=currentUser.progress.challenge||0;

  checkBadges();
}

/* ─── AVATARS ───────────────────────────────── */
const AVATARS=['🦊','🐸','🐼','🦁','🐰','🐯','🦄','🐙','🐥','🦕','🐻','😸','🦋','🐧','🐢'];

function initProfile(){
  if(!currentUser) return;
  document.getElementById('bigAvatar').textContent=currentUser.avatar;
  document.getElementById('profUser').textContent=currentUser.username;
  document.getElementById('profEmail').textContent=currentUser.email;
  document.getElementById('profPoints').textContent=currentUser.points;
  document.getElementById('profLevel').textContent=currentUser.level;
  document.getElementById('profStreak').textContent=(currentUser.streak||1)+' hari';

  const grid=document.getElementById('avatarGrid');
  grid.innerHTML='';
  AVATARS.forEach(a=>{
    const d=document.createElement('div');
    d.className='avatar-opt'+(a===currentUser.avatar?' selected':'');
    d.textContent=a;
    d.onclick=()=>selectAvatar(a);
    grid.appendChild(d);
  });
}

function selectAvatar(a){
  currentUser.avatar=a;
  saveCurrentUser();
  document.getElementById('bigAvatar').textContent=a;
  document.getElementById('homeAvatar').textContent=a;
  document.querySelectorAll('.avatar-opt').forEach(d=>{
    d.classList.toggle('selected',d.textContent===a);
  });
  playClick();
}

/* ─── REWARDS / BADGES ────────────────────── */
const BADGE_DEFS = [

  {
    id:'reward1',
    icon:'🍭',
    name:'Permen Lolipop',
    tier:'100',
    req:()=>currentUser.points >= 100
  },

  {
    id:'reward2',
    icon:'🎈',
    name:'Balon',
    tier:'200',
    req:()=>currentUser.points >= 200
  },

  {
    id:'reward3',
    icon:'🍦',
    name:'Es Krim Strawberry',
    tier:'300',
    req:()=>currentUser.points >= 300
  },

  {
    id:'reward4',
    icon:'🧸',
    name:'Boneka Lucu',
    tier:'400',
    req:()=>currentUser.points >= 400
  },

  {
    id:'reward5',
    icon:'🎨',
    name:'Kotak Crayon',
    tier:'500',
    req:()=>currentUser.points >= 500
  },

  {
    id:'reward6',
    icon:'🚗',
    name:'Mobil Mainan',
    tier:'600',
    req:()=>currentUser.points >= 600
  },

  {
    id:'reward7',
    icon:'👜',
    name:'Tas',
    tier:'700',
    req:()=>currentUser.points >= 700
  },

  {
    id:'reward8',
    icon:'🚂',
    name:'Kereta Mainan',
    tier:'800',
    req:()=>currentUser.points >= 800
  },

  {
    id:'reward9',
    icon:'🪁',
    name:'Layang-layang',
    tier:'900',
    req:()=>currentUser.points >= 900
  },

  {
    id:'reward10',
    icon:'👑',
    name:'Mahkota Pintar',
    tier:'1000',
    req:()=>currentUser.points >= 1000
  },

  {
    id:'reward11',
    icon:'👒',
    name:'Topi',
    tier:'1100',
    req:()=>currentUser.points >= 1100
  },

  {
    id:'reward12',
    icon:'🍩',
    name:'Donat',
    tier:'1200',
    req:()=>currentUser.points >= 1200
  },

  {
    id:'reward13',
    icon:'👓',
    name:'Kaca Mata',
    tier:'1300',
    req:()=>currentUser.points >= 1300
  },

  {
    id:'reward14',
    icon:'🛴',
    name:'Skuter Anak',
    tier:'1400',
    req:()=>currentUser.points >= 1400
  },

  {
    id:'reward15',
    icon:'🏰',
    name:'Istana Mainan',
    tier:'1500',
    req:()=>currentUser.points >= 1500
  },

  {
    id:'reward16',
    icon:'🎠',
    name:'kuda',
    tier:'1600',
    req:()=>currentUser.points >= 1600
  },

  {
    id:'reward17',
    icon:'🐼',
    name:'Boneka Panda',
    tier:'1700',
    req:()=>currentUser.points >= 1700
  },

  {
    id:'reward18',
    icon:'🎁',
    name:'Hadiah Misteri',
    tier:'1800',
    req:()=>currentUser.points >= 1800
  },

  {
    id:'reward19',
    icon:'🌈',
    name:'Pelangi Ajaib',
    tier:'1900',
    req:()=>currentUser.points >= 1900
  },

  {
    id:'reward20',
    icon:'⭐',
    name:'Bintang Super',
    tier:'2000',
    req:()=>currentUser.points >= 2000
  },

  {
    id:'reward21',
    icon:'🏆',
    name:'Trofi Juara',
    tier:'2100',
    req:()=>currentUser.points >= 2100
  }

];

const TIER_COLORS = {
  100:'#c47f00',
  200:'#d4520a',
  300:'#cc1f1f',
  400:'#1f8c3b',
  500:'#1a5fcc',
  600:'#5c2d9e',
  700:'#c4007a',
  800:'#007a60',
  900:'#b57300',
  1000:'#a07800',
  1100:'#6b4fa0',
  1200:'#cc5500',
  1300:'#007a6e',
  1400:'#8c2010',
  1500:'#005f99',
  1600:'#a07000',
  1700:'#b01880',
  1800:'#6a1fb5',
  1900:'#0077b0',
  2000:'#009b7a',
  2100:'#c0392b'
};

function checkBadges(){
  if(!currentUser) return;
  currentUser.badges=currentUser.badges||[];
  BADGE_DEFS.forEach(bd=>{
    if(!currentUser.badges.includes(bd.id) && bd.req()){
      currentUser.badges.push(bd.id);
    }
  });
  saveCurrentUser();
}

function initRewards(){
  checkBadges();
  const grid=document.getElementById('badgesGrid');
  grid.innerHTML='';
  BADGE_DEFS.forEach(bd=>{
    const unlocked=currentUser.badges.includes(bd.id);
    const el=document.createElement('div');
    el.className='badge-item'+(unlocked?' unlocked':' locked');
    el.innerHTML=`
      <div class="badge-icon">${bd.icon}</div>
      <div class="badge-name">${bd.name}</div>
      <div class="badge-tier" style="color:${TIER_COLORS[bd.tier]}">${bd.tier}</div>
    `;
    grid.appendChild(el);
  });
}

/* ─── LEADERBOARD ───────────────────────────── */
function initLeaderboard(){
  updateLeaderboard();
  const lb=getLeaderboard();
  const body=document.getElementById('lbBody');
  body.innerHTML='';
  const medals=['🥇','🥈','🥉'];
  lb.forEach((e,i)=>{
    const isMe=currentUser&&e.username===currentUser.username;
    const el=document.createElement('div');
    el.className='lb-item'+(isMe?' lb-me':'');
    el.innerHTML=`
      <div class="lb-rank">${medals[i]||('#'+(i+1))}</div>
      <div class="lb-avatar">${e.avatar||'🦊'}</div>
      <div class="lb-name">${e.username}<br><small style="font-weight:600;color:#5a4a7a">Lv.${e.level}</small></div>
      <div class="lb-pts">⭐ ${e.points}</div>
    `;
    body.appendChild(el);
  });
  if(lb.length===0){
    body.innerHTML='<p style="text-align:center;padding:30px;color:#aaa;font-weight:700">Belum ada peringkat. Ayo main! 🎮</p>';
  }
}

/* ════════════════════════════════════════════════
   GAME: MENYUSUN KATA (DRAG & DROP)
════════════════════════════════════════════════ */
const READING_QUESTIONS=[
  {word:'APEL',   emoji:'🍎',hint:'A-P-E-L'},
  {word:'MANGGA', emoji:'🥭',hint:'M-A-N-G-G-A'},
  {word:'PISANG', emoji:'🍌',hint:'P-I-S-A-N-G'},
  {word:'JERUK',  emoji:'🍊',hint:'J-E-R-U-K'},
  {word:'ANGGUR', emoji:'🍇',hint:'A-N-G-G-U-R'},
  {word:'KUCING', emoji:'🐱',hint:'K-U-C-I-N-G'},
  {word:'PANDA', emoji:'🐼',hint:'P-A-N-D-A'},
  {word:'BURUNG', emoji:'🐦',hint:'B-U-R-U-N-G'},
  {word:'KELINCI',emoji:'🐰',hint:'K-E-L-I-N-C-I'},
  {word:'BUKU',   emoji:'📖',hint:'B-U-K-U'},
];

let readingState={};

function shuffle(arr){ return [...arr].sort(()=>Math.random()-.5); }

function initReadingGame(){
  readingState={
    questions:shuffle(READING_QUESTIONS).slice(0,10),
    current:0,score:0,
    answer:[],correct:'',
    letterMap:{}
  };
  document.getElementById('readScore').textContent=0;
  renderReadingQuestion();
}

function renderReadingQuestion(){
  const rs=readingState;
  if(rs.current>=rs.questions.length){
    finishReading(); return;
  }
  const q=rs.questions[rs.current];
  rs.correct=q.word;
  rs.answer=new Array(q.word.length).fill(null);
  rs.letterMap={};

  document.getElementById('readQ').textContent=rs.current+1;
  document.getElementById('readImage').textContent=q.emoji;
  document.getElementById('readHint').textContent=q.hint;

  // Render drop slots
  const dz=document.getElementById('dropZone');
  dz.innerHTML='';
  for(let i=0;i<q.word.length;i++){
    const slot=document.createElement('div');
    slot.className='drop-slot';
    slot.dataset.idx=i;
    slot.ondragover=e=>{e.preventDefault();dz.classList.add('over')};
    slot.ondragleave=()=>dz.classList.remove('over');
    slot.ondrop=e=>{e.preventDefault();dz.classList.remove('over');dropLetter(e,i)};
    slot.onclick=()=>removeFromSlot(i);
    dz.appendChild(slot);
  }

  // Shuffle letters
  const letters=shuffle(q.word.split(''));
  const tray=document.getElementById('lettersTray');
  tray.innerHTML='';
  letters.forEach((l,i)=>{
    const tile=document.createElement('div');
    tile.className='letter-tile';
    tile.textContent=l;
    tile.draggable=true;
    tile.dataset.lid=i;
    tile.ondragstart=e=>{e.dataTransfer.setData('lid',i);tile.classList.add('dragging')};
    tile.ondragend=()=>tile.classList.remove('dragging');
    tile.onclick=()=>tapLetter(i);
    rs.letterMap[i]={el:tile,letter:l,used:false};
    tray.appendChild(tile);
  });
}

function dropLetter(e,slotIdx){
  const lid=parseInt(e.dataTransfer.getData('lid'));
  placeLetterInSlot(lid,slotIdx);
}

function tapLetter(lid){
  const rs=readingState;

  const letter = rs.letterMap[lid].letter;
  speakLetter(letter);

  const emptyIdx=rs.answer.findIndex(x=>x===null);
  if(emptyIdx<0) return;
  placeLetterInSlot(lid,emptyIdx);
}

function placeLetterInSlot(lid,slotIdx){
  const rs=readingState;
  if(rs.answer[slotIdx]!==null){
    // swap: return existing to tray
    const oldLid=rs.answer[slotIdx];
    rs.letterMap[oldLid].used=false;
    rs.letterMap[oldLid].el.classList.remove('used');
    rs.answer[slotIdx]=null;
  }
  const lm=rs.letterMap[lid];
  if(lm.used) return;
  lm.used=true; lm.el.classList.add('used');
  rs.answer[slotIdx]=lid;

  const slot=document.querySelectorAll('.drop-slot')[slotIdx];
  slot.textContent=lm.letter;
  slot.classList.add('filled');
  playClick();
}

function removeFromSlot(slotIdx){
  const rs=readingState;
  const lid=rs.answer[slotIdx];
  if(lid===null) return;
  rs.letterMap[lid].used=false;
  rs.letterMap[lid].el.classList.remove('used');
  rs.answer[slotIdx]=null;
  const slot=document.querySelectorAll('.drop-slot')[slotIdx];
  slot.textContent='';
  slot.classList.remove('filled');
}

function checkReadingAnswer(){
  const rs=readingState;
  if(rs.answer.includes(null)){ showModal('🤔','Belum Selesai','Lengkapi semua huruf dulu ya!',null); return; }
  const typed=rs.answer.map(lid=>rs.letterMap[lid].letter).join('');
  const dz=document.getElementById('dropZone');
  if(typed===rs.correct){
    playSuccess();
    speakWord(rs.correct);
    rs.score+=10;
    document.getElementById('readScore').textContent=rs.score;

    dz.classList.add('flash-correct');
    setTimeout(()=>{dz.classList.remove('flash-correct');rs.current++;renderReadingQuestion();},2000);
  } else {
    playWrong();
    dz.classList.add('flash-wrong');
    setTimeout(()=>dz.classList.remove('flash-wrong'),700);
    showModal('🤔','Jawaban Salah!',`Jawaban yang benar: ${rs.correct}`,()=>{ rs.current++;renderReadingQuestion(); });
  }
}

function finishReading(){
  const rs=readingState;
  currentUser.progress.reading=(currentUser.progress.reading||0)+1;
  const leveled=addXP(rs.score);
  checkBadges();
  if(leveled){
    launchConfetti();
    playLevelUp();
    showModal('🎊','Level Up!',`Kamu naik ke Level ${currentUser.level}!\n+${rs.score} XP`,()=>goPage('home'));
  } else {
    showModal('🎉','Selesai!',`Skor kamu: ${rs.score} poin\n+${rs.score} XP didapat!`,()=>goPage('home'));
    if(rs.score>=80) launchConfetti(1500);
  }
}

/* ════════════════════════════════════════════════
   GAME: BERHITUNG (VISUAL QUIZ)
════════════════════════════════════════════════ */
const MATH_EMOJIS={fruit:['🍎','🍊','🍌','🍇','🍓'],
                   animal:['🐱','🐠','🐸','🐰','🐔']};

let mathState={};

function genMathQuestion(){
  const ops=['+','-'];
  const op=ops[Math.floor(Math.random()*ops.length)];
  let a=1+Math.floor(Math.random()*5);
  let b=1+Math.floor(Math.random()*5);
  if(op==='-'){
    if(b>a){[a,b]=[b,a];}
    // pastikan b tidak sama dengan a agar hasil tidak 0
    while(b===a){ b=1+Math.floor(Math.random()*5); }
    if(b>a){[a,b]=[b,a];}
  }
  const correct=op==='+'?a+b:a-b;
  const emSet=Object.values(MATH_EMOJIS)[Math.floor(Math.random()*2)];
  const em=emSet[Math.floor(Math.random()*emSet.length)];
  // distractors
  const wrong=new Set();
  while(wrong.size<3){
    const d=Math.max(0,correct+(Math.floor(Math.random()*7)-3));
    if(d!==correct) wrong.add(d);
  }
  const choices=shuffle([correct,...wrong]);
  return{a,b,op,correct,em,choices};
}

function initMathGame(){
  mathState={questions:[],current:0,score:0,locked:false};
  for(let i=0;i<10;i++) mathState.questions.push(genMathQuestion());
  document.getElementById('mathScore').textContent=0;
  renderMathQuestion();
}

function renderMathQuestion(){
  const ms=mathState;
  if(ms.current>=ms.questions.length){finishMath();return;}
  const q=ms.questions[ms.current];
  ms.locked=false;
  document.getElementById('mathQ').textContent=ms.current+1;

  // Visuals
  const visDiv=document.getElementById('mathVisuals');
  const groupA=q.em.repeat(q.a);
  const groupB=q.em.repeat(q.b);
  visDiv.textContent=(q.op==='+')?`${groupA} + ${groupB}`:`${groupA} - ${groupB}`;

  document.getElementById('mathEq').textContent=`${q.a} ${q.op} ${q.b} = ?`;
  setTimeout(() => {
  speakMathQuestion(q);
}, 500);

  const choicesDiv=document.getElementById('mathChoices');
  choicesDiv.innerHTML='';
  q.choices.forEach(ch=>{
    const btn=document.createElement('button');
    btn.className='choice-btn';
    btn.textContent=ch;
    btn.onclick=()=>checkMathChoice(ch,q.correct,btn);
    choicesDiv.appendChild(btn);
  });
}

function checkMathChoice(val,correct,btn){
  if(mathState.locked) return;
  mathState.locked=true;
  if(val===correct){
    btn.classList.add('correct');
    playSuccess();
    mathState.score+=10;
    document.getElementById('mathScore').textContent=mathState.score;
    setTimeout(()=>{mathState.current++;renderMathQuestion();},800);
  } else {
    btn.classList.add('wrong');
    // highlight correct
    document.querySelectorAll('.choice-btn').forEach(b=>{
      if(parseInt(b.textContent)===correct) b.classList.add('correct');
    });
    playWrong();
    setTimeout(()=>{mathState.current++;renderMathQuestion();},1100);
  }
}

function finishMath(){
  const ms=mathState;
  currentUser.progress.math=(currentUser.progress.math||0)+1;
  const leveled=addXP(ms.score);
  checkBadges();
  if(leveled){
    launchConfetti();
    playLevelUp();
    showModal('🎊','Level Up!',`Kamu naik ke Level ${currentUser.level}!\n+${ms.score} XP`,()=>goPage('home'));
  } else {
    showModal('🎉','Selesai!',`Skor kamu: ${ms.score} poin\n+${ms.score} XP`,()=>goPage('home'));
    if(ms.score>=80) launchConfetti(1500);
  }
}

/* ════════════════════════════════════════════════
   GAME: CHALLENGE (TIME ATTACK)
════════════════════════════════════════════════ */
let challState={};
let challInterval=null;

function stopChallenge(){
  if(challInterval){ clearInterval(challInterval); challInterval=null; }
}

function initChallenge(){
  stopChallenge();
  challState={
    timeLeft:60,score:0,right:0,
    locked:false,
    readQ:null,readAnswer:[],readLetterMap:{},readCorrect:'',
    mathQ:null,type:'',
  };
  document.getElementById('challengeTimer').textContent=60;
  document.getElementById('challScore').textContent=0;
  document.getElementById('challRight').textContent=0;
  challInterval=setInterval(challTick,1000);
  nextChallQuestion();
}

function challTick(){
  challState.timeLeft--;
  const t=document.getElementById('challengeTimer');
  t.textContent=challState.timeLeft;
  t.style.animation='timerPulse .3s ease';
  setTimeout(()=>t.style.animation='',300);
  if(challState.timeLeft<=10) t.style.background='linear-gradient(135deg,#ff4444,#ff8844)';
  if(challState.timeLeft<=0){ stopChallenge(); finishChallenge(); }
}

function nextChallQuestion(){
  if(challState.timeLeft<=0) return;
  challState.locked=false;
  const type=Math.random()>.5?'reading':'math';
  challState.type=type;
  const area=document.getElementById('challQuestion');
  area.style.animation='';
  void area.offsetWidth;
  area.style.animation='fadeSlide .3s ease';

  if(type==='reading'){
    const q=READING_QUESTIONS[Math.floor(Math.random()*READING_QUESTIONS.length)];
    challState.readCorrect=q.word;
    challState.readAnswer=new Array(q.word.length).fill(null);
    challState.readLetterMap={};

    let html=`<div class="chall-type-badge">📖 Menyusun Kata </div>
      <div class="chall-img">${q.emoji}</div>
      <div class="chall-hint">${q.hint}</div>
      <div class="chall-drop" id="challDrop"></div>
      <div class="chall-tray" id="challTray"></div>`;
    area.innerHTML=html;

    const letters=shuffle(q.word.split(''));
    const tray=document.getElementById('challTray');
    letters.forEach((l,i)=>{
      const tile=document.createElement('div');
      tile.className='chall-letter';
      tile.textContent=l;
      tile.dataset.lid=i;
      tile.onclick=()=>challTapLetter(i);
      challState.readLetterMap[i]={el:tile,letter:l,used:false};
      tray.appendChild(tile);
    });

    const drop=document.getElementById('challDrop');
    for(let i=0;i<q.word.length;i++){
      const slot=document.createElement('div');
      slot.className='chall-slot';
      slot.dataset.idx=i;
      slot.onclick=()=>challRemoveSlot(i);
      drop.appendChild(slot);
    }

  } else {
    const q=genMathQuestion();
    challState.mathQ=q;
    setTimeout(() => {
  speakMathQuestion(q);
}, 500);
    
    const em_row=q.op==='+'?`${q.em.repeat(q.a)} + ${q.em.repeat(q.b)}`:`${q.em.repeat(q.a)} - ${q.em.repeat(q.b)}`;
    let choicesHtml=q.choices.map(c=>`<button class="chall-choice" onclick="challCheckMath(${c},${q.correct})">${c}</button>`).join('');
    area.innerHTML=`
      <div class="chall-type-badge">🔢 Berhitung</div>
      <div class="math-visuals" style="font-size:24px">${em_row}</div>
      <div class="math-equation" style="font-size:20px;margin:8px 0">${q.a} ${q.op} ${q.b} = ?</div>
      <div class="chall-choices">${choicesHtml}</div>`;
  }
}

function challTapLetter(lid){
  const cs=challState;
  const emptyIdx=cs.readAnswer.findIndex(x=>x===null);
  if(emptyIdx<0) return;
  const lm=cs.readLetterMap[lid];
  speakLetter(lm.letter);
  if(lm.used) return;
  lm.used=true; lm.el.style.opacity='.3'; lm.el.style.pointerEvents='none';
  cs.readAnswer[emptyIdx]=lid;
  const slot=document.querySelectorAll('.chall-slot')[emptyIdx];
  slot.textContent=lm.letter; slot.classList.add('filled');
  playClick();

  // auto-check when full
  if(!cs.readAnswer.includes(null)) challCheckReading();
}

function challRemoveSlot(idx){
  const cs=challState;
  const lid=cs.readAnswer[idx];
  if(lid===null) return;
  const lm=cs.readLetterMap[lid];
  lm.used=false; lm.el.style.opacity=''; lm.el.style.pointerEvents='';
  cs.readAnswer[idx]=null;
  const slot=document.querySelectorAll('.chall-slot')[idx];
  slot.textContent=''; slot.classList.remove('filled');
}

function challCheckReading(){
  const cs=challState;
  if(cs.locked) return;
  cs.locked=true;
  const typed=cs.readAnswer.map(lid=>cs.readLetterMap[lid].letter).join('');
  const area=document.getElementById('challQuestion');
  if(typed===cs.readCorrect){
    speakWord(cs.readCorrect);
    cs.score+=15;
    cs.right++;
    cs.score+=15; cs.right++;
    document.getElementById('challScore').textContent=cs.score;
    document.getElementById('challRight').textContent=cs.right;
    playSuccess(); area.classList.add('flash-correct');
    setTimeout(()=>{area.classList.remove('flash-correct');nextChallQuestion();},2000);
  } else {
    playWrong(); area.classList.add('flash-wrong');
    setTimeout(()=>{area.classList.remove('flash-wrong');nextChallQuestion();},600);
  }
}

function challCheckMath(val,correct){
  const cs=challState;
  if(cs.locked) return;
  cs.locked=true;
  const area=document.getElementById('challQuestion');
  if(val===correct){
    cs.score+=10; cs.right++;
    document.getElementById('challScore').textContent=cs.score;
    document.getElementById('challRight').textContent=cs.right;
    playSuccess(); area.classList.add('flash-correct');
    setTimeout(()=>{area.classList.remove('flash-correct');nextChallQuestion();},500);
  } else {
    playWrong(); area.classList.add('flash-wrong');
    setTimeout(()=>{area.classList.remove('flash-wrong');nextChallQuestion();},600);
  }
}

function finishChallenge(){
  const cs=challState;
  currentUser.progress.challenge=(currentUser.progress.challenge||0)+1;
  const leveled=addXP(cs.score);
  checkBadges();
  updateLeaderboard();
  if(cs.score>0) launchConfetti(2000);
  playLevelUp();
  showModal('⚡','Waktu Habis!',
    `Skor: ${cs.score} poin | Benar: ${cs.right}\n+${cs.score} XP${leveled?' | LEVEL UP! 🎊':''}`,
    ()=>goPage('home'));
}

/* ════════════════════════════════════════════════
   SPLASH → AUTH
════════════════════════════════════════════════ */
function runSplash(){
  const fill=document.getElementById('loaderFill');
  const text=document.getElementById('loaderText');
  const msgs=['Memuat dunia seru…','Menyiapkan petualangan…','Hampir siap! 🎉'];
  let pct=0,mi=0;
  const iv=setInterval(()=>{
    pct+=Math.random()*4+1;
    fill.style.width=Math.min(pct,100)+'%';
    if(pct>30&&mi===0){text.textContent=msgs[1];mi=1;}
    if(pct>70&&mi===1){text.textContent=msgs[2];mi=2;}
    if(pct>=100){
      clearInterval(iv);
      setTimeout(()=>{
        document.getElementById('page-splash').classList.remove('active');
        document.getElementById('bottomNav').style.display='none';
        if(currentUser){
          goPage('home');
        } else {
          document.getElementById('page-auth').classList.add('active');
          activePage='auth';
        }
      },400);
    }
  },60);
}

/* ════════════════════════════════════════════════
   BOOT
════════════════════════════════════════════════ */
window.addEventListener('load',()=>{
  loadState();
  loadCurrentUser();

  // Hide nav initially
  document.getElementById('bottomNav').style.display='none';

  // Start splash
  runSplash();

  // Resize confetti canvas to match phone screen
  const canvas=document.getElementById('confettiCanvas');
  const screen=document.getElementById('screen');
  canvas.width=screen.offsetWidth;
  canvas.height=screen.offsetHeight;
});
