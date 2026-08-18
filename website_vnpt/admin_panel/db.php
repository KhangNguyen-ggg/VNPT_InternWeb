<?php
/**
 * db.php — Kết nối PDO đến database website_vnpt (MERGED)
 * Cấu hình kết nối được lấy từ file config.local.php (không đưa lên Git)
 * Nếu không có, dùng biến môi trường hoặc fallback.
 */

// Ưu tiên 1: Load từ config.local.php (nếu có)
$configFile = __DIR__ . '/config.local.php';
if (file_exists($configFile)) {
    $config = include $configFile;
} else {
    // Ưu tiên 2: Biến môi trường (nếu chạy trên hosting hỗ trợ)
    $config = [
        'host' => getenv('DB_HOST') ?: 'localhost',
        'port' => getenv('DB_PORT') ?: '3306',
        'name' => getenv('DB_NAME') ?: 'website_vnpt',
        'user' => getenv('DB_USER') ?: 'root',
        'pass' => getenv('DB_PASSWORD') ?: '',
        'charset' => 'utf8mb4',
    ];
}

// Nếu không có cấu hình, dừng và thông báo lỗi (tránh lộ thông tin)
if (empty($config['host']) || empty($config['user'])) {
    die('<div style="font-family:sans-serif;padding:2rem;color:#dc3545;">
        <h3>⚠️ Thiếu cấu hình kết nối cơ sở dữ liệu</h3>
        <p>Vui lòng tạo file <code>admin_panel/config.local.php</code> với nội dung:</p>
        <pre style="background:#f8f9fa;padding:1rem;border-radius:4px;color:#212529;">
&lt;?php
return [
    \'host\' => \'db-aiven-host\',
    \'port\' => 11935,
    \'name\' => \'defaultdb\',
    \'user\' => \'avnadmin\',
    \'pass\' => \'your_password\',
];
?&gt;
        </pre>
    </div>');
}

$dsn = sprintf(
    'mysql:host=%s;port=%s;dbname=%s;charset=%s',
    $config['host'], $config['port'], $config['name'], $config['charset']
);

$options = [
    PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES   => false,
];

try {
    $pdo = new PDO($dsn, $config['user'], $config['pass'], $options);
} catch (PDOException $e) {
    http_response_code(500);
    die('<div style="font-family:sans-serif;padding:2rem;color:#dc3545;">
        <h3>⚠️ Không thể kết nối cơ sở dữ liệu</h3>
        <p>Kiểm tra thông tin kết nối trong <code>admin_panel/config.local.php</code>.</p>
        <details><summary>Chi tiết lỗi (debug)</summary><pre>' . htmlspecialchars($e->getMessage()) . '</pre></details>
    </div>');
}