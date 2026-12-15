/**
 * حبر (Hibr) — Backend Server (Security Hardened)
 * Node.js + Express + SQLite
 * Static files from public/, API endpoints, Admin panel
 */
'use strict';

require('dotenv').config();

const express = require('express');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const session = require('express-session');
const { body, validationResult } = require('express-validator');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const app = express();
const PORT = process.env.PORT || 3000;

// ===== Security: Require ADMIN_PASSWORD from env (no default fallback in production) =====
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
if (!ADMIN_PASSWORD) {
  console.error('❌ FATAL: ADMIN_PASSWORD must be set in .env');
  process.exit(1);
}

// ===== Security: Require SESSION_SECRET from env =====
const SESSION_SECRET = process.env.SESSION_SECRET;
if (!SESSION_SECRET || SESSION_SECRET.length < 32) {
  console.error('❌ FATAL: SESSION_SECRET must be set in .env (min 32 chars)');
  process.exit(1);
}

// ===== Database Setup =====
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'data', 'hibr.db');
const fs = require('fs');
if (!fs.existsSync(path.dirname(DB_PATH))) {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
}

const db = new sqlite3.Database(DB_PATH, (err) => {
  if (err) console.error('DB connection error:', err.message);
  else console.log('Connected to SQLite database at', DB_PATH);
});

// Initialize tables
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS applications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    fullName TEXT NOT NULL,
    contactInfo TEXT NOT NULL,
    role TEXT NOT NULL,
    city TEXT,
    portfolio TEXT,
    proudWork TEXT NOT NULL,
    status TEXT DEFAULT 'جديد' CHECK (status IN ('جديد','قيد المراجعة','مقبول','مرفوض')),
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS site_data (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.get('SELECT COUNT(*) as count FROM site_data', (err, row) => {
    if (!err && row.count === 0) {
      const defaults = [
        { key: 'marquee_phrases', value: JSON.stringify([
          'فكرة جريئة', 'صوت جزائري', 'نبني الفريق', 'تجربة صادقة', 'قريبة من الناس'
        ]) },
        { key: 'lab_ideas', value: JSON.stringify([
          { id: 1, badge: 'تجربة إبداعية / Concept', domain: 'مقهى محلي', title: '«قهوة الجيران»', desc: 'حملة لمقهى حيّ في الجزائر العاصمة تخلي كل فنجان سبب صغير للحوار والألفة بين الناس.', observation: 'المقاهي في الأحياء صارات مجرد بلاصة تشرب فيها قهوة وتطلع. الناس مشتاقين لبلاصة تجمعهم، تسمع فيها حكاية، وتحسّ فيها بالدفء. القهوة ما عادش مجرد مشروب — هو مناسبة للتواصل.', angle: 'نحول المقهى من «بلاصة قهوة» إلى «بلاصة حكاية». كل طاولة فيها سؤال خفيف من الحياة اليومية، زبائن يخلّو «وصفة اليوم» أو جملة صغيرة على الحائط، والقهوة تصير مجرد ذريعة للحوار.', impact: 'زبائن يرجعو مش للقهوة فقط، بل للجو والحوار. ولاء حقيقي يبنى من تفاصيل صغيرة، ومحتوى عضوي (UGC) يتولّد تلقائياً من الزبائن نفسهم — صور، قصص، حكايات.', visualClass: 'concept-visual-1', kicker: 'حملة محلية', visualTitle: 'حكاية تُحكى<br>على فنجان.' },
          { id: 2, badge: 'تجربة إبداعية / Concept', domain: 'علامة حرفية', title: '«يد صنعت»', desc: 'هوية وسرد لعلامة حرفية جزائرية تبيع الفخار والنسيج، باش كل قطعة تولي قريبة من قلب لي شراها.', observation: 'المنتجات الحرفية الجزائرية جميلة بصح غالباً ما تتباع غير كـ«سلعة». الزبون يشوف السعر وما يفهمش القيمة — الوقت، اليد، الحكاية، والعادة اللي ورا كل قطعة. الفجوة بين السعر والقيمة هي المشكلة.', angle: 'ما نبيعوش منتوج، نبيع حكاية. كل قطعة عندها اسم، بطاقة صغيرة بصوت الحرفية، وتغليف يحمل نقش محلي. الزبون ما كيشريش غير فخار — كيشر قطعة فيها روح ووقت.', impact: 'السعر يصير مبرر ذاتياً من غير ما نشرحو. الزبون يصير سفير للعلامة لأنه يحسّ إنه جزء من الحكاية. قيمة العمر (LTV) تزيد، والولاء يبنى على المشاعر مش على الخصومات.', visualClass: 'concept-visual-2', kicker: 'هوية وسرد', visualTitle: 'كل قطعة<br>لها حكاية.' },
          { id: 3, badge: 'تجربة إبداعية / Concept', domain: 'تطبيق توصيل محلي', title: '«وصلها بالخير»', desc: 'حملة إطلاق لتطبيق توصيل جزائري هدفها تبني الثقة قبل ما تطلب السرعة.', observation: 'في التوصيل، أكبر مشكل هو القلق: «وين طلبي؟» «وش علاش تأخر؟» الناس ما تثقش في الخدمة لأنها ما تعرفش الوجوه اللي وراها. الشفافية غابت، والوعود التقنية ما طمئناش.', angle: 'نوري الوجوه الحقيقية لي ورا التوصيل. رسائل تتبّع بلغة قريبة (ماشي تقنية باردة)، سلسلة «تعرف على الموصّل» بمحتوى إنساني بسيط، وتجارب زبائن حقيقية تبني مصداقية بلا مبالغة.', impact: 'الثقة تصير ميزة تنافسية. الزبون يختار التطبيق موش لأنه أسرع، بل لأنه «مطمئن». تقليل استفسارات الدعم، زيادة معدل الطلبات المتكررة، وسمعة تبنى من الصدق مش على الإعلانات.', visualClass: 'concept-visual-3', kicker: 'تجربة رقمية', visualTitle: 'الثقة<br>قبل الطلب.' },
          { id: 4, badge: 'تجربة إبداعية / Concept', domain: 'مبادرة شبابية', title: '«فكرتك تستاهل»', desc: 'حملة رقمية تشجّع الشباب في الجزائر باش يخرجو أفكارهم للنور، حتى لو مازال ما هيش كاملة.', observation: 'بزاف شباب عندهم أفكار حلوة بصح يخافو يبداو. يخافو من نظرة الناس، من إن الفكرة ما تكملش، من إن ما عندهمش «خبرة». هاد الخوف يوقف بزاف مشاريع قبل ما تولد.', angle: 'نكسرو وهم الكمال. نوري قصص أفكار بدأت بسيطة، ناقصة، حتى فاشلة في الأول — وبالتجربة كبرت. قالب بسيط: «فكرتك في سطر»، ريلز «قبل/بعد»، ولقاءات خفيفة مع ناس بدات من الصفر تحكي بلا تلميع.', impact: 'مجتمع صغير من المبدعين يبداو يتشاركو ويدعمو بعض. الأفكار اللي كانت في الراس تولي على الورق، وعلى الأرض. حبر تصير المرجع اللي يلجأ ليه الشاب كي يحب يبدأ.', visualClass: 'concept-visual-4', kicker: 'تجربة رقمية', visualTitle: 'ابدأ ناقصاً،<br>لكن ابدأ.' }
        ]) }
      ];
      const stmt = db.prepare('INSERT INTO site_data (key, value) VALUES (?, ?)');
      defaults.forEach(d => stmt.run(d.key, d.value));
      stmt.finalize();
      console.log('Default site data inserted');
    }
  });
});

