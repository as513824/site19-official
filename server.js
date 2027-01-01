const express = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
// 上传/删除需要的管理口令，部署时请改成自己的，或用环境变量 ADMIN_TOKEN
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || 'site19-admin-2027';

const UPLOAD_DIR = path.join(__dirname, 'uploads');
const META_FILE = path.join(__dirname, 'uploads.json');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

function readMeta() {
  try { return JSON.parse(fs.readFileSync(META_FILE, 'utf8')); }
  catch (e) { return []; }
}
function writeMeta(meta) {
  fs.writeFileSync(META_FILE, JSON.stringify(meta, null, 2), 'utf8');
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) { cb(null, UPLOAD_DIR); },
  filename: function (req, file, cb) {
    const safe = String(file.originalname || 'file').replace(/[^\w.\u4e00-\u9fa5-]/g, '_');
    cb(null, Date.now() + '-' + safe);
  }
});
const upload = multer({ storage, limits: { fileSize: 500 * 1024 * 1024 } });

const app = express();
app.use(express.json());
app.use(express.static(__dirname));
app.use('/uploads', express.static(UPLOAD_DIR));

// 文件列表
app.get('/api/files', function (req, res) {
  const meta = readMeta();
  const list = meta.map(function (m) {
    return { id: m.id, title: m.title, desc: m.desc, name: m.name, size: m.size, time: m.time };
  });
  res.json({ ok: true, files: list });
});

// 上传（需要口令）
app.post('/api/upload', upload.single('file'), function (req, res) {
  const token = (req.body && req.body.token) || '';
  if (token !== ADMIN_TOKEN) return res.status(401).json({ ok: false, error: '口令错误' });
  if (!req.file) return res.status(400).json({ ok: false, error: '未收到文件' });
  const meta = readMeta();
  const item = {
    id: req.file.filename,
    title: (req.body.title || req.file.originalname || '未命名文件').trim(),
    desc: (req.body.desc || '').trim(),
    name: req.file.filename,
    size: req.file.size,
    time: new Date().toISOString()
  };
  meta.unshift(item);
  writeMeta(meta);
  res.json({ ok: true, file: { id: item.id, title: item.title, desc: item.desc, size: item.size } });
});

// 下载
app.get('/download/:id', function (req, res) {
  const meta = readMeta();
  const item = meta.find(function (m) { return m.id === req.params.id; });
  if (!item) return res.status(404).send('文件不存在');
  const p = path.join(UPLOAD_DIR, item.name);
  if (!fs.existsSync(p)) return res.status(404).send('文件已丢失');
  res.download(p, item.title || item.name);
});

// 删除（需要口令）
app.post('/api/delete', function (req, res) {
  const token = (req.body && req.body.token) || '';
  if (token !== ADMIN_TOKEN) return res.status(401).json({ ok: false, error: '口令错误' });
  const meta = readMeta();
  const idx = meta.findIndex(function (m) { return m.id === req.body.id; });
  if (idx < 0) return res.status(404).json({ ok: false, error: '文件不存在' });
  const p = path.join(UPLOAD_DIR, meta[idx].name);
  try { if (fs.existsSync(p)) fs.unlinkSync(p); } catch (e) {}
  meta.splice(idx, 1);
  writeMeta(meta);
  res.json({ ok: true });
});

app.listen(PORT, function () {
  console.log('站点19官网已启动：http://localhost:' + PORT);
});
