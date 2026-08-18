const express = require('express');
const router = express.Router();
const { pool } = require('../db/db');
const { requireAuth } = require('./auth-mw');

function cleanSlug(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function dateText(value, withTime = true) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(date).replace(',', '');
}

router.get('/menu', async (_req, res) => {
  try {
    const [menus] = await pool.query('SELECT * FROM menu WHERE trang_thai = 1 ORDER BY menu_cha_id, thu_tu ASC');
    const [categories] = await pool.query(
      "SELECT id, ten, slug FROM danh_muc_bai_viet WHERE slug != 'chua-duoc-phan-loai' AND ten NOT LIKE '%Chưa được phân loại%' ORDER BY id ASC"
    );
    return res.json({ menus, categories });
  } catch (error) {
    console.error('GET /api/content/menu:', error);
    return res.status(500).json({ error: 'Không tải được menu.' });
  }
});

router.get('/products', async (_req, res) => {
  try {
    const [products] = await pool.query(
      "SELECT * FROM san_pham WHERE trang_thai = 'dang_ban' ORDER BY id DESC"
    );
    return res.json({ products });
  } catch (error) {
    console.error('GET /api/content/products:', error);
    return res.status(500).json({ error: 'Không tải được sản phẩm.' });
  }
});

router.get('/search', async (req, res) => {
  const query = String(req.query.q || '').trim();
  if (query.length < 2) return res.json({ status: 'success', data: [] });

  try {
    const keyword = `%${query}%`;
    const [rows] = await pool.query(
      `SELECT ma_san_pham AS id, ten_san_pham AS title, mo_ta_ngan AS description, 'san_pham' AS type
         FROM san_pham WHERE trang_thai = 'dang_ban' AND (ten_san_pham LIKE ? OR mo_ta_ngan LIKE ?)
         ORDER BY luot_ban DESC LIMIT 4`,
      [keyword, keyword]
    );
    const [posts] = await pool.query(
      `SELECT slug AS id, tieu_de AS title, tom_tat AS description, 'bai_viet' AS type
         FROM bai_viet WHERE trang_thai = 'da_dang' AND (tieu_de LIKE ? OR tom_tat LIKE ?) LIMIT 3`,
      [keyword, keyword]
    );
    const [pages] = await pool.query(
      `SELECT slug AS id, tieu_de AS title, mo_ta AS description, 'trang_tinh' AS type
         FROM trang_tinh WHERE tieu_de LIKE ? OR mo_ta LIKE ? LIMIT 2`,
      [keyword, keyword]
    );
    return res.json({ status: 'success', data: [...rows, ...posts, ...pages] });
  } catch (error) {
    console.error('GET /api/content/search:', error);
    return res.status(500).json({ error: 'Không thể tìm kiếm.' });
  }
});

