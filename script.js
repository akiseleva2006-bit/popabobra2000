// ============================================================
//  КОСМИЧЕСКИЙ СБОРЩИК — полная версия с модами и лабиринтом
// ============================================================

// ---- ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ ----
let selectedMode = 'normal';
let activeMods = new Set();
let bombCharges = 3;

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

let player = { x: 400, y: 250, size: 18, vx: 0, vy: 0, shieldActive: false };
let energy = 800;
let timeLeft = 60;
let score = 0;
let level = 1;
let gameRunning = false;
let lastTime = 0;
let crystals = [];
let blackHoles = [];
let enemies = [];
let particles = [];
let ambientParticles = [];
let sunBurstTime = 0;
let highScore = parseInt(localStorage.getItem('highscore') || '0');
let combo = 0;
let comboTimer = 0;
let levelTransition = false;
let levelTransitionTimer = 0;
let keys = {};
let mouseX = 400, mouseY = 250, mouseActive = false;

// Босс
let boss = null;
let bossHp = 0;
let bossWarning = false;
let bossWarningTimer = 0;

// Лабиринт
let mazeMode = false;
let mazeDots = [];
let mazeWalls = [];
let mazeExit = null;
let mazeDotsTotal = 0;

// ---- РЕЖИМЫ ----
const MODES = {
  easy:   { timeLimit: 90, energyDrain: 0.015, enemySpeed: 0.7, crystalBonus: 1 },
  normal: { timeLimit: 60, energyDrain: 0.03,  enemySpeed: 1.0, crystalBonus: 1 },
  hard:   { timeLimit: 40, energyDrain: 0.06,  enemySpeed: 1.6, crystalBonus: 1.5 },
  maze:   { timeLimit: 90, energyDrain: 0.02,  enemySpeed: 0.8, crystalBonus: 2 }
};

// ---- МЕНЮ ----
function selectMode(mode) {
  selectedMode = mode;
  document.getElementById('modeScreen').style.display = 'none';
  document.getElementById('modScreen').style.display = 'flex';
  // сбросить моды
  activeMods.clear();
  document.querySelectorAll('.mod-btn').forEach(b => b.classList.remove('active'));
}

function toggleMod(mod) {
  if (activeMods.has(mod)) {
    activeMods.delete(mod);
    document.getElementById('mod-' + mod).classList.remove('active');
  } else {
    if (activeMods.size >= 3) { alert('Максимум 3 модификатора!'); return; }
    activeMods.add(mod);
    document.getElementById('mod-' + mod).classList.add('active');
  }
}

function startGameWithMods() {
  document.getElementById('modScreen').style.display = 'none';
  document.getElementById('gameContainer').style.display = 'block';
  mazeMode = selectedMode === 'maze';
  startGame();
}

function goToMenu() {
  document.getElementById('gameOverScreen').classList.add('hidden');
  document.getElementById('gameContainer').style.display = 'none';
  document.getElementById('modeScreen').style.display = 'flex';
}

// ---- РЕКОРД ----
function loadHighScore() {
  highScore = parseInt(localStorage.getItem('highscore') || '0');
  document.getElementById('highscore').textContent = highScore;
}
function saveHighScore(s) {
  if (s > highScore) { highScore = s; localStorage.setItem('highscore', s); document.getElementById('highscore').textContent = highScore; }
}

// ---- ЛАБИРИНТ ----
// Лабиринт задаётся сеткой 20x12 клеток (каждая 40x40)
const CELL = 40;
const MAZE_COLS = 20, MAZE_ROWS = 12;

