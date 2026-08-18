/**
 * backend/api/auth.js — Xác thực & phân quyền
 */
const express = require('express');
const router = express.Router();
const { pool } = require('../db/db.js');
const { hashPassword, comparePassword, signToken, requireAuth } = require('./auth-mw');
const { shapeCustomer, shapeAdmin, joinName } = require('./shape');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/* ---------- POST /api/auth/register ---------- */
router.post('/register', async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const { firstName, lastName, email, phone, password } = req.body || {};
    if (!firstName || !String(firstName).trim()) {
      return res.status(400).json({ error: 'Vui lòng nhập họ.' });
    }
    if (!email || !EMAIL_RE.test(email)) {
      return res.status(400).json({ error: 'Email không hợp lệ.' });
    }
    if (!password || String(password).length < 8) {
      return res.status(400).json({ error: 'Mật khẩu tối thiểu 8 ký tự.' });
    }

    const [dup] = await conn.query('SELECT id FROM tai_khoan WHERE email = ? LIMIT 1', [email]);
    if (dup.length) {
      return res.status(409).json({ error: 'Email này đã được đăng ký. Vui lòng đăng nhập hoặc dùng email khác.' });
    }

    await conn.beginTransaction();
    const hash = await hashPassword(password);
    const hoTen = joinName(firstName, lastName);

    const [tkRes] = await conn.query(
      `INSERT INTO tai_khoan (email, mat_khau_hash, loai_tai_khoan, vai_tro_id, trang_thai, da_xac_thuc_email)
       VALUES (?, ?, 'khach_hang', 4, 'hoat_dong', 1)`,
      [email, hash]
    );
    const taiKhoanId = tkRes.insertId;

    const [khRes] = await conn.query(
      `INSERT INTO khach_hang (tai_khoan_id, ho_ten, so_dien_thoai) VALUES (?, ?, ?)`,
      [taiKhoanId, hoTen, phone || null]
    );
    const khachHangId = khRes.insertId;

    await conn.commit();

    const user = {
      id: khachHangId, taiKhoanId,
      firstName: String(firstName).trim(), lastName: String(lastName || '').trim(),
      email, phone: phone || '', role: 'customer',
    };
    const token = signToken({
      id: taiKhoanId, tai_khoan_id: taiKhoanId, profile_id: khachHangId, khach_hang_id: khachHangId,
      loai: 'customer', role: 'customer', email, ho_ten: hoTen
    });
    return res.status(201).json({ token, user });
  } catch (err) {
    await conn.rollback();
    if (err && err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Email hoặc số điện thoại đã tồn tại.' });
    return res.status(500).json({ error: 'Lỗi server khi đăng ký. Vui lòng thử lại.' });
  } finally {
    conn.release();
  }
});

/* ---------- POST /api/auth/social (ĐÃ SỬA LỖI AVATAR) ---------- */
router.post('/social', async (req, res) => {
  const conn = await pool.getConnection();
  try {
    // NHẬN BIẾN avatar TỪ FRONTEND
    const { provider, email, firstName, lastName, providerId, avatar } = req.body || {};
    if (!email || !EMAIL_RE.test(email)) {
      return res.status(400).json({ error: 'Email không hợp lệ.' });
    }

    const fName = String(firstName || 'Social').trim();
    const lName = String(lastName || 'User').trim();
    const hoTen = joinName(fName, lName);
    const pic = avatar || ''; // Chuỗi URL ảnh

    const [existing] = await conn.query('SELECT id FROM tai_khoan WHERE email = ? LIMIT 1', [email]);
    let taiKhoanId;
    let khachHangId;

    if (existing.length) {
      taiKhoanId = existing[0].id;
      // CẬP NHẬT ẢNH VÀO BẢNG TÀI KHOẢN
      await conn.query("UPDATE tai_khoan SET da_xac_thuc_email = 1, trang_thai = 'hoat_dong', hinh_anh_url = ? WHERE id = ?", [pic, taiKhoanId]);
      
      const [khRows] = await conn.query('SELECT id FROM khach_hang WHERE tai_khoan_id = ? LIMIT 1', [taiKhoanId]);
      if (khRows.length) {
        khachHangId = khRows[0].id;
        // CẬP NHẬT ẢNH VÀO BẢNG KHÁCH HÀNG
        await conn.query("UPDATE khach_hang SET avatar_url = ? WHERE id = ?", [pic, khachHangId]);
      } else {
        const [khRes] = await conn.query('INSERT INTO khach_hang (tai_khoan_id, ho_ten, avatar_url) VALUES (?, ?, ?)', [taiKhoanId, hoTen, pic]);
        khachHangId = khRes.insertId;
      }
    } else {
      await conn.beginTransaction();
      const fakeHash = await hashPassword('SOCIAL_' + (provider || 'social') + '_' + (providerId || Date.now()));
      
      const [tkRes] = await conn.query(
        `INSERT INTO tai_khoan (email, mat_khau_hash, loai_tai_khoan, vai_tro_id, trang_thai, da_xac_thuc_email, hinh_anh_url)
         VALUES (?, ?, 'khach_hang', 4, 'hoat_dong', 1, ?)`,
        [email, fakeHash, pic]
      );
      taiKhoanId = tkRes.insertId;

      const [khRes] = await conn.query(
        `INSERT INTO khach_hang (tai_khoan_id, ho_ten, avatar_url) VALUES (?, ?, ?)`,
        [taiKhoanId, hoTen, pic]
      );
      khachHangId = khRes.insertId;
      await conn.commit();
    }

    const user = {
      id: khachHangId, taiKhoanId, firstName: fName, lastName: lName,
      email, role: 'customer', provider: provider || 'social',
      avatar: pic, hinh_anh_url: pic
    };

    // TẠO JWT TOKEN CHUẨN ĐỂ VÀO GIỎ HÀNG KHÔNG BỊ LỖI 401
    const token = signToken({
      id: taiKhoanId, tai_khoan_id: taiKhoanId, profile_id: khachHangId, khach_hang_id: khachHangId,
      loai: 'customer', role: 'customer', email, ho_ten: hoTen, avatar: pic
    });

    return res.status(200).json({ status: 'success', token, user });
  } catch (err) {
    await conn.rollback();
    console.error('POST /api/auth/social:', err);
    return res.status(500).json({ error: 'Lỗi server khi đăng nhập xã hội.' });
  } finally {
    conn.release();
  }
});

