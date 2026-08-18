<?php
/**
 * login.php — Đăng nhập Admin Panel & Nhận Token tự động từ Frontend
 */
if (session_status() === PHP_SESSION_NONE) {
    ini_set('session.use_strict_mode', '1');
    session_set_cookie_params([
        'httponly' => true,
        'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
        'samesite' => 'Lax',
    ]);
    session_start();
}

require_once __DIR__ . '/db.php';

// Tải cấu hình môi trường nếu có
$envPath = dirname(__DIR__) . '/env.php';
if (file_exists($envPath)) {
    require_once $envPath;
}

$msg = '';
$email = '';

// ── BẮT ĐẦU: XỬ LÝ TỰ ĐỘNG ĐĂNG NHẬP TỪ FRONTEND GỬI SANG ──────────────────
if ($_SERVER['REQUEST_METHOD'] === 'POST' && !empty($_POST['auto_login_token'])) {
    $token = trim($_POST['auto_login_token']);
    
    $apiBase = function_exists('vnvd_env') ? rtrim((string) vnvd_env('APP_API_BASE_URL', vnvd_env('API_BASE_URL', 'http://127.0.0.1:3000')), '/') : 'http://127.0.0.1:3000';
    $apiUrl = $apiBase . '/api/auth/me';
    
    $ch = curl_init($apiUrl);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_HTTPHEADER, [
        'Authorization: Bearer ' . $token,
        'Content-Type: application/json'
    ]);
    curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);
    
    $response = curl_exec($ch);
    $httpcode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($httpcode == 200 && $response) {
        $data = json_decode($response, true);
        if (isset($data['user']['email'])) {
            $checkEmail = $data['user']['email'];
            $stmt = $pdo->prepare("
                SELECT tk.id AS tai_khoan_id, tk.email, vt.ten_vai_tro, nv.id AS nhan_vien_id, nv.ho_ten, tk.trang_thai
                  FROM tai_khoan tk
                  JOIN vai_tro vt ON vt.id = tk.vai_tro_id
                  JOIN nhan_vien nv ON nv.tai_khoan_id = tk.id
                 WHERE tk.email = :email AND tk.loai_tai_khoan = 'nhan_vien'
                 LIMIT 1
            ");
            $stmt->execute([':email' => $checkEmail]);
            $user = $stmt->fetch();

            if ($user && $user['trang_thai'] === 'hoat_dong') {
                $_SESSION['admin_user'] = [
                    'tai_khoan_id' => $user['tai_khoan_id'],
                    'nhan_vien_id' => $user['nhan_vien_id'],
                    'email'        => $user['email'],
                    'ho_ten'       => $user['ho_ten'],
                    'ten_vai_tro'  => $user['ten_vai_tro'],
                    'last_check'   => time(),
                    'user_agent'   => $_SERVER['HTTP_USER_AGENT'] ?? '',
                ];
                header('Location: index.php');
                exit;
            } else {
                $msg = 'Tài khoản Quản trị của bạn không tồn tại hoặc đã bị khóa!';
            }
        }
    } else {
        $msg = 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
    }
}
// ── KẾT THÚC: XỬ LÝ TỰ ĐỘNG ĐĂNG NHẬP ──────────────────────────────────────

function loginRateLimited(): bool
{
    $file = sys_get_temp_dir() . '/vnvd_login_' . hash('sha256', $_SERVER['REMOTE_ADDR'] ?? 'unknown');
    $now = time();
    $attempts = is_file($file) ? json_decode((string) file_get_contents($file), true) : [];
    $attempts = array_values(array_filter(is_array($attempts) ? $attempts : [], fn($time) => $time > $now - 900));
    $attempts[] = $now;
    file_put_contents($file, json_encode($attempts), LOCK_EX);
    return count($attempts) > 10;
}

function clearLoginAttempts(): void
{
    @unlink(sys_get_temp_dir() . '/vnvd_login_' . hash('sha256', $_SERVER['REMOTE_ADDR'] ?? 'unknown'));
}

