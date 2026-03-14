const express = require('express');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || '';
const IS_PROD = process.env.NODE_ENV === 'production';

const dbPath = path.join(__dirname, 'tournament.db');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
  db.run(
    `CREATE TABLE IF NOT EXISTS tournaments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      start_date TEXT,
      description TEXT,
      status TEXT NOT NULL DEFAULT 'planned'
    )`
  );

  db.run(
    `CREATE TABLE IF NOT EXISTS players (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT
    )`
  );

  db.run(
    `CREATE TABLE IF NOT EXISTS tournament_players (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tournament_id INTEGER NOT NULL,
      player_id INTEGER NOT NULL,
      UNIQUE(tournament_id, player_id),
      FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE CASCADE,
      FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE
    )`
  );
});

app.use(express.json());

function validateString(value, maxLen) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (trimmed.length > maxLen) {
    return trimmed.slice(0, maxLen);
  }
  return trimmed;
}

function requireAdmin(req, res, next) {
  if (!ADMIN_TOKEN && IS_PROD) {
    return res.status(500).json({ error: 'SERVER_MISCONFIGURED' });
  }
  const token = req.header('x-admin-token');
  if (!token || token !== ADMIN_TOKEN) {
    return res.status(401).json({ error: 'UNAUTHORIZED' });
  }
  return next();
}

function handleDbError(res, err) {
  console.error(err);
  return res.status(500).json({ error: 'DB_ERROR' });
}

const frontendDir = path.join(__dirname, '..', 'frontend');
app.use(express.static(frontendDir));

app.get('/api/tournaments', requireAdmin, (req, res) => {
  db.all('SELECT * FROM tournaments ORDER BY id DESC', [], (err, rows) => {
    if (err) {
      return handleDbError(res, err);
    }
    res.json(rows);
  });
});

app.post('/api/tournaments', requireAdmin, (req, res) => {
  const rawName = typeof req.body?.name === 'string' ? req.body.name : '';
  const rawDescription =
    typeof req.body?.description === 'string' ? req.body.description : '';
  const { startDate } = req.body || {};

  const name = validateString(rawName, 200);
  const description = validateString(rawDescription, 500);

  if (!name) {
    return res.status(400).json({ error: 'NAME_REQUIRED' });
  }

  const stmt =
    'INSERT INTO tournaments (name, start_date, description, status) VALUES (?, ?, ?, ?)';
  db.run(
    stmt,
    [name, startDate || null, description || null, 'planned'],
    function (err) {
      if (err) {
        return handleDbError(res, err);
      }
      db.get(
        'SELECT * FROM tournaments WHERE id = ?',
        [this.lastID],
        (getErr, row) => {
          if (getErr) {
            return handleDbError(res, getErr);
          }
          res.status(201).json(row);
        }
      );
    }
  );
});

app.get('/api/players', requireAdmin, (req, res) => {
  db.all('SELECT * FROM players ORDER BY id DESC', [], (err, rows) => {
    if (err) {
      return handleDbError(res, err);
    }
    res.json(rows);
  });
});

app.post('/api/players', requireAdmin, (req, res) => {
  const rawName = typeof req.body?.name === 'string' ? req.body.name : '';
  const rawEmail = typeof req.body?.email === 'string' ? req.body.email : '';

  const name = validateString(rawName, 200);
  const email = validateString(rawEmail, 320);

  if (!name) {
    return res.status(400).json({ error: 'NAME_REQUIRED' });
  }

  const stmt = 'INSERT INTO players (name, email) VALUES (?, ?)';
  db.run(stmt, [name, email || null], function (err) {
    if (err) {
      return handleDbError(res, err);
    }
    db.get('SELECT * FROM players WHERE id = ?', [this.lastID], (getErr, row) => {
      if (getErr) {
        return handleDbError(res, getErr);
      }
      res.status(201).json(row);
    });
  });
});

app.post('/api/tournaments/:id/players', requireAdmin, (req, res) => {
  const tournamentId = parseInt(req.params.id, 10);
  const { playerId } = req.body;

  if (!Number.isFinite(tournamentId) || !playerId) {
    return res.status(400).json({ error: 'INVALID_INPUT' });
  }

  const stmt =
    'INSERT OR IGNORE INTO tournament_players (tournament_id, player_id) VALUES (?, ?)';
  db.run(stmt, [tournamentId, playerId], function (err) {
    if (err) {
      return handleDbError(res, err);
    }
    if (this.changes === 0) {
      return res.status(200).json({ message: 'ALREADY_ASSIGNED' });
    }
    res.status(201).json({ message: 'ASSIGNED' });
  });
});

app.use((req, res) => {
  res.sendFile(path.join(frontendDir, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