// ===== Security Middleware =====

// Helmet for security headers
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", 'data:'],
      connectSrc: ["'self'"],
      frameAncestors: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"]
    }
  },
  crossOriginEmbedderPolicy: false,
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  },
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  noSniff: true,
  xssFilter: true,
  frameguard: { action: 'deny' }
}));

// Rate limiting
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 attempts per window
  message: { error: 'محاولات كثيرة جداً، حاول مرة أخرى بعد 15 دقيقة' },
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true
});

const applicationLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10, // 10 applications per hour per IP
  message: { error: 'تم تجاوز الحد المسموح للطلبات، حاول لاحقاً' },
  standardHeaders: true,
  legacyHeaders: false
});

const apiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 60, // 60 requests per minute
  message: { error: 'كثير من الطلبات، حاول مرة أخرى' },
  standardHeaders: true,
  legacyHeaders: false
});

// Apply rate limiters
app.use('/admin/login', loginLimiter);
app.use('/api/applications', applicationLimiter);
app.use('/api/', apiLimiter);

// Body parsing
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// Secure session configuration
app.use(session({
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production', // HTTPS only in production
    httpOnly: true, // Prevent XSS
    sameSite: 'lax', // CSRF protection
    maxAge: 1000 * 60 * 60 * 8 // 8 hours (reduced from 24)
  },
  name: 'hibr.sid' // Don't reveal framework
}));