// Xử lý Form đăng nhập thủ công
if ($_SERVER['REQUEST_METHOD'] === 'POST' && empty($_POST['auto_login_token'])) {
    $email    = strtolower(trim($_POST['email'] ?? ''));
    $password = $_POST['mat_khau'] ?? '';

    if (loginRateLimited()) {
        $msg = 'Bạn đã thử quá nhiều lần. Vui lòng thử lại sau 15 phút.';
    } elseif (!$email || !$password || strlen($password) > 128) {
        $msg = 'Vui lòng nhập đầy đủ Email và Mật khẩu.';
    } else {
        try {
            $stmt = $pdo->prepare("
                SELECT tk.id AS tai_khoan_id, tk.email, tk.mat_khau_hash, tk.trang_thai, vt.ten_vai_tro, nv.id AS nhan_vien_id, nv.ho_ten
                  FROM tai_khoan tk
                  JOIN vai_tro vt ON vt.id = tk.vai_tro_id
                  JOIN nhan_vien nv ON nv.tai_khoan_id = tk.id
                 WHERE tk.email = :email AND tk.loai_tai_khoan = 'nhan_vien'
                 LIMIT 1
            ");
            $stmt->execute([':email' => $email]);
            $user = $stmt->fetch();

            if (!$user) {
                $msg = 'Email hoặc mật khẩu không chính xác hoặc bạn không có quyền truy cập.';
            } elseif ($user['trang_thai'] !== 'hoat_dong') {
                $msg = 'Tài khoản nhân viên của bạn hiện đã bị khóa.';
            } else {
                $ok = password_verify($password, $user['mat_khau_hash']);

                // Chuyển đổi mã hóa bcrypt nếu đang dùng text thuần
                if (!$ok && $user['mat_khau_hash'] === $password) {
                    $ok = true;
                    $newHash = password_hash($password, PASSWORD_BCRYPT);
                    $updateStmt = $pdo->prepare("UPDATE tai_khoan SET mat_khau_hash = :hash WHERE id = :id");
                    $updateStmt->execute([':hash' => $newHash, ':id' => $user['tai_khoan_id']]);
                }

                if ($ok) {
                    clearLoginAttempts();
                    session_regenerate_id(true);
                    $_SESSION['admin_user'] = [
                        'tai_khoan_id' => $user['tai_khoan_id'],
                        'nhan_vien_id' => $user['nhan_vien_id'],
                        'email'        => $user['email'],
                        'ho_ten'       => $user['ho_ten'],
                        'ten_vai_tro'  => $user['ten_vai_tro'],
                        'last_check'   => time(),
                        'user_agent'   => $_SERVER['HTTP_USER_AGENT'] ?? '',
                    ];
                    header('Location: index.php');
                    exit;
                } else {
                    $msg = 'Email hoặc mật khẩu không chính xác.';
                }
            }
        } catch (PDOException $e) {
            $msg = 'Lỗi kết nối CSDL: ' . $e->getMessage();
        }
    }
}
?>
<!DOCTYPE html>
<html lang="vi">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Đăng nhập | VNVD Admin Panel</title>
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css">
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
    <style>
        body {
            font-family: 'Inter', sans-serif;
            background: linear-gradient(135deg, #0f172a, #1e293b);
            height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            margin: 0;
        }
        .login-card {
            width: 100%;
            max-width: 400px;
            background: #ffffff;
            border-radius: 12px;
            box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.3);
            padding: 2.5rem;
        }
        .brand-logo {
            color: #0d6efd;
            font-size: 1.8rem;
            font-weight: 700;
            text-align: center;
            margin-bottom: 0.5rem;
        }
    </style>
</head>
<body>

<div class="login-card">
    <div class="brand-logo">
        <i class="fa-solid fa-shield-halved me-2"></i>VNVD Admin
    </div>
    <p class="text-center text-muted mb-4" style="font-size: 14px;">Đăng nhập hệ thống quản trị viên</p>

    <?php if ($msg): ?>
        <div class="alert alert-danger py-2" style="font-size: 14px;">
            <i class="fa-solid fa-circle-exclamation me-1"></i><?= htmlspecialchars($msg) ?>
        </div>
    <?php endif; ?>

    <form method="POST" action="login.php">
        <div class="mb-3">
            <label class="form-label fw-semibold" style="font-size: 14px;">Email</label>
            <input type="email" name="email" class="form-control" value="<?= htmlspecialchars($email) ?>" placeholder="admin@vnvd.vn" required autofocus>
        </div>
        <div class="mb-4">
            <label class="form-label fw-semibold" style="font-size: 14px;">Mật khẩu</label>
            <input type="password" name="mat_khau" class="form-control" placeholder="••••••••" required>
        </div>
        <button type="submit" class="btn btn-primary w-100 py-2 fw-semibold">
            <i class="fa-solid fa-right-to-bracket me-1"></i>Đăng nhập
        </button>
    </form>
</div>

</body>
</html>