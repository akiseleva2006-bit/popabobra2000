const express = require('express');
const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 3000;
const SECRET = 'space_game_secret_2024';

// ---- БАЗА ДАННЫХ ----
const db = new Database('game.db');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS scores (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    username TEXT NOT NULL,
    score INTEGER NOT NULL,
    level INTEGER DEFAULT 1,
    mode TEXT DEFAULT 'normal',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );
`);

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname)));

// ---- MIDDLEWARE: проверка токена ----
function authMiddleware(req, res, next) {
  const token = req.headers['authorization']?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Нет токена' });
  try {
    req.user = jwt.verify(token, SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Неверный токен' });
  }
}

// ---- РЕГИСТРАЦИЯ ----
app.post('/api/register', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Заполни все поля' });
  if (username.length < 3) return res.status(400).json({ error: 'Имя минимум 3 символа' });
  if (password.length < 4) return res.status(400).json({ error: 'Пароль минимум 4 символа' });

  const exists = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  if (exists) return res.status(400).json({ error: 'Имя уже занято' });

  const hash = bcrypt.hashSync(password, 10);
  const result = db.prepare('INSERT INTO users (username, password) VALUES (?, ?)').run(username, hash);
  const token = jwt.sign({ id: result.lastInsertRowid, username }, SECRET, { expiresIn: '7d' });
  res.json({ token, username });
});

// ---- ВХОД ----
app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!user) return res.status(400).json({ error: 'Пользователь не найден' });
  if (!bcrypt.compareSync(password, user.password)) return res.status(400).json({ error: 'Неверный пароль' });
  const token = jwt.sign({ id: user.id, username: user.username }, SECRET, { expiresIn: '7d' });
  res.json({ token, username: user.username });
});

// ---- СОХРАНИТЬ СЧЁТ ----
app.post('/api/score', authMiddleware, (req, res) => {
  const { score, level, mode } = req.body;
  db.prepare('INSERT INTO scores (user_id, username, score, level, mode) VALUES (?, ?, ?, ?, ?)')
    .run(req.user.id, req.user.username, score, level || 1, mode || 'normal');
  res.json({ ok: true });
});

// ---- ТАБЛИЦА ЛИДЕРОВ (топ 10 по лучшему счёту) ----
app.get('/api/leaderboard', (req, res) => {
  const rows = db.prepare(`
    SELECT username, MAX(score) as best_score, MAX(level) as best_level, mode,
           COUNT(*) as games_played
    FROM scores
    GROUP BY user_id
    ORDER BY best_score DESC
    LIMIT 10
  `).all();
  res.json(rows);
});

// ---- ЛИЧНЫЙ РЕКОРД ----
app.get('/api/my-scores', authMiddleware, (req, res) => {
  const rows = db.prepare(`
    SELECT score, level, mode, created_at
    FROM scores WHERE user_id = ?
    ORDER BY score DESC LIMIT 5
  `).all(req.user.id);
  res.json(rows);
});

// ---- СТАРЫЙ ЭНДПОИНТ (совместимость) ----
app.get('/api/highscore', (req, res) => {
  const row = db.prepare('SELECT MAX(score) as highScore FROM scores').get();
  res.json({ highScore: row.highScore || 0 });
});

app.post('/api/highscore', authMiddleware, (req, res) => {
  const { score } = req.body;
  db.prepare('INSERT INTO scores (user_id, username, score) VALUES (?, ?, ?)')
    .run(req.user.id, req.user.username, score);
  res.json({ ok: true });
});

// ---- ЗАПУСК ----
app.listen(PORT, () => {
  console.log(`\n🚀 Сервер запущен: http://localhost:${PORT}`);
  console.log('📦 База данных: game.db');
  console.log('Нажми Ctrl+C чтобы остановить\n');
});