/* ---------- POST /api/auth/login ---------- */
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !EMAIL_RE.test(email)) return res.status(400).json({ error: 'Email không hợp lệ.' });
    if (!password) return res.status(400).json({ error: 'Vui lòng nhập mật khẩu.' });

    const [rows] = await pool.query(
      `SELECT tk.id AS tai_khoan_id, tk.email, tk.mat_khau_hash, tk.loai_tai_khoan, tk.trang_thai, tk.vai_tro_id, tk.hinh_anh_url,
              vt.ten_vai_tro, vt.nhom_vai_tro,
              nv.id AS nhan_vien_id, nv.ho_ten AS nv_ho_ten,
              kh.id AS khach_hang_id, kh.ho_ten AS kh_ho_ten, kh.so_dien_thoai AS kh_sdt
         FROM tai_khoan tk
         JOIN vai_tro vt ON vt.id = tk.vai_tro_id
         LEFT JOIN nhan_vien nv ON nv.tai_khoan_id = tk.id
         LEFT JOIN khach_hang kh ON kh.tai_khoan_id = tk.id
        WHERE tk.email = ? LIMIT 1`,
      [email]
    );

    if (!rows.length) return res.status(401).json({ error: 'Email hoặc mật khẩu không đúng.' });
    const row = rows[0];
    if (row.trang_thai === 'khoa') return res.status(403).json({ error: 'Tài khoản đã bị khóa.' });

    let ok = await comparePassword(password, row.mat_khau_hash);
    if (!ok && row.mat_khau_hash === password) {
      ok = true;
      const newHash = await hashPassword(password);
      await pool.query('UPDATE tai_khoan SET mat_khau_hash = ? WHERE id = ?', [newHash, row.tai_khoan_id]);
    }
    if (!ok) return res.status(401).json({ error: 'Email hoặc mật khẩu không đúng.' });

    if (row.loai_tai_khoan === 'nhan_vien') {
      const user = shapeAdmin({
        id: row.nhan_vien_id, tai_khoan_id: row.tai_khoan_id, ho_ten: row.nv_ho_ten || 'Quản trị viên',
        email: row.email, ten_vai_tro: row.ten_vai_tro, hinh_anh_url: row.hinh_anh_url || '',
      });
      const token = signToken({
        id: row.tai_khoan_id, tai_khoan_id: row.tai_khoan_id, profile_id: row.nhan_vien_id, nhan_vien_id: row.nhan_vien_id,
        loai: 'admin', role: user.role, email: user.email, ho_ten: user.firstName + ' ' + user.lastName
      });
      return res.json({ token, user });
    } else {
      const user = shapeCustomer({
        id: row.khach_hang_id, tai_khoan_id: row.tai_khoan_id, ho_ten: row.kh_ho_ten || 'Khách hàng',
        email: row.email, so_dien_thoai: row.kh_sdt, hinh_anh_url: row.hinh_anh_url || '',
      });
      const token = signToken({
        id: row.tai_khoan_id, tai_khoan_id: row.tai_khoan_id, profile_id: row.khach_hang_id, khach_hang_id: row.khach_hang_id,
        loai: 'customer', role: 'customer', email: user.email, ho_ten: user.firstName + ' ' + user.lastName
      });
      return res.json({ token, user });
    }
  } catch (err) {
    return res.status(500).json({ error: 'Lỗi server khi đăng nhập. Vui lòng thử lại.' });
  }
});

