/**
 * VNVD — Admin Entry Helper
 * Chuyển hướng an toàn kèm Token sang hệ thống Admin Panel (PHP + MySQL).
 */
(function () {
  'use strict';

  function handleAdminClick(e) {
    if (e) e.preventDefault();
    
    // Lấy Token JWT hiện tại
    const token = window.VNVDApi ? window.VNVDApi.getToken() : null;

    if (token) {
      // Tạo Form ẩn để POST token sang login.php (Không lộ trên URL)
      const form = document.createElement('form');
      form.method = 'POST';
      form.action = '../admin_panel/login.php';

      const inputToken = document.createElement('input');
      inputToken.type = 'hidden';
      inputToken.name = 'auto_login_token';
      inputToken.value = token;

      form.appendChild(inputToken);
      document.body.appendChild(form);
      form.submit();
    } else {
      window.location.href = '../admin_panel/login.php';
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const openBtn = document.getElementById('openAdminBtn');
    if (openBtn) {
      openBtn.addEventListener('click', handleAdminClick);
    }
  });
})();