// Набор лабиринтов (0=путь, 1=стена)
const MAZE_MAPS = [
  // Лабиринт 1
  [
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
    [1,0,0,0,1,0,0,0,0,0,1,0,0,0,0,1,0,0,0,1],
    [1,0,1,0,1,0,1,1,1,0,1,0,1,1,0,1,0,1,0,1],
    [1,0,1,0,0,0,0,0,1,0,0,0,1,0,0,0,0,1,0,1],
    [1,0,1,1,1,1,1,0,1,1,1,1,1,0,1,1,1,1,0,1],
    [1,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,1,1,0,1,0,1,0,1,1,1,1,1,0,1,0,1,1,1,1],
    [1,0,0,0,1,0,0,0,1,0,0,0,1,0,1,0,0,0,0,1],
    [1,0,1,1,1,1,1,1,1,0,1,0,1,0,1,1,1,1,0,1],
    [1,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,1],
    [1,0,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,0,1],
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
  ],
  // Лабиринт 2 — сложнее
  [
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
    [1,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0,0,1],
    [1,0,1,0,1,0,1,0,1,0,1,0,1,0,0,0,1,1,0,1],
    [1,0,0,0,1,0,0,0,1,0,0,0,1,1,1,0,0,0,0,1],
    [1,1,1,1,1,0,1,1,1,1,1,0,1,0,1,1,1,1,0,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,0,1,1,1,1,1,0,1,1,1,0,1,1,1,0,1,1,1,1],
    [1,0,0,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0,0,1],
    [1,1,1,0,1,0,1,1,1,0,1,1,1,0,1,0,1,0,1,1],
    [1,0,0,0,1,0,0,0,0,0,0,0,0,0,1,0,1,0,0,1],
    [1,0,1,1,1,1,1,1,1,1,1,1,1,1,1,0,1,1,0,1],
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
  ]
];

function buildMaze(mapIndex) {
  const map = MAZE_MAPS[mapIndex % MAZE_MAPS.length];
  mazeWalls = [];
  mazeDots = [];
  mazeExit = null;

  for (let r = 0; r < MAZE_ROWS; r++) {
    for (let c = 0; c < MAZE_COLS; c++) {
      const x = c * CELL, y = r * CELL;
      if (map[r][c] === 1) {
        mazeWalls.push({ x, y, w: CELL, h: CELL });
      } else {
        // Точка в центре клетки
        mazeDots.push({ x: x + CELL/2, y: y + CELL/2, collected: false, size: 5 });
      }
    }
  }
  mazeDotsTotal = mazeDots.length;

  // Выход — нижняя правая свободная клетка
  for (let r = MAZE_ROWS-2; r >= 0; r--) {
    for (let c = MAZE_COLS-2; c >= 0; c--) {
      if (map[r][c] === 0) {
        mazeExit = { x: c*CELL+4, y: r*CELL+4, w: CELL-8, h: CELL-8 };
        return;
      }
    }
  }
}

function getMazeFreeStart(mapIndex) {
  const map = MAZE_MAPS[mapIndex % MAZE_MAPS.length];
  for (let r = 1; r < MAZE_ROWS; r++) {
    for (let c = 1; c < MAZE_COLS; c++) {
      if (map[r][c] === 0) return { x: c*CELL + CELL/2, y: r*CELL + CELL/2 };
    }
  }
  return { x: CELL*1.5, y: CELL*1.5 };
}

// ---- ЧАСТИЦЫ ----
function initAmbientParticles() {
  ambientParticles = [];
  for (let i = 0; i < 60; i++) ambientParticles.push(makeAmbient(true));
}
function makeAmbient(rand) {
  return {
    x: rand ? Math.random()*800 : (Math.random()>0.5 ? Math.random()*30 : 770+Math.random()*30),
    y: rand ? Math.random()*500 : Math.random()*500,
    vx: (Math.random()-0.5)*0.5, vy: (Math.random()-0.5)*0.5,
    size: Math.random()*2+0.5, life: Math.random()*200+100,
    color: ['#00ffff','#ff00ff','#ffffff','#00ff88'][Math.floor(Math.random()*4)],
    alpha: Math.random()*0.4+0.1
  };
}
function createParticles(x, y, color, n=15) {
  for (let i=0;i<n;i++) particles.push({x,y,vx:(Math.random()-0.5)*9,vy:(Math.random()-0.5)*9,life:40,maxLife:40,color});
}

// ---- ОБЪЕКТЫ ----
function createCrystal() {
  if (mazeMode) {
    // В лабиринте — случайная свободная позиция
    const free = mazeDots.filter(d=>!d.collected);
    if (!free.length) return null;
    const d = free[Math.floor(Math.random()*free.length)];
    return { x: d.x, y: d.y, size: 12, type: Math.random()>0.7?'big':'normal', color: Math.random()>0.5?'#00ffff':'#ff00ff' };
  }
  return { x: Math.random()*740+30, y: Math.random()*440+30, size: 12, type: Math.random()>0.7?'big':'normal', color: Math.random()>0.5?'#00ffff':'#ff00ff' };
}
function createBlackHole() {
  return { x: Math.random()*720+40, y: Math.random()*420+40, size: 22 };
}
function createEnemy(spd) {
  const side = Math.floor(Math.random()*4);
  let x,y;
  if (side===0){x=Math.random()*800;y=-20;}
  else if(side===1){x=820;y=Math.random()*500;}
  else if(side===2){x=Math.random()*800;y=520;}
  else{x=-20;y=Math.random()*500;}
  return {x,y,size:13,speed:spd,color:'#ff4400',hp:1+Math.floor(level/3)};
}