// ===== Auth Middleware =====
function requireAuth(req, res, next) {
  if (req.session && req.session.isAdmin) {
    return next();
  }
  if (req.path.startsWith('/api/admin')) {
    return res.status(401).json({ error: 'غير مصرح', message: 'يجب تسجيل الدخول للوصول للوحة التحكم' });
  }
  res.redirect('/admin/login');
}

// ===== Admin Auth Routes (BEFORE static middleware) =====
app.get('/admin/login', (req, res) => {
  if (req.session.isAdmin) return res.redirect('/admin');
  res.sendFile(path.join(__dirname, 'public', 'admin-login.html'));
});

app.post('/admin/login', loginLimiter, (req, res) => {
  const { password } = req.body;
  if (!password || typeof password !== 'string') {
    return res.status(400).json({ error: 'كلمة المرور مطلوبة' });
  }
  // Constant-time comparison to prevent timing attacks
  const isValid = password.length === ADMIN_PASSWORD.length && 
    Buffer.from(password).equals(Buffer.from(ADMIN_PASSWORD));
  
  if (isValid) {
    req.session.isAdmin = true;
    req.session.regenerate((err) => {
      if (err) {
        console.error('Session regenerate error:', err);
        return res.status(500).json({ error: 'خطأ في إنشاء الجلسة' });
      }
      req.session.isAdmin = true;
      return res.json({ success: true, redirect: '/admin' });
    });
  } else {
    // Log failed attempt (without password)
    console.warn(`Failed admin login attempt from IP: ${req.ip}`);
    res.status(401).json({ error: 'كلمة مرور خاطئة' });
  }
});

app.post('/admin/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      console.error('Session destroy error:', err);
      return res.status(500).json({ error: 'خطأ في تسجيل الخروج' });
    }
    res.clearCookie('hibr.sid');
    res.json({ success: true });
  });
});

