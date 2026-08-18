<?php
/**
 * db.php — Kết nối PDO đến database website_vnpt (MERGED)
 *
 * Cách dùng trong các file khác:
 *   require_once __DIR__ . '/db.php';
 *   // Biến $pdo đã sẵn sàng
 *
 * Bảo mật: Không hiển thị lỗi chi tiết trong production.
 * Hỗ trợ debug qua APP_DEBUG trong .env
 */

// ── Load biến môi trường nếu có ──────────────────────────
$envPath = __DIR__ . '/../.env';
if (file_exists($envPath)) {
    $lines = file($envPath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    foreach ($lines as $line) {
        if (strpos(trim($line), '#') === 0) continue;
        list($key, $value) = explode('=', $line, 2);
        $_ENV[trim($key)] = trim($value);
        putenv(trim($key) . '=' . trim($value));
    }
}

// ── Cấu hình kết nối ────────────────────────────────────────
define('DB_HOST',    $_ENV['DB_HOST'] ?? 'localhost');
define('DB_PORT',    $_ENV['DB_PORT'] ?? '3306');
define('DB_NAME',    $_ENV['DB_NAME'] ?? 'website_vnpt');
define('DB_USER',    $_ENV['DB_USER'] ?? 'root');
define('DB_PASS',    $_ENV['DB_PASSWORD'] ?? '');
define('DB_CHARSET', 'utf8mb4');

// ── Chế độ debug ───────────────────────────────────────────
$isDebug = (isset($_ENV['APP_DEBUG']) && $_ENV['APP_DEBUG'] === 'true');

if ($isDebug) {
    error_reporting(E_ALL);
    ini_set('display_errors', 1);
} else {
    error_reporting(0);
    ini_set('display_errors', 0);
}

// ── Tạo kết nối PDO ────────────────────────────────────────
$dsn = sprintf(
    'mysql:host=%s;port=%s;dbname=%s;charset=%s',
    DB_HOST, DB_PORT, DB_NAME, DB_CHARSET
);

$options = [
    PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES   => false,
];

try {
    $pdo = new PDO($dsn, DB_USER, DB_PASS, $options);
} catch (PDOException $e) {
    // Ghi log lỗi vào file
    $logDir = __DIR__ . '/../logs';
    if (!is_dir($logDir)) {
        mkdir($logDir, 0755, true);
    }
    $logFile = $logDir . '/db_errors.log';
    $message = date('Y-m-d H:i:s') . ' - ' . $e->getMessage() . PHP_EOL;
    file_put_contents($logFile, $message, FILE_APPEND);

    if ($isDebug) {
        // Hiển thị chi tiết lỗi khi debug
        die('<div style="font-family:sans-serif;padding:2rem;color:#dc3545;">
            <h3>⚠️ Lỗi kết nối cơ sở dữ liệu</h3>
            <p><strong>Debug mode:</strong></p>
            <pre style="background:#f8f9fa;padding:1rem;border-radius:4px;overflow:auto;">' . htmlspecialchars($e->getMessage()) . '</pre>
            <p><small>Vui lòng kiểm tra cấu hình DB trong file .env hoặc biến môi trường.</small></p>
        </div>');
    } else {
        // Hiển thị thông báo chung khi production
        http_response_code(500);
        die('<div style="font-family:sans-serif;padding:2rem;color:#dc3545;">
            <h3>⚠️ Không thể kết nối cơ sở dữ liệu</h3>
            <p>Vui lòng liên hệ quản trị viên để xử lý.</p>
        </div>');
    }
}

// ── Optional: lưu trạng thái kết nối để kiểm tra ──────────
$dbConnected = true;