router.get('/pages', async (req, res) => {
  const rawSlug = String(req.query.slug || '').trim();
  if (!rawSlug) return res.status(400).json({ status: 'error', message: 'Slug không hợp lệ' });
  const slug = cleanSlug(rawSlug);

  try {
    const [posts] = await pool.query(
      `SELECT b.id, b.tieu_de, b.slug, b.tom_tat, b.noi_dung, b.anh_bia, b.ngay_xuat_ban,
              c.ten AS ten_danh_muc, nv.ho_ten AS ten_tac_gia
         FROM bai_viet b
         LEFT JOIN danh_muc_bai_viet c ON c.id = b.danh_muc_bai_viet_id
         LEFT JOIN nhan_vien nv ON nv.id = b.tac_gia_id
        WHERE b.slug = ? OR b.slug = ? OR b.id = ? LIMIT 1`,
      [rawSlug, slug, Number.isInteger(Number(rawSlug)) ? Number(rawSlug) : 0]
    );
    if (posts.length) {
      const post = posts[0];
      const [related] = await pool.query(
        `SELECT id, tieu_de, slug, tom_tat, anh_bia, ngay_xuat_ban FROM bai_viet
          WHERE trang_thai IN ('da_dang', 'xuat_ban', 'published', 'cong_khai') AND id != ?
          ORDER BY ngay_xuat_ban DESC, id DESC LIMIT 5`,
        [post.id]
      );
      return res.json({
        status: 'success', type: 'post', data: {
          id: post.id, title: post.tieu_de, subtitle: post.tom_tat, noi_dung: post.noi_dung,
          anh_bia: post.anh_bia, danh_muc: post.ten_danh_muc || 'Tin tức',
          tac_gia: post.ten_tac_gia || 'BQT VNVD', ngay_xuat_ban: dateText(post.ngay_xuat_ban),
          related_posts: related.map(item => ({
            id: item.id, title: item.tieu_de, slug: item.slug, tom_tat: item.tom_tat,
            anh_bia: item.anh_bia, ngay_xuat_ban: dateText(item.ngay_xuat_ban),
          })),
        },
      });
    }

    const [categories] = await pool.query('SELECT id, ten, slug FROM danh_muc_bai_viet WHERE slug = ? OR slug = ? LIMIT 1', [rawSlug, slug]);
    const isNews = categories.length || ['thong-cao-bao-chi', 'blog-cong-nghe', 'su-kien', 'tin-tuc'].includes(slug);
    if (isNews) {
      const category = categories[0];
      const title = category?.ten || ({ 'thong-cao-bao-chi': 'Thông cáo báo chí', 'blog-cong-nghe': 'Blog công nghệ', 'su-kien': 'Sự kiện' }[slug] || 'Tin tức & Thông tin');
      const params = [];
      let where = "b.trang_thai IN ('da_dang', 'xuat_ban', 'published', 'cong_khai')";
      if (category && slug !== 'tin-tuc') {
        where += ' AND b.danh_muc_bai_viet_id = ?';
        params.push(category.id);
      }
      const [categoryPosts] = await pool.query(
        `SELECT b.id, b.tieu_de, b.slug, b.tom_tat, b.anh_bia, b.ngay_xuat_ban, c.ten AS ten_danh_muc, nv.ho_ten AS ten_tac_gia
           FROM bai_viet b LEFT JOIN danh_muc_bai_viet c ON c.id = b.danh_muc_bai_viet_id
           LEFT JOIN nhan_vien nv ON nv.id = b.tac_gia_id WHERE ${where} ORDER BY b.ngay_xuat_ban DESC, b.id DESC`,
        params
      );
      const [allCategories] = await pool.query("SELECT id, ten, slug FROM danh_muc_bai_viet WHERE slug != 'chua-duoc-phan-loai' AND ten NOT LIKE '%Chưa được phân loại%' ORDER BY id ASC");
      return res.json({
        status: 'success', type: 'category', data: {
          title, subtitle: 'Kiến thức, sự kiện và thông cáo báo chí mới nhất từ VNVD', categories: allCategories,
          posts: categoryPosts.map(item => ({
            id: item.id, title: item.tieu_de, slug: item.slug, tom_tat: item.tom_tat, anh_bia: item.anh_bia,
            danh_muc: item.ten_danh_muc || 'Tin tức', tac_gia: item.ten_tac_gia || 'BQT VNVD', ngay_xuat_ban: dateText(item.ngay_xuat_ban),
          })),
        },
      });
    }

    const [pages] = await pool.query(
      `SELECT t.tieu_de, t.mo_ta, t.icon, t.ma_san_pham, s.gia_niem_yet FROM trang_tinh t
       LEFT JOIN san_pham s ON t.ma_san_pham = s.ma_san_pham WHERE t.slug = ? OR t.slug = ? LIMIT 1`,
      [rawSlug, slug]
    );
    if (pages.length) {
      const page = pages[0];
      return res.json({ status: 'success', type: 'page', data: {
        title: page.tieu_de, subtitle: page.mo_ta, icon: page.icon, ma_san_pham: page.ma_san_pham, gia_niem_yet: page.gia_niem_yet,
      } });
    }
    return res.status(404).json({ status: 'error', message: 'Không tìm thấy trang hoặc bài viết' });
  } catch (error) {
    console.error('GET /api/content/pages:', error);
    return res.status(500).json({ error: 'Không tải được nội dung.' });
  }
});