// ---- КОНФИГ УРОВНЯ ----
function getLevelConfig() {
  const m = MODES[selectedMode];
  const freeze = activeMods.has('freeze') ? 0.5 : 1;
  return {
    crystalCount: mazeMode ? 5 : 8+level*2,
    blackHoleCount: mazeMode ? 0 : 2+Math.floor(level*0.8),
    enemyCount: mazeMode ? Math.min(level,3) : Math.min(level-1,6),
    enemySpeed: m.enemySpeed * (1+level*0.15) * freeze,
    timeLimit: m.timeLimit - (mazeMode?0:level*3>20?20:level*3),
    energyDrain: m.energyDrain + level*0.005,
    bossLevel: mazeMode ? true : level%2===0,
    bossHp: mazeMode ? 4+level*2 : 3+Math.floor(level/2)*2,
    crystalBonus: m.crystalBonus * (activeMods.has('double')?2:1)
  };
}

function spawnBoss(cfg) {
  bossHp = cfg.bossHp;
  bossWarning = false;
  boss = { x:700, y:80, size:36+level*2, vx:0, vy:0, angle:0, pulsePhase:0, maxHp:cfg.bossHp };
  createParticles(boss.x, boss.y, '#ff0000', 40);
}

// ---- ВЗРЫВ (бомба) ----
function triggerBomb() {
  if (!activeMods.has('bomb') || bombCharges <= 0 || !gameRunning) return;
  bombCharges--;
  createParticles(player.x, player.y, '#ffff00', 50);
  // Уничтожаем врагов в радиусе 150
  for (let i=enemies.length-1;i>=0;i--) {
    if (Math.hypot(player.x-enemies[i].x, player.y-enemies[i].y) < 150) {
      createParticles(enemies[i].x, enemies[i].y, '#ff4400', 20);
      enemies.splice(i,1); score += 100;
    }
  }
  if (boss && Math.hypot(player.x-boss.x, player.y-boss.y) < 200) {
    bossHp -= 2;
    createParticles(boss.x, boss.y, '#ff6600', 30);
    if (bossHp <= 0) { score += 500; energy += 150; createParticles(boss.x,boss.y,'#ffff00',60); boss=null; }
  }
  updateModHUD();
}

// ---- HUD МОДОВ ----
function updateModHUD() {
  const el = document.getElementById('activeMods');
  el.innerHTML = '';
  activeMods.forEach(m => {
    const icons = {shield:'🛡️',speed:'⚡',magnet:'🧲',double:'👓',freeze:'❄️',ghost:'👻',bomb:`💣×${bombCharges}`,regen:'💚'};
    const b = document.createElement('div');
    b.className = 'active-mod-badge';
    b.textContent = icons[m]||m;
    if (m==='shield' && !player.shieldActive) b.style.opacity='0.3';
    el.appendChild(b);
  });
}

// ---- СТОЛКНОВЕНИЕ С ПРЕПЯТСТВИЕМ (лабиринт) ----
function collidesWithWall(nx, ny, size) {
  for (const w of mazeWalls) {
    if (nx+size > w.x && nx-size < w.x+w.w && ny+size > w.y && ny-size < w.y+w.h) return true;
  }
  return false;
}