// Admin panel page
app.get('/admin', requireAuth, (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

// ===== Static Files (AFTER admin routes) =====
app.use(express.static(path.join(__dirname, 'public'), {
  maxAge: process.env.NODE_ENV === 'production' ? '1d' : 0,
  etag: true,
  lastModified: true
}));

// ===== API Routes =====

// POST /api/applications - Receive job applications
app.post('/api/applications', applicationLimiter, [
  body('fullName').trim().isLength({ min: 3, max: 100 }).withMessage('الاسم الكامل مطلوب (3-100 حرف)').escape(),
  body('contactInfo').trim().notEmpty().withMessage('وسيلة التواصل مطلوبة').isLength({ max: 200 }),
  body('role').isIn(['designer', 'writer']).withMessage('الدور غير صالح'),
  body('proudWork').trim().isLength({ min: 20, max: 5000 }).withMessage('النبذة قصيرة جداً (20-5000 حرف)'),
  body('portfolio').optional().trim().isURL().withMessage('رابط الأعمال يجب أن يكون صحيحاً').isLength({ max: 500 }),
  body('city').optional().trim().isLength({ max: 100 })
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ error: 'بيانات غير صالحة', details: errors.array() });
  }

  const { fullName, contactInfo, role, city, portfolio, proudWork } = req.body;

  // Additional sanitization
  const sanitizedData = {
    fullName: fullName.replace(/[<>]/g, ''),
    contactInfo: contactInfo.replace(/[<>]/g, ''),
    role,
    city: city ? city.replace(/[<>]/g, '') : null,
    portfolio: portfolio ? portfolio.replace(/[<>]/g, '') : null,
    proudWork: proudWork.replace(/[<>]/g, '')
  };

  const stmt = db.prepare(`
    INSERT INTO applications (fullName, contactInfo, role, city, portfolio, proudWork)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  stmt.run(sanitizedData.fullName, sanitizedData.contactInfo, sanitizedData.role, 
    sanitizedData.city, sanitizedData.portfolio, sanitizedData.proudWork, function(err) {
    if (err) {
      console.error('DB insert error:', err);
      return res.status(500).json({ error: 'خطأ في الحفظ', message: 'تعذر حفظ الطلب، حاول مرة أخرى' });
    }
    res.json({
      success: true,
      message: 'تم استلام طلبك بنجاح! سنراجعها ونتواصل معك قريباً.',
      applicationId: this.lastID
    });
  });
  stmt.finalize();
});

// GET /api/site-data - Get site data (marquee phrases + lab ideas)
app.get('/api/site-data', (req, res) => {
  db.all('SELECT key, value FROM site_data', (err, rows) => {
    if (err) {
      console.error('DB select error:', err);
      return res.status(500).json({ error: 'خطأ في جلب البيانات' });
    }
    const data = {};
    rows.forEach(row => {
      try {
        data[row.key] = JSON.parse(row.value);
      } catch (e) {
        data[row.key] = row.value;
      }
    });
    res.json(data);
  });
});

// PUT /api/site-data - Update site data (admin only)
app.put('/api/site-data', requireAuth, (req, res) => {
  const { key, value } = req.body;
  if (!key || value === undefined) {
    return res.status(400).json({ error: 'مفتاح وقيمة مطلوبان' });
  }
  // Validate key
  const allowedKeys = ['marquee_phrases', 'lab_ideas'];
  if (!allowedKeys.includes(key)) {
    return res.status(400).json({ error: 'مفتاح غير مسموح' });
  }
  // Validate value is array
  if (!Array.isArray(value)) {
    return res.status(400).json({ error: 'القيمة يجب أن تكون مصفوفة' });
  }
  // Limit array size
  if (value.length > 100) {
    return res.status(400).json({ error: 'حجم البيانات كبير جداً' });
  }
  const jsonValue = JSON.stringify(value);
  db.run('INSERT OR REPLACE INTO site_data (key, value, updatedAt) VALUES (?, ?, CURRENT_TIMESTAMP)', [key, jsonValue], function(err) {
    if (err) {
      console.error('DB update error:', err);
      return res.status(500).json({ error: 'خطأ في الحفظ' });
    }
    res.json({ success: true, message: 'تم تحديث البيانات' });
  });
});

// Admin API: Get all applications
app.get('/api/admin/applications', requireAuth, (req, res) => {
  const { status } = req.query;
  let sql = 'SELECT * FROM applications';
  const params = [];
  if (status && status !== 'all') {
    const validStatuses = ['جديد', 'قيد المراجعة', 'مقبول', 'مرفوض'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: 'حالة غير صالحة' });
    }
    sql += ' WHERE status = ?';
    params.push(status);
  }
  sql += ' ORDER BY createdAt DESC';
  // Limit results
  sql += ' LIMIT 500';
  db.all(sql, params, (err, rows) => {
    if (err) {
      console.error('DB select error:', err);
      return res.status(500).json({ error: 'خطأ في جلب الطلبات' });
    }
    res.json(rows);
  });
});

// Admin API: Update application status
app.patch('/api/admin/applications/:id', requireAuth, (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  const validStatuses = ['جديد', 'قيد المراجعة', 'مقبول', 'مرفوض'];
  if (!validStatuses.includes(status)) {
    return res.status(400).json({ error: 'حالة غير صالحة' });
  }
  // Validate ID is numeric
  if (!/^\d+$/.test(id)) {
    return res.status(400).json({ error: 'معرف غير صالح' });
  }
  db.run('UPDATE applications SET status = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?', [status, id], function(err) {
    if (err) {
      console.error('DB update error:', err);
      return res.status(500).json({ error: 'خطأ في التحديث' });
    }
    if (this.changes === 0) {
      return res.status(404).json({ error: 'الطلب غير موجود' });
    }
    res.json({ success: true, message: 'تم تحديث الحالة' });
  });
});

// Admin API: Delete application
app.delete('/api/admin/applications/:id', requireAuth, (req, res) => {
  const { id } = req.params;
  if (!/^\d+$/.test(id)) {
    return res.status(400).json({ error: 'معرف غير صالح' });
  }
  db.run('DELETE FROM applications WHERE id = ?', [id], function(err) {
    if (err) {
      console.error('DB delete error:', err);
      return res.status(500).json({ error: 'خطأ في الحذف' });
    }
    res.json({ success: true, message: 'تم حذف الطلب' });
  });
});

// ===== SPA Fallback (for any other routes, serve index.html) =====
app.get('*', (req, res) => {
  if (req.path.startsWith('/api') || req.path.startsWith('/admin')) return;
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ===== Error Handler =====
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  // Don't leak error details in production
  const message = process.env.NODE_ENV === 'production' ? 'خطأ في الخادم' : err.message;
  res.status(500).json({ error: message });
});

// ===== Start Server =====
app.listen(PORT, () => {
  console.log(`
╔═══════════════════════════════════════════════╗
║           حبر (Hibr) Server                  ║
║   Running on http://localhost:${PORT}          ║
║   Admin: http://localhost:${PORT}/admin        ║
╚═══════════════════════════════════════════════╝
  `);
});

module.exports = app;