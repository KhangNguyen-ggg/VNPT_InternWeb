<?php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

require_once __DIR__ . '/../db/database.php';

$raw = file_get_contents('php://input');
$data = json_decode($raw, true);

if (!$data) {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'error' => 'Dữ liệu không hợp lệ.']);
    exit;
}

$provider   = trim($data['provider'] ?? 'google');
$email      = trim($data['email'] ?? '');
$firstName  = trim($data['firstName'] ?? '');
$lastName   = trim($data['lastName'] ?? '');
$providerId = trim($data['providerId'] ?? '');

if (empty($email) || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'error' => 'Email không hợp lệ.']);
    exit;
}

if (empty($firstName)) {
    $parts = explode('@', $email);
    $firstName = ucfirst($parts[0]);
}

$hoTen = trim($firstName . ' ' . $lastName);

try {
    $db = new Database();
    
    // 1. Kiểm tra tài khoản đã tồn tại chưa
    $existing = $db->select("SELECT * FROM tai_khoan WHERE email = ? LIMIT 1", [$email]);
    
    if (!empty($existing)) {
        // Tài khoản đã tồn tại
        $tk = $existing[0];
        $taiKhoanId = $tk['id'];
        
        // Cập nhật trạng thái xác thực email
        $db->execute("UPDATE tai_khoan SET da_xac_thuc_email = 1, trang_thai = 'hoat_dong' WHERE id = ?", [$taiKhoanId]);
        
        // Lấy thông tin khách hàng tương ứng
        $khachRows = $db->select("SELECT * FROM khach_hang WHERE tai_khoan_id = ? LIMIT 1", [$taiKhoanId]);
        if (!empty($khachRows)) {
            $khachHangId = $khachRows[0]['id'];
            $fullParts = explode(' ', $khachRows[0]['ho_ten']);
            if (count($fullParts) > 1) {
                $lastName = array_pop($fullParts);
                $firstName = implode(' ', $fullParts);
            } else {
                $firstName = $khachRows[0]['ho_ten'];
                $lastName = '';
            }
        } else {
            // Nếu chưa có hồ sơ khách hàng, tự động tạo mới
            $khachHangId = $db->insert("INSERT INTO khach_hang (tai_khoan_id, ho_ten) VALUES (?, ?)", [$taiKhoanId, $hoTen]);
        }
    } else {
        // 2. Tạo tài khoản mới từ Đăng nhập Xã hội
        $fakePassword = password_hash('SOCIAL_' . strtoupper($provider) . '_' . ($providerId ?: time()), PASSWORD_BCRYPT);
        
        // Chèn vào bảng tai_khoan (vai_tro_id = 4 là khach_hang)
        $taiKhoanId = $db->insert(
            "INSERT INTO tai_khoan (email, mat_khau_hash, loai_tai_khoan, vai_tro_id, trang_thai, da_xac_thuc_email) 
             VALUES (?, ?, 'khach_hang', 4, 'hoat_dong', 1)",
            [$email, $fakePassword]
        );
        
        // Chèn vào bảng khach_hang
        $khachHangId = $db->insert(
            "INSERT INTO khach_hang (tai_khoan_id, ho_ten) VALUES (?, ?)",
            [$taiKhoanId, $hoTen]
        );
    }
    
    $db->close();
    
    // Tạo token xác thực giả lập JWT đơn giản
    $payload = [
        'id' => $taiKhoanId,
        'profile_id' => $khachHangId,
        'email' => $email,
        'role' => 'customer',
        'provider' => $provider,
        'time' => time()
    ];
    $token = 'VNVD_SOCIAL_JWT_' . base64_encode(json_encode($payload));
    
    $user = [
        'id' => $khachHangId,
        'taiKhoanId' => $taiKhoanId,
        'firstName' => $firstName,
        'lastName' => $lastName,
        'email' => $email,
        'role' => 'customer',
        'provider' => $provider
    ];
    
    echo json_encode([
        'status' => 'success',
        'message' => 'Đăng nhập bằng ' . ucfirst($provider) . ' thành công!',
        'token' => $token,
        'user' => $user
    ], JSON_UNESCAPED_UNICODE);
    
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(['status' => 'error', 'error' => 'Lỗi kết nối CSDL: ' . $e->getMessage()]);
}