// ---- ОТРИСОВКА ----
function draw() {
  ctx.fillStyle = '#000814';
  ctx.fillRect(0,0,800,500);

  if (mazeMode) {
    drawMaze();
  } else {
    drawSpace();
  }

  // Взрывные частицы
  particles = particles.filter(p => {
    p.x+=p.vx; p.y+=p.vy; p.life--; p.vx*=0.95; p.vy*=0.95;
    ctx.fillStyle=p.color; ctx.globalAlpha=p.life/p.maxLife;
    ctx.fillRect(p.x,p.y,5,5); return p.life>0;
  });
  ctx.globalAlpha=1;

  // Комбо
  if (combo>=2 && comboTimer>0) {
    ctx.fillStyle='#ffff00'; ctx.font=`bold ${16+combo}px Segoe UI`;
    ctx.textAlign='center'; ctx.shadowBlur=12; ctx.shadowColor='#ffff00';
    ctx.fillText(`COMBO x${combo} 🔥`, 400, 490); ctx.shadowBlur=0;
  }

  // Переход уровня
  if (levelTransition) {
    ctx.fillStyle=`rgba(0,0,20,${0.75-levelTransitionTimer/120*0.75})`;
    ctx.fillRect(0,0,800,500);
    ctx.fillStyle='#00ffff'; ctx.font='bold 44px Segoe UI'; ctx.textAlign='center';
    ctx.shadowBlur=25; ctx.shadowColor='#00ffff';
    ctx.fillText(mazeMode?`ЛАБИРИНТ ${level}`:`УРОВЕНЬ ${level}`, 400, 230);
    ctx.font='20px Segoe UI'; ctx.fillStyle='#fff'; ctx.shadowBlur=0;
    ctx.fillText(mazeMode?'Собери все точки и найди выход!':'', 400, 275);
    ctx.shadowBlur=0;
  }

  ctx.textAlign='left';
}

function drawSpace() {
  // Звёзды
  ctx.fillStyle='rgba(255,255,255,0.6)';
  for(let i=0;i<80;i++) ctx.fillRect((i*37)%800,(i*23)%500,1.5,1.5);

  // Фоновые частицы
  ambientParticles.forEach(p=>{
    ctx.globalAlpha=p.alpha*(0.5+Math.sin(Date.now()/400+p.x)*0.5);
    ctx.fillStyle=p.color; ctx.beginPath(); ctx.arc(p.x,p.y,p.size,0,Math.PI*2); ctx.fill();
  });
  ctx.globalAlpha=1;

  // Предупреждение босса
  if (bossWarning && Math.floor(Date.now()/180)%2===0) {
    ctx.fillStyle='rgba(255,0,0,0.1)'; ctx.fillRect(0,0,800,500);
    ctx.fillStyle='#ff2200'; ctx.font='bold 24px Segoe UI'; ctx.textAlign='center';
    ctx.shadowBlur=18; ctx.shadowColor='#ff0000';
    ctx.fillText('⚠  БОСС ПРИБЛИЖАЕТСЯ  ⚠', 400, 42); ctx.shadowBlur=0;
  }

  // Кристаллы
  crystals.forEach(c=>{
    ctx.save(); ctx.translate(c.x,c.y); ctx.rotate(Date.now()/300);
    ctx.fillStyle=c.color; ctx.shadowBlur=20; ctx.shadowColor=c.color;
    ctx.beginPath(); ctx.moveTo(0,-c.size); ctx.lineTo(c.size*.7,c.size*.7); ctx.lineTo(-c.size*.7,c.size*.7); ctx.closePath(); ctx.fill();
    ctx.restore();
  });

  // Чёрные дыры
  blackHoles.forEach(h=>{
    ctx.fillStyle='#0a001f'; ctx.beginPath(); ctx.arc(h.x,h.y,h.size,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle='#ff00ff'; ctx.lineWidth=4; ctx.beginPath(); ctx.arc(h.x,h.y,h.size+8,0,Math.PI*2); ctx.stroke();
  });

  drawEnemies();
  drawBoss();
  drawPlayer();
}

function drawMaze() {
  // Стены
  mazeWalls.forEach(w=>{
    ctx.fillStyle='#0a1a3a';
    ctx.fillRect(w.x,w.y,w.w,w.h);
    ctx.strokeStyle='#00ffff'; ctx.lineWidth=1; ctx.globalAlpha=0.4;
    ctx.strokeRect(w.x,w.y,w.w,w.h); ctx.globalAlpha=1;
  });

  // Выход
  if (mazeExit) {
    const pulse = 0.5+Math.sin(Date.now()/300)*0.5;
    ctx.fillStyle=`rgba(0,255,136,${0.3+pulse*0.3})`;
    ctx.fillRect(mazeExit.x,mazeExit.y,mazeExit.w,mazeExit.h);
    ctx.strokeStyle='#00ff88'; ctx.lineWidth=2;
    ctx.strokeRect(mazeExit.x,mazeExit.y,mazeExit.w,mazeExit.h);
    ctx.fillStyle='#00ff88'; ctx.font='bold 11px Segoe UI'; ctx.textAlign='center';
    ctx.fillText('EXIT', mazeExit.x+mazeExit.w/2, mazeExit.y+mazeExit.h/2+4);
  }

  // Точки
  mazeDots.forEach(d=>{
    if (d.collected) return;
    ctx.fillStyle='#00ffff'; ctx.globalAlpha=0.7;
    ctx.beginPath(); ctx.arc(d.x,d.y,d.size/2,0,Math.PI*2); ctx.fill();
    ctx.globalAlpha=1;
  });

  // Прогресс точек
  const collected = mazeDots.filter(d=>d.collected).length;
  const pct = collected/mazeDotsTotal;
  ctx.fillStyle='rgba(0,0,0,0.5)'; ctx.fillRect(10,10,200,12);
  ctx.fillStyle='#00ffff'; ctx.fillRect(10,10,200*pct,12);
  ctx.strokeStyle='#00ffff88'; ctx.lineWidth=1; ctx.strokeRect(10,10,200,12);
  ctx.fillStyle='#fff'; ctx.font='10px Segoe UI'; ctx.textAlign='left';
  ctx.fillText(`Точки: ${collected}/${mazeDotsTotal}`, 14, 21);

  // Кристаллы
  crystals.forEach(c=>{
    ctx.save(); ctx.translate(c.x,c.y); ctx.rotate(Date.now()/300);
    ctx.fillStyle=c.color; ctx.shadowBlur=15; ctx.shadowColor=c.color;
    ctx.beginPath(); ctx.moveTo(0,-c.size); ctx.lineTo(c.size*.7,c.size*.7); ctx.lineTo(-c.size*.7,c.size*.7); ctx.closePath(); ctx.fill();
    ctx.restore();
  });

  drawEnemies();
  drawBoss();
  drawPlayer();
}

function drawEnemies() {
  enemies.forEach(e=>{
    ctx.save(); ctx.translate(e.x,e.y); ctx.rotate(Date.now()/200);
    ctx.fillStyle=e.color; ctx.shadowBlur=12; ctx.shadowColor='#ff4400';
    ctx.beginPath();
    for(let i=0;i<6;i++){const a=(i/6)*Math.PI*2;const r=i%2===0?e.size:e.size*.5;ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r);}
    ctx.closePath(); ctx.fill(); ctx.restore();
    if(e.hp>1){ctx.fillStyle='#ff4400';ctx.font='bold 9px Segoe UI';ctx.textAlign='center';ctx.fillText('♥'.repeat(e.hp),e.x,e.y-e.size-3);}
  });
}