/* ---------- GET /api/auth/me ---------- */
router.get('/me', requireAuth, async (req, res) => {
  try {
    const tkId = req.user.tai_khoan_id || req.user.id;
    const [rows] = await pool.query(
      `SELECT tk.id AS tai_khoan_id, tk.email, tk.loai_tai_khoan, tk.trang_thai, tk.hinh_anh_url, vt.ten_vai_tro,
              nv.id AS nhan_vien_id, nv.ho_ten AS nv_ho_ten,
              kh.id AS khach_hang_id, kh.ho_ten AS kh_ho_ten, kh.so_dien_thoai AS kh_sdt
         FROM tai_khoan tk
         JOIN vai_tro vt ON vt.id = tk.vai_tro_id
         LEFT JOIN nhan_vien nv ON nv.tai_khoan_id = tk.id
         LEFT JOIN khach_hang kh ON kh.tai_khoan_id = tk.id
        WHERE tk.id = ? LIMIT 1`,
      [tkId]
    );

    if (!rows.length) return res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
    const row = rows[0];
    if (row.loai_tai_khoan === 'nhan_vien') {
      return res.json({
        user: shapeAdmin({
          id: row.nhan_vien_id, tai_khoan_id: row.tai_khoan_id, ho_ten: row.nv_ho_ten,
          email: row.email, ten_vai_tro: row.ten_vai_tro, hinh_anh_url: row.hinh_anh_url || '',
        })
      });
    }

    return res.json({
      user: shapeCustomer({
        id: row.khach_hang_id, tai_khoan_id: row.tai_khoan_id, ho_ten: row.kh_ho_ten,
        email: row.email, so_dien_thoai: row.kh_sdt, hinh_anh_url: row.hinh_anh_url || '',
      })
    });
  } catch (err) {
    return res.status(500).json({ error: 'Lỗi server.' });
  }
});

/* ---------- PUT /api/auth/me ---------- */
router.put('/me', requireAuth, async (req, res) => {
  // Logic nguyên bản của bạn...
  try {
    const tkId = req.user.tai_khoan_id || req.user.id;
    const { firstName, lastName, phone } = req.body || {};
    const hoTen = joinName(firstName, lastName);
    const [rows] = await pool.query('SELECT loai_tai_khoan FROM tai_khoan WHERE id = ? LIMIT 1', [tkId]);
    if (!rows.length) return res.status(404).json({ error: 'Không tìm thấy tài khoản.' });

    if (rows[0].loai_tai_khoan === 'nhan_vien') {
      await pool.query('UPDATE nhan_vien SET ho_ten = ? WHERE tai_khoan_id = ?', [hoTen, tkId]);
    } else {
      await pool.query('UPDATE khach_hang SET ho_ten = ?, so_dien_thoai = ? WHERE tai_khoan_id = ?', [hoTen, phone || null, tkId]);
    }
    const [after] = await pool.query(`SELECT tk.id AS tai_khoan_id, tk.email, tk.loai_tai_khoan, vt.ten_vai_tro, nv.id AS nhan_vien_id, nv.ho_ten AS nv_ho_ten, kh.id AS khach_hang_id, kh.ho_ten AS kh_ho_ten, kh.so_dien_thoai AS kh_sdt FROM tai_khoan tk JOIN vai_tro vt ON vt.id = tk.vai_tro_id LEFT JOIN nhan_vien nv ON nv.tai_khoan_id = tk.id LEFT JOIN khach_hang kh ON kh.tai_khoan_id = tk.id WHERE tk.id = ? LIMIT 1`, [tkId]);
    const row = after[0];
    const user = row.loai_tai_khoan === 'nhan_vien' ? shapeAdmin({ id: row.nhan_vien_id, tai_khoan_id: row.tai_khoan_id, ho_ten: row.nv_ho_ten, email: row.email, ten_vai_tro: row.ten_vai_tro }) : shapeCustomer({ id: row.khach_hang_id, tai_khoan_id: row.tai_khoan_id, ho_ten: row.kh_ho_ten, email: row.email, so_dien_thoai: row.kh_sdt });
    return res.json({ user });
  } catch (err) { return res.status(500).json({ error: 'Lỗi server khi cập nhật hồ sơ.' }); }
});

/* ---------- PUT /api/auth/password ---------- */
router.put('/password', requireAuth, async (req, res) => {
  // Logic nguyên bản của bạn...
  try {
    const tkId = req.user.tai_khoan_id || req.user.id;
    const { currentPassword, newPassword } = req.body || {};
    const [rows] = await pool.query('SELECT mat_khau_hash FROM tai_khoan WHERE id = ? LIMIT 1', [tkId]);
    if (!rows.length) return res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
    const ok = await comparePassword(currentPassword || '', rows[0].mat_khau_hash);
    if (!ok) return res.status(401).json({ error: 'Mật khẩu hiện tại không chính xác.' });
    const newHash = await hashPassword(newPassword);
    await pool.query('UPDATE tai_khoan SET mat_khau_hash = ? WHERE id = ?', [newHash, tkId]);
    return res.json({ ok: true });
  } catch (err) { return res.status(500).json({ error: 'Lỗi server khi đổi mật khẩu.' }); }
});

module.exports = router; 