router.post('/consultations', async (req, res) => {
  const { name, phone, email = '', service = 'dich_vu_so', message = '' } = req.body || {};
  if (!String(name || '').trim() || !String(phone || '').trim()) {
    return res.status(400).json({ status: 'error', message: 'Vui lòng nhập đầy đủ Họ tên và Số điện thoại liên hệ!' });
  }
  try {
    let customerId = req.user?.khach_hang_id || null;
    if (!customerId && (email || phone)) {
      const [customers] = await pool.query(
        `SELECT kh.id FROM khach_hang kh LEFT JOIN tai_khoan tk ON tk.id = kh.tai_khoan_id
          WHERE kh.so_dien_thoai = ? OR (tk.email = ? AND tk.email != '') LIMIT 1`,
        [phone, email]
      );
      customerId = customers[0]?.id || null;
    }
    const content = [
      'KHÁCH HÀNG ĐĂNG KÝ TƯ VẤN BẮT ĐẦU NGAY', `- Tên/Doanh nghiệp: ${name}`, `- Số điện thoại: ${phone}`,
      ...(email ? [`- Email doanh nghiệp: ${email}`] : []), `- Dịch vụ quan tâm: ${service}`,
      ...(message ? [`- Nội dung cần tư vấn: ${message}`] : []),
    ].join('\n');
    await pool.query(
      "INSERT INTO yeu_cau_ho_tro (khach_hang_id, tieu_de, noi_dung, loai_yeu_cau, trang_thai, created_at) VALUES (?, ?, ?, 'khac', 'moi', NOW())",
      [customerId, `Yêu cầu tư vấn Chuyển đổi số (${String(service).toUpperCase()})`, content]
    );
    return res.status(201).json({ status: 'success', message: 'Ghi nhận yêu cầu thành công! VNPT sẽ phản hồi cho bạn trong thời gian sớm nhất.' });
  } catch (error) {
    console.error('POST /api/content/consultations:', error);
    return res.status(500).json({ status: 'error', message: 'Không thể ghi nhận yêu cầu.' });
  }
});

router.get('/testimonials', async (_req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, khach_hang_id, ho_ten_nguoi_danh_gia, chuc_vu_cong_ty, ten_dich_vu, so_sao, tieu_de, noi_dung, phan_hoi_admin, ngay_phan_hoi_admin, created_at
         FROM danh_gia_san_pham WHERE trang_thai_duyet = 'da_duyet' ORDER BY created_at DESC LIMIT 30`
    );
    return res.json({ status: 'success', data: rows.map(item => ({
      id: item.id, khach_hang_id: item.khach_hang_id || null, name: item.ho_ten_nguoi_danh_gia || 'Khách hàng VNVD',
      initials: String(item.ho_ten_nguoi_danh_gia || 'KH').slice(0, 2).toUpperCase(), company: item.chuc_vu_cong_ty || 'Đối tác Doanh nghiệp',
      service: item.ten_dich_vu || 'Cloud Enterprise', stars: Number(item.so_sao), title: item.tieu_de || '', content: item.noi_dung || '',
      admin_reply: item.phan_hoi_admin || '', admin_reply_time: dateText(item.ngay_phan_hoi_admin), created_at: dateText(item.created_at, false),
    })) });
  } catch (error) {
    console.error('GET /api/content/testimonials:', error);
    return res.status(500).json({ error: 'Không tải được đánh giá.' });
  }
});

router.post('/testimonials', async (req, res) => {
  const { name, company = '', service = 'Cloud Enterprise', rating = 5, title = '', content } = req.body || {};
  const customerId = req.user?.khach_hang_id || null;
  if (!String(name || '').trim() || !String(content || '').trim()) {
    return res.status(400).json({ status: 'error', message: 'Vui lòng nhập họ tên và nội dung đánh giá.' });
  }
  try {
    const [result] = await pool.query(
      `INSERT INTO danh_gia_san_pham (khach_hang_id, ho_ten_nguoi_danh_gia, chuc_vu_cong_ty, ten_dich_vu, so_sao, tieu_de, noi_dung, trang_thai_duyet, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'da_duyet', NOW())`,
      [customerId, name.trim(), company.trim(), service.trim(), Math.max(1, Math.min(5, Number(rating) || 5)), title.trim(), content.trim()]
    );
    return res.status(201).json({ status: 'success', id: result.insertId });
  } catch (error) {
    console.error('POST /api/content/testimonials:', error);
    return res.status(500).json({ status: 'error', message: 'Không thể gửi đánh giá.' });
  }
});

router.delete('/testimonials/:id', requireAuth, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT khach_hang_id FROM danh_gia_san_pham WHERE id = ? LIMIT 1', [req.params.id]);
    if (!rows.length || (req.user.loai !== 'admin' && Number(rows[0].khach_hang_id) !== Number(req.user.khach_hang_id))) {
      return res.status(403).json({ error: 'Bạn không có quyền xóa nhận xét này.' });
    }
    await pool.query('DELETE FROM danh_gia_san_pham WHERE id = ?', [req.params.id]);
    return res.json({ status: 'success' });
  } catch (error) {
    console.error('DELETE /api/content/testimonials:', error);
    return res.status(500).json({ error: 'Không thể xóa đánh giá.' });
  }
});

module.exports = router;