function drawBoss() {
  if (!boss) return;
  boss.pulsePhase+=0.05;
  const pulse=Math.sin(boss.pulsePhase)*7;
  for(let r=0;r<3;r++){ctx.strokeStyle=`rgba(255,${r*25},0,${0.2+Math.sin(boss.pulsePhase+r)*.12})`;ctx.lineWidth=2;ctx.beginPath();ctx.arc(boss.x,boss.y,boss.size+14+r*11+pulse,0,Math.PI*2);ctx.stroke();}
  const g=ctx.createRadialGradient(boss.x,boss.y,0,boss.x,boss.y,boss.size);
  g.addColorStop(0,'#2a0000');g.addColorStop(.5,'#550000');g.addColorStop(1,'#880000');
  ctx.fillStyle=g; ctx.shadowBlur=40; ctx.shadowColor='#ff0000';
  ctx.beginPath(); ctx.arc(boss.x,boss.y,boss.size+pulse*.3,0,Math.PI*2); ctx.fill(); ctx.shadowBlur=0;
  boss.angle+=0.04;
  const spk=6+Math.floor(level/2);
  for(let i=0;i<spk;i++){const a=boss.angle+(i/spk)*Math.PI*2;ctx.fillStyle='#ff3300';ctx.beginPath();ctx.arc(boss.x+Math.cos(a)*(boss.size+13),boss.y+Math.sin(a)*(boss.size+13),5,0,Math.PI*2);ctx.fill();}
  ctx.fillStyle='#ff0000'; ctx.shadowBlur=12; ctx.shadowColor='#ff0000';
  ctx.beginPath(); ctx.arc(boss.x-11,boss.y-8,7,0,Math.PI*2); ctx.arc(boss.x+11,boss.y-8,7,0,Math.PI*2); ctx.fill();
  ctx.fillStyle='#ffff00'; ctx.beginPath(); ctx.arc(boss.x-11,boss.y-8,3,0,Math.PI*2); ctx.arc(boss.x+11,boss.y-8,3,0,Math.PI*2); ctx.fill();
  ctx.shadowBlur=0;
  const hw=100, hx=boss.x-50, hy=boss.y-boss.size-20;
  ctx.fillStyle='#330000'; ctx.fillRect(hx,hy,hw,8);
  const p=bossHp/boss.maxHp;
  ctx.fillStyle=p>.5?'#ff4400':p>.25?'#ff8800':'#ffff00';
  ctx.fillRect(hx,hy,hw*p,8);
  ctx.strokeStyle='#ff6600'; ctx.lineWidth=1; ctx.strokeRect(hx,hy,hw,8);
  ctx.fillStyle='#ff4400'; ctx.font='bold 11px Segoe UI'; ctx.textAlign='center';
  ctx.fillText(`BOSS  Ур.${level}`, boss.x, hy-4);
}

