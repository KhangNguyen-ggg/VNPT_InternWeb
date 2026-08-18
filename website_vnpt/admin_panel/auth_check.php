<?php
/**
 * auth_check.php — Xác thực đăng nhập Admin Panel với cache và bảo mật nâng cao
 */
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

// HEADER BẢO MẬT
header("X-Frame-Options: DENY");
header("X-Content-Type-Options: nosniff");
header("Referrer-Policy: strict-origin-when-cross-origin");

// 1. Kiểm tra session
if (!isset($_SESSION['admin_user']) || empty($_SESSION['admin_user']['email'])) {
    header('Location: login.php');
    exit;
}

$adminUser = $_SESSION['admin_user'];

// 2. Kiểm tra User Agent (chống session hijacking)
$currentUA = $_SERVER['HTTP_USER_AGENT'] ?? '';
if (isset($adminUser['user_agent']) && $adminUser['user_agent'] !== $currentUA) {
    session_destroy();
    header('Location: login.php');
    exit;
}

// 3. Cache: nếu lần kiểm tra cuối < 5 phút → bỏ qua DB
$now = time();
$cacheExpire = 300; // 5 phút
if (isset($adminUser['last_check']) && ($now - $adminUser['last_check']) < $cacheExpire) {
    // Session vẫn hợp lệ, thoát sớm
    return;
}

// 4. Kiểm tra DB
require_once __DIR__ . '/db.php';

try {
    $stmt = $pdo->prepare("
        SELECT tk.id AS tai_khoan_id, tk.email, tk.trang_thai, 
               vt.ten_vai_tro, nv.id AS nhan_vien_id, nv.ho_ten
          FROM tai_khoan tk
          JOIN vai_tro vt ON vt.id = tk.vai_tro_id
          JOIN nhan_vien nv ON nv.tai_khoan_id = tk.id
         WHERE tk.email = :email 
           AND tk.loai_tai_khoan = 'nhan_vien'
         LIMIT 1
    ");
    $stmt->execute([':email' => $adminUser['email']]);
    $user = $stmt->fetch();

    if (!$user || $user['trang_thai'] !== 'hoat_dong') {
        session_destroy();
        header('Location: login.php');
        exit;
    }

    // Cập nhật session với dữ liệu mới + timestamp
    $_SESSION['admin_user'] = [
        'tai_khoan_id' => $user['tai_khoan_id'],
        'nhan_vien_id' => $user['nhan_vien_id'],
        'email'        => $user['email'],
        'ho_ten'       => $user['ho_ten'],
        'ten_vai_tro'  => $user['ten_vai_tro'],
        'last_check'   => $now,
        'user_agent'   => $currentUA, // cập nhật UA mới (nếu thay đổi)
    ];

} catch (PDOException $e) {
    error_log('Auth Check DB Error: ' . $e->getMessage());
    session_destroy();
    header('Location: login.php?error=system');
    exit;
}