function drawPlayer() {
  // Щит
  if (activeMods.has('shield') && player.shieldActive) {
    ctx.strokeStyle='#00ffff'; ctx.lineWidth=3; ctx.globalAlpha=0.6;
    ctx.beginPath(); ctx.arc(player.x,player.y,player.size+8,0,Math.PI*2); ctx.stroke();
    ctx.globalAlpha=1;
  }
  // Магнит-аура
  if (activeMods.has('magnet')) {
    ctx.strokeStyle='rgba(255,170,0,0.2)'; ctx.lineWidth=1;
    ctx.beginPath(); ctx.arc(player.x,player.y,80,0,Math.PI*2); ctx.stroke();
  }
  ctx.fillStyle=Date.now()<sunBurstTime?'#ffff00':'#00ffcc';
  ctx.shadowBlur=28; ctx.shadowColor='#00ffff';
  ctx.beginPath(); ctx.arc(player.x,player.y,player.size,0,Math.PI*2); ctx.fill();
  ctx.fillStyle='#000'; ctx.shadowBlur=0;
  ctx.beginPath(); ctx.arc(player.x-6,player.y-5,4,0,Math.PI*2); ctx.arc(player.x+6,player.y-5,4,0,Math.PI*2); ctx.fill();
}

// ---- ОБНОВЛЕНИЕ ----
function update() {
  if (!gameRunning) return;
  const cfg = getLevelConfig();

  if (levelTransition) { levelTransitionTimer--; if(levelTransitionTimer<=0) levelTransition=false; return; }

  // Движение
  const spd = 4.5 * (activeMods.has('speed') ? 1.4 : 1);
  if (keys['w']||keys['arrowup'])    player.vy -= spd*0.28;
  if (keys['s']||keys['arrowdown'])  player.vy += spd*0.28;
  if (keys['a']||keys['arrowleft'])  player.vx -= spd*0.28;
  if (keys['d']||keys['arrowright']) player.vx += spd*0.28;
  if (mouseActive) { player.vx+=(mouseX-player.x)*0.055; player.vy+=(mouseY-player.y)*0.055; }
  player.vx*=0.80; player.vy*=0.80;

  if (mazeMode) {
    // Движение с учётом стен
    const nx = player.x + player.vx;
    const ny = player.y + player.vy;
    if (!collidesWithWall(nx, player.y, player.size-2)) player.x = nx;
    else player.vx = 0;
    if (!collidesWithWall(player.x, ny, player.size-2)) player.y = ny;
    else player.vy = 0;
  } else {
    player.x += player.vx; player.y += player.vy;
  }
  player.x = Math.max(18,Math.min(782,player.x));
  player.y = Math.max(18,Math.min(482,player.y));

  // Фоновые частицы
  for(let i=ambientParticles.length-1;i>=0;i--){
    const p=ambientParticles[i]; p.x+=p.vx; p.y+=p.vy; p.life--;
    if(p.life<=0||p.x<-10||p.x>810||p.y<-10||p.y>510) ambientParticles[i]=makeAmbient(false);
  }
  while(ambientParticles.length<60) ambientParticles.push(makeAmbient(false));

  // Комбо
  if(comboTimer>0) comboTimer--; else combo=0;

  // Регенерация
  if(activeMods.has('regen') && Math.random()<0.016) energy=Math.min(800,energy+2);

  // Босс-предупреждение
  if(bossWarning&&bossWarningTimer>0){bossWarningTimer--;if(bossWarningTimer<=0){bossWarning=false;spawnBoss(cfg);}}

  // Враги
  for(let i=enemies.length-1;i>=0;i--){
    const e=enemies[i];
    const dx=player.x-e.x, dy=player.y-e.y, dist=Math.hypot(dx,dy);
    if(dist>2){e.x+=(dx/dist)*e.speed;e.y+=(dy/dist)*e.speed;}
    if(dist<player.size+e.size-4){
      if(activeMods.has('shield')&&player.shieldActive){
        player.shieldActive=false; createParticles(e.x,e.y,'#00ffff',20);
      } else {
        energy-=40+level*3; createParticles(e.x,e.y,'#ff4400',20);
      }
      enemies.splice(i,1);
      setTimeout(()=>{if(gameRunning)enemies.push(createEnemy(cfg.enemySpeed));},3000);
    }
  }

  // Босс
  if(boss){
    const dx=player.x-boss.x,dy=player.y-boss.y,dist=Math.hypot(dx,dy);
    const bs=0.7+level*0.12;
    if(dist>5){boss.vx+=(dx/dist)*bs*0.1;boss.vy+=(dy/dist)*bs*0.1;}
    boss.vx*=0.90;boss.vy*=0.90;boss.x+=boss.vx;boss.y+=boss.vy;
    boss.x=Math.max(boss.size,Math.min(800-boss.size,boss.x));
    boss.y=Math.max(boss.size,Math.min(500-boss.size,boss.y));
    if(Math.hypot(player.x-boss.x,player.y-boss.y)<player.size+boss.size-6){
      if(activeMods.has('shield')&&player.shieldActive){player.shieldActive=false;}
      else{energy-=60+level*5;}
      createParticles(player.x,player.y,'#ff0000',20);
      const nx=(player.x-boss.x)/Math.hypot(player.x-boss.x,player.y-boss.y);
      const ny=(player.y-boss.y)/Math.hypot(player.x-boss.x,player.y-boss.y);
      player.vx+=nx*12;player.vy+=ny*12;
    }
  }

  // Магнит
  if(activeMods.has('magnet')){
    crystals.forEach(c=>{
      const dx=player.x-c.x,dy=player.y-c.y,dist=Math.hypot(dx,dy);
      if(dist<80&&dist>1){c.x+=(dx/dist)*2.5;c.y+=(dy/dist)*2.5;}
    });
  }

  // Сбор кристаллов
  for(let i=crystals.length-1;i>=0;i--){
    const c=crystals[i];
    if(Math.hypot(player.x-c.x,player.y-c.y)<player.size+c.size){
      const pts=c.type==='big'?45:25;
      const mult=(Date.now()<sunBurstTime?3:1)*cfg.crystalBonus;
      energy+=Math.floor(pts*mult); score+=Math.floor(pts*mult);
      createParticles(c.x,c.y,c.color);
      crystals.splice(i,1);
      const nc=createCrystal(); if(nc) crystals.push(nc);
      combo++; comboTimer=90;
      if(boss){bossHp--;createParticles(boss.x,boss.y,'#ff6600',8);if(bossHp<=0){score+=500+level*100;energy+=150;createParticles(boss.x,boss.y,'#ffff00',60);boss=null;}}
    }
  }

  // Лабиринт: сбор точек
  if(mazeMode){
    for(const d of mazeDots){
      if(!d.collected&&Math.hypot(player.x-d.x,player.y-d.y)<player.size+d.size/2){
        d.collected=true; score+=10; energy=Math.min(800,energy+3);
      }
    }
    // Проверка выхода
    if(mazeExit){
      const allCollected=mazeDots.every(d=>d.collected);
      if(allCollected && !boss &&
        player.x+player.size>mazeExit.x && player.x-player.size<mazeExit.x+mazeExit.w &&
        player.y+player.size>mazeExit.y && player.y-player.size<mazeExit.y+mazeExit.h){
        nextLevel(); return;
      }
    }
  }

  // Чёрные дыры
  if(!activeMods.has('ghost')){
    blackHoles.forEach(h=>{
      if(Math.hypot(player.x-h.x,player.y-h.y)<player.size+h.size-5){
        energy-=30+level*2; createParticles(player.x,player.y,'#ff0088');
      }
    });
  }

  if(Math.random()<0.007&&Date.now()>sunBurstTime) sunBurstTime=Date.now()+4000;
  if(Math.random()<cfg.energyDrain) energy-=2;
  energy=Math.max(0,energy);

  document.getElementById('energy').textContent=Math.floor(energy);
  document.getElementById('time').textContent=timeLeft;
  document.getElementById('levelNum').textContent=level;

  if(!mazeMode&&timeLeft<=0&&energy>0){nextLevel();return;}
  if(energy<=0) endGame();
}

// ---- СЛЕДУЮЩИЙ УРОВЕНЬ ----
function nextLevel() {
  level++;
  const cfg=getLevelConfig();
  timeLeft=cfg.timeLimit; lastTime=0;
  crystals=[];blackHoles=[];enemies=[];boss=null;bossWarning=false;

  if(mazeMode){
    buildMaze(level-1);
    const s=getMazeFreeStart(level-1);
    player.x=s.x; player.y=s.y; player.vx=0; player.vy=0;
    for(let i=0;i<cfg.crystalCount;i++){const c=createCrystal();if(c)crystals.push(c);}
    for(let i=0;i<cfg.enemyCount;i++)enemies.push(createEnemy(cfg.enemySpeed));
    bossWarning=true; bossWarningTimer=150;
  } else {
    for(let i=0;i<cfg.crystalCount;i++)crystals.push(createCrystal());
    for(let i=0;i<cfg.blackHoleCount;i++)blackHoles.push(createBlackHole());
    for(let i=0;i<cfg.enemyCount;i++)enemies.push(createEnemy(cfg.enemySpeed));
    if(cfg.bossLevel){bossWarning=true;bossWarningTimer=150;}
  }

  score+=level*50; energy=Math.min(800,energy+80);
  if(activeMods.has('shield')) player.shieldActive=true;
  levelTransition=true; levelTransitionTimer=120;
}

// ---- УПРАВЛЕНИЕ ----
canvas.addEventListener('mousemove',e=>{
  const r=canvas.getBoundingClientRect();
  mouseX=e.clientX-r.left; mouseY=e.clientY-r.top; mouseActive=true;
});
document.addEventListener('keydown',e=>{
  keys[e.key.toLowerCase()]=true;
  if(e.key===' ') triggerBomb();
  if(['arrowup','arrowdown','arrowleft','arrowright'].includes(e.key.toLowerCase())) mouseActive=false;
});
document.addEventListener('keyup',e=>{ keys[e.key.toLowerCase()]=false; });

// ---- ИГРОВОЙ ЦИКЛ ----
function gameLoop(timestamp){
  if(!lastTime) lastTime=timestamp;
  if(timestamp-lastTime>1000&&gameRunning&&!levelTransition){timeLeft--;lastTime=timestamp;}
  draw(); update();
  requestAnimationFrame(gameLoop);
}

function startGame(){
  document.getElementById('startScreen').classList.add('hidden');
  document.getElementById('gameOverScreen').classList.add('hidden');
  const cfg=getLevelConfig();
  level=1; energy=800; timeLeft=cfg.timeLimit; score=0;
  crystals=[];blackHoles=[];enemies=[];particles=[];
  boss=null;bossWarning=false;combo=0;comboTimer=0;sunBurstTime=0;
  gameRunning=true; lastTime=0; bombCharges=3;
  player.shieldActive=activeMods.has('shield');

  initAmbientParticles();
  loadHighScore();

  if(mazeMode){
    buildMaze(0);
    const s=getMazeFreeStart(0);
    player.x=s.x; player.y=s.y; player.vx=0; player.vy=0;
    for(let i=0;i<cfg.crystalCount;i++){const c=createCrystal();if(c)crystals.push(c);}
    for(let i=0;i<cfg.enemyCount;i++)enemies.push(createEnemy(cfg.enemySpeed));
    bossWarning=true; bossWarningTimer=200;
  } else {
    player.x=400; player.y=250; player.vx=0; player.vy=0;
    for(let i=0;i<cfg.crystalCount;i++)crystals.push(createCrystal());
    for(let i=0;i<cfg.blackHoleCount;i++)blackHoles.push(createBlackHole());
  }

  levelTransition=true; levelTransitionTimer=110;
  updateModHUD();
}

function endGame(){
  gameRunning=false;
  const finalScore=Math.floor(score);
  saveHighScore(finalScore);
  document.getElementById('finalScore').textContent=finalScore;
  // Показать "Новый рекорд!" если побит
  const recMsg=document.getElementById('newRecordMsg');
  if(recMsg) recMsg.style.display = finalScore>=highScore ? 'block' : 'none';
  document.getElementById('gameOverScreen').classList.remove('hidden');
  // Сохранить в БД
  if(typeof saveScoreToServer==='function') saveScoreToServer(finalScore, level, selectedMode);
}

function restartGame(){ startGame(); }

loadHighScore();
requestAnimationFrame(gameLoop);
