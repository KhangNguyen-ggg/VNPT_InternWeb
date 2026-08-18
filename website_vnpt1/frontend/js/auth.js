/**
 * VNVD — Auth Module (kết nối backend + fallback localStorage)
 * Handles: Login, Register, Logout, User menu, Password strength, Form validation, Social Login
 */
(function () {
  'use strict';

  /* ---- DOM refs ---- */
  const loginModal      = document.getElementById('loginModal');
  const registerModal   = document.getElementById('registerModal');
  const modalOverlay    = document.getElementById('modalOverlay');
  const openLoginBtn    = document.getElementById('openLogin');
  const openRegisterBtn = document.getElementById('openRegister');
  const closeLoginBtn   = document.getElementById('closeLogin');
  const closeRegisterBtn= document.getElementById('closeRegister');
  const switchToReg     = document.getElementById('switchToRegister');
  const switchToLog     = document.getElementById('switchToLogin');
  const authBtns        = document.getElementById('authBtns');
  const userMenu        = document.getElementById('userMenu');
  const userAvatarBtn   = document.getElementById('userAvatarBtn');
  const userDropdown    = document.getElementById('userDropdown');
  const userAvatarCircle= document.getElementById('userAvatarCircle');
  const userDisplayName = document.getElementById('userDisplayName');
  const userDropdownName= document.getElementById('userDropdownName');
  const userDropdownEmail=document.getElementById('userDropdownEmail');
  const logoutBtn       = document.getElementById('logoutBtn');
  const loginForm       = document.getElementById('loginForm');
  const registerForm    = document.getElementById('registerForm');
  const loginError      = document.getElementById('loginError');
  const registerError   = document.getElementById('registerError');
  const pwStrengthFill  = document.getElementById('pwStrengthFill');
  const pwStrengthLabel = document.getElementById('pwStrengthLabel');
  const regPassword     = document.getElementById('regPassword');

  /* ---- Backend availability ---- */
  const Api = window.VNVDApi || null;
  async function backendReady() {
    if (!Api) return false;
    if (Api.available === null) {
      try { await Api.detect(); } catch (_e) { }
    }
    return !!Api.available;
  }

  /* ---- Helpers ---- */
  function showToast(msg, isError = false) {
    const toast = document.getElementById('toast');
    const toastMsg = document.getElementById('toastMsg');
    if (!toast || !toastMsg) return;
    toastMsg.textContent = msg;
    toast.style.background = isError ? '#E53E3E' : '';
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
  }

  function setFieldError(inputId, errId, msg) {
    const input = document.getElementById(inputId);
    const err   = document.getElementById(errId);
    if (input) input.classList.toggle('error', !!msg);
    if (err)   err.textContent = msg || '';
  }

  function clearErrors(...errIds) {
    errIds.forEach(id => {
      const el = document.getElementById(id);
      if (el) el.textContent = '';
    });
    document.querySelectorAll('.auth-input-wrap input.error').forEach(el => el.classList.remove('error'));
  }

  /* ---- localStorage helpers ---- */
  function getUsers() {
    try { return JSON.parse(localStorage.getItem('vnvd_users') || '[]'); }
    catch { return []; }
  }
  function saveUsers(users) {
    localStorage.setItem('vnvd_users', JSON.stringify(users));
  }
  function getCurrentUser() {
    try {
      const raw = localStorage.getItem('vnvd_user') || sessionStorage.getItem('vnvd_user') || 'null';
      return JSON.parse(raw);
    } catch { return null; }
  }
  function setCurrentUser(user, remember) {
    localStorage.removeItem('vnvd_user');
    sessionStorage.removeItem('vnvd_user');
    if (!user) return;
    const store = remember ? localStorage : sessionStorage;
    store.setItem('vnvd_user', JSON.stringify(user));
  }
  function isAdmin() {
    const u = getCurrentUser();
    return !!(u && (u.role === 'admin' || u.role === 'quan_tri_vien'));
  }
  window.VNVDAuth = { getCurrentUser, setCurrentUser, isAdmin, getUsers };

  /* ---- Modal open/close ---- */
  function openModal(modal) {
    if (!modal) return;
    modal.style.display = 'flex';
    modal.classList.add('open');
    modalOverlay?.classList.add('active');
    document.body.style.overflow = 'hidden';
  }
  function closeModal(modal) {
    modal?.classList.remove('open');
    const anyOpen = document.querySelector('.auth-modal.open');
    if (!anyOpen) {
      modalOverlay?.classList.remove('active');
      document.body.style.overflow = '';
      setTimeout(() => { modal.style.display = 'none'; }, 300);
    }
  }
  function closeAllModals() {
    closeModal(loginModal);
    closeModal(registerModal);
  }

  /* ---- UI state: logged in / out ---- */
  function updateAuthUI() {
    const user = getCurrentUser();
    if (user && (user.trang_thai === 'khoa' || user.status === 'khoa' || user.is_locked)) {
      document.getElementById('logoutBtn')?.click();
      alert('⚠️ Tài khoản của bạn đã bị Quản trị viên khóa. Hệ thống tự động đăng xuất!');
      return;
    }
    
    if (user) {
      authBtns && (authBtns.style.display = 'none');
      userMenu && (userMenu.style.display = 'flex');
      
      const initials = ((user.firstName || user.ho_ten || '')[0] + (user.lastName || '')[0]).toUpperCase() || 'U';
      const avatarUrl = user.avatar || user.hinh_anh_url || user.avatar_url || '';
      
      if (userAvatarCircle) {
        if (avatarUrl) {
          let finalSrc = avatarUrl;
          if (!avatarUrl.startsWith('http') && !avatarUrl.startsWith('../') && !avatarUrl.startsWith('/')) {
            finalSrc = '../' + avatarUrl;
          }
          // CHỐNG LỖI 403 TỪ GOOGLE/FACEBOOK
          userAvatarCircle.innerHTML = `<img src="${finalSrc}" alt="Avatar" referrerpolicy="no-referrer" style="width:100%;height:100%;border-radius:50%;object-fit:cover;border:none;outline:none;">`;
          userAvatarCircle.style.background = 'transparent';
          userAvatarCircle.style.color = 'transparent';
        } else {
          userAvatarCircle.innerHTML = '';
          userAvatarCircle.style.background = '';
          userAvatarCircle.style.color = '';
          userAvatarCircle.textContent = initials;
        }
      }
      
      const fullName = `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.ho_ten || user.email;
      const email = (user.email || '').toLowerCase();
      const rawRole = user.role || user.ten_vai_tro || '';
      const isStaff = (user.loai_tai_khoan === 'nhan_vien') || 
                      email.endsWith('@vnvd.vn') || email.includes('admin') || 
                      ['admin', 'quan_tri_vien', 'bien_tap_vien', 'nhan_vien_ban_hang', 'quan_ly', 'editor', 'staff'].includes(rawRole);

      let roleLabel = 'Khách hàng';
      if (rawRole === 'admin' || rawRole === 'quan_tri_vien' || email.includes('admin')) {
        roleLabel = 'Quản trị viên';
      } else if (rawRole === 'bien_tap_vien' || rawRole === 'editor' || email.includes('editor')) {
        roleLabel = 'Biên tập viên';
      } else if (rawRole === 'nhan_vien_ban_hang' || rawRole === 'quan_ly' || email.includes('manager')) {
        roleLabel = 'NV Bán hàng';
      } else if (isStaff) {
        roleLabel = 'Nhân viên';
      }

      if (userDisplayName) userDisplayName.textContent = fullName;
      if (userDropdownName) {
        userDropdownName.innerHTML = `${fullName} <span class="role-badge ${isStaff ? 'admin' : 'customer'}">${roleLabel}</span>`;
      }
      if (userDropdownEmail) userDropdownEmail.textContent = user.email;

      document.body.classList.toggle('is-admin', isStaff);
      const adminBtn = document.getElementById('openAdminBtn');
      if (adminBtn) { adminBtn.style.setProperty('display', isStaff ? 'flex' : 'none', 'important'); }
    } else {
      authBtns && (authBtns.style.display = 'flex');
      userMenu && (userMenu.style.display = 'none');
      document.body.classList.remove('is-admin');
    }
    
    document.dispatchEvent(new CustomEvent('vnvd:authchange'));
    if (window.lucide) lucide.createIcons();
  }

  /* ---- Password strength ---- */
  function checkPasswordStrength(pw) {
    let score = 0;
    if (pw.length >= 8)  score++;
    if (pw.length >= 12) score++;
    if (/[A-Z]/.test(pw)) score++;
    if (/[0-9]/.test(pw)) score++;
    if (/[^A-Za-z0-9]/.test(pw)) score++;

    const levels = [
      { label: 'Rất yếu',  color: '#E53E3E', pct: '20%' },
      { label: 'Yếu',      color: '#ED8936', pct: '40%' },
      { label: 'Trung bình',color: '#ECC94B', pct: '60%' },
      { label: 'Mạnh',     color: '#48BB78', pct: '80%' },
      { label: 'Rất mạnh', color: '#38A169', pct: '100%' },
    ];
    const lvl = levels[Math.min(score, 4)];
    if (pwStrengthFill) {
      pwStrengthFill.style.width = pw.length ? lvl.pct : '0%';
      pwStrengthFill.style.background = lvl.color;
    }
    if (pwStrengthLabel) {
      pwStrengthLabel.textContent = pw.length ? lvl.label : 'Độ mạnh mật khẩu';
      pwStrengthLabel.style.color = pw.length ? lvl.color : '';
    }
    return score;
  }

  /* ---- Toggle password visibility ---- */
  document.querySelectorAll('.toggle-pw').forEach(btn => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.target || btn.getAttribute('data-target');
      const input = document.getElementById(targetId);
      if (!input) return;
      const isText = input.type === 'text';
      input.type = isText ? 'password' : 'text';
      btn.innerHTML = isText
        ? '<i class="fa-solid fa-eye text-muted" style="font-size:13px;"></i>'
        : '<i class="fa-solid fa-eye-slash text-muted" style="font-size:13px;"></i>';
    });
  });

  /* ---- Login form ---- */
  loginForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearErrors('loginEmailErr', 'loginPasswordErr');
    if (loginError) loginError.style.display = 'none';

    const email    = document.getElementById('loginEmail')?.value.trim();
    const password = document.getElementById('loginPassword')?.value;
    let valid = true;

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFieldError('loginEmail', 'loginEmailErr', 'Email không hợp lệ'); valid = false;
    }
    if (!password || password.length < 6) {
      setFieldError('loginPassword', 'loginPasswordErr', 'Mật khẩu tối thiểu 6 ký tự'); valid = false;
    }
    if (!valid) return;

    const submitBtn = document.getElementById('loginSubmit');
    if (submitBtn) { submitBtn.disabled = true; submitBtn.classList.add('loading'); }
    const finish = () => { if (submitBtn) { submitBtn.disabled = false; submitBtn.classList.remove('loading'); } };
    
    if (await backendReady()) {
      const remember = !!document.getElementById('rememberMe')?.checked;
      try {
        const { token, user } = await Api.login(email, password);
        Api.setToken(token, remember);
        setCurrentUser(user, remember);
        localStorage.setItem('vnvd_login_signal', Date.now().toString()); 
        
        finish();
        updateAuthUI();
        closeAllModals();
        loginForm.reset();
        showToast(`Chào mừng trở lại, ${user.firstName || user.email}! 👋`);

        document.dispatchEvent(new CustomEvent('vnvd:authchange'));

        // Reload lại để lấy JWT mới chuẩn bị vào giỏ hàng
        // setTimeout(() => window.location.reload(), 1500);
      } catch (err) {
        finish();
        if (loginError) { loginError.textContent = err.message || 'Email hoặc mật khẩu không đúng.'; loginError.style.display = 'block'; }
      }
    }
  });

  /* ---- Register form ---- */
  registerForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearErrors('regFirstNameErr','regLastNameErr','regEmailErr','regPhoneErr','regPasswordErr','regConfirmPasswordErr','agreeTermsErr');
    if (registerError) registerError.style.display = 'none';

    const firstName = document.getElementById('regFirstName')?.value.trim();
    const lastName  = document.getElementById('regLastName')?.value.trim();
    const email     = document.getElementById('regEmail')?.value.trim();
    const phone     = document.getElementById('regPhone')?.value.trim();
    const password  = document.getElementById('regPassword')?.value;
    const confirm   = document.getElementById('regConfirmPassword')?.value;
    const agreed    = document.getElementById('agreeTerms')?.checked;
    let valid = true;

    if (!firstName) { setFieldError('regFirstName','regFirstNameErr','Vui lòng nhập họ'); valid = false; }
    if (!lastName)  { setFieldError('regLastName','regLastNameErr','Vui lòng nhập tên'); valid = false; }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setFieldError('regEmail','regEmailErr','Email không hợp lệ'); valid = false; }
    if (!password || password.length < 8) { setFieldError('regPassword','regPasswordErr','Mật khẩu tối thiểu 8 ký tự'); valid = false; }
    if (password !== confirm) { setFieldError('regConfirmPassword','regConfirmPasswordErr','Mật khẩu xác nhận không khớp'); valid = false; }
    if (!agreed) { setFieldError('agreeTerms','agreeTermsErr','Bạn cần đồng ý với điều khoản'); valid = false; }
    if (!valid) return;

    const submitBtn = document.getElementById('registerSubmit');
    if (submitBtn) { submitBtn.disabled = true; submitBtn.classList.add('loading'); }
    const finish = () => { if (submitBtn) { submitBtn.disabled = false; submitBtn.classList.remove('loading'); } };

    if (await backendReady()) {
      try {
        const { token, user } = await Api.register({ firstName, lastName, email, phone, password });
        finish();
        if (token && Api) Api.setToken(token, true);
        setCurrentUser(user, true);
        localStorage.setItem('vnvd_login_signal', Date.now().toString());
        
        updateAuthUI();
        closeAllModals();
        registerForm.reset();
        checkPasswordStrength('');
        showToast(`Đăng ký thành công! Chào mừng ${user.firstName} 🎉`);
        // setTimeout(() => window.location.reload(), 1500);
        document.dispatchEvent(new CustomEvent('vnvd:authchange'));

      } catch (err) {
        finish();
        if (registerError) { registerError.textContent = err.message || 'Đăng ký thất bại.'; registerError.style.display = 'block'; }
      }
    }
  });

  /* ---- Password strength & Match live ---- */
  regPassword?.addEventListener('input', () => checkPasswordStrength(regPassword.value));
  
  const regConfirmInput = document.getElementById('regConfirmPassword');
  const regConfirmMatch = document.getElementById('regConfirmMatch');
  function checkConfirmMatch() {
    if (!regConfirmInput || !regConfirmMatch) return;
    const pw = regPassword?.value || '';
    const confirm = regConfirmInput.value;
    if (!confirm) { regConfirmMatch.textContent = ''; regConfirmMatch.className = 'field-match'; return; }
    if (pw === confirm) {
      regConfirmMatch.innerHTML = '<svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M16.7 5.3a1 1 0 010 1.4l-7 7a1 1 0 01-1.4 0l-3-3a1 1 0 111.4-1.4L8.3 11.6l6.3-6.3a1 1 0 011.4 0z" clip-rule="evenodd"/></svg> Mật khẩu khớp';
      regConfirmMatch.className = 'field-match match';
    } else {
      regConfirmMatch.textContent = 'Mật khẩu chưa khớp';
      regConfirmMatch.className = 'field-match mismatch';
    }
  }
  regPassword?.addEventListener('input', checkConfirmMatch);
  regConfirmInput?.addEventListener('input', checkConfirmMatch);

  /* ---- Logout ---- */
  logoutBtn?.addEventListener('click', () => {
    setCurrentUser(null);
    if (Api) Api.setToken('');
    try {
      localStorage.removeItem('vnvd_cart');
      sessionStorage.removeItem('vnvd_cart');
    } catch (_e) {}
    localStorage.setItem('vnvd_logout_signal', Date.now().toString());
    updateAuthUI();
    userMenu?.classList.remove('open');
    showToast('Đã đăng xuất thành công');
  });

  /* ---- User dropdown toggle ---- */
  userAvatarBtn?.addEventListener('click', (e) => { e.stopPropagation(); userMenu?.classList.toggle('open'); });
  document.addEventListener('click', (e) => { if (!userMenu?.contains(e.target)) userMenu?.classList.remove('open'); });
  
  /* ---- Modal triggers ---- */
  openLoginBtn?.addEventListener('click',    () => openModal(loginModal));
  openRegisterBtn?.addEventListener('click', () => openModal(registerModal));
  closeLoginBtn?.addEventListener('click',   () => closeModal(loginModal));
  closeRegisterBtn?.addEventListener('click',() => closeModal(registerModal));
  modalOverlay?.addEventListener('click',    closeAllModals);
  
  switchToReg?.addEventListener('click', () => { closeModal(loginModal); setTimeout(() => openModal(registerModal), 150); });
  switchToLog?.addEventListener('click', () => { closeModal(registerModal); setTimeout(() => openModal(loginModal), 150); });

  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeAllModals(); });
  document.getElementById('forgotLink')?.addEventListener('click', (e) => {
    e.preventDefault();
    const email = document.getElementById('loginEmail')?.value.trim();
    if (!email) { setFieldError('loginEmail','loginEmailErr','Nhập email để khôi phục mật khẩu'); return; }
    showToast(`Đã gửi link khôi phục đến ${email} 📧`);
  });

  /* ============================================================
   * REAL GOOGLE & FACEBOOK OAUTH INTEGRATION (NODE.JS API)
   * ============================================================ */
  const GOOGLE_CLIENT_ID = '653013164885-0q59b5044gn602dgjt4rl1btjor3c4ga.apps.googleusercontent.com';

  async function handleSocialSuccess(token, user, providerLabel, rawProfileUrl = null) {
    if (Api && typeof Api.setToken === 'function') Api.setToken(token, true);
    
    // Đè ảnh avatar xịn từ MXH vào đối tượng user
    if (rawProfileUrl) {
      user.avatar = rawProfileUrl;
      user.hinh_anh_url = rawProfileUrl;
      user.provider = providerLabel.toLowerCase();
    }
    
    setCurrentUser(user, true);
    localStorage.setItem('vnvd_login_signal', Date.now().toString());
    
    updateAuthUI();
    closeAllModals();
    showToast(`Chào mừng ${user.firstName || user.email || 'bạn'} đã đăng nhập bằng ${providerLabel}! 🎉`);
    
    document.dispatchEvent(new CustomEvent('vnvd:authchange'));

    // Reload lại trang để Giỏ hàng được đồng bộ Token mới
    // setTimeout(() => {
    //     window.location.reload();
    // }, 1500);
  }

  // API Đẩy thông tin sang Backend Node.js
  async function sendSocialAuthToBackend(payload, providerName) {
    try {
      const baseUrl = (typeof window.VNVDApi !== 'undefined' && window.VNVDApi.baseUrl) 
                      ? window.VNVDApi.baseUrl 
                      : 'http://127.0.0.1:3000/api';
                      
      const res = await fetch(`${baseUrl}/auth/social`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (res.ok && data.status === 'success') {
        await handleSocialSuccess(data.token, data.user, providerName, payload.avatar);
      } else {
        throw new Error(data.error || 'Lỗi kết nối máy chủ.');
      }
    } catch (err) {
      console.error(`Lỗi đăng nhập ${providerName}:`, err);
      showToast(`Đăng nhập ${providerName} thất bại: ${err.message}`, true);
    }
  }

  // --- GOOGLE LOGIN ---
  let googleClient;
  function initGoogleOAuth() {
    if (window.google && window.google.accounts && window.google.accounts.oauth2) {
      googleClient = google.accounts.oauth2.initTokenClient({
        client_id: GOOGLE_CLIENT_ID,
        scope: 'email profile',
        callback: async (response) => {
          if (response.error) {
            showToast('Đăng nhập Google bị hủy hoặc thất bại.', true);
            return;
          }
          showToast('Đang kết nối hệ thống...', false);
          try {
            // TỰ LẤY ẢNH TỪ GOOGLE TRƯỚC
            const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
              headers: { Authorization: `Bearer ${response.access_token}` }
            });
            const profile = await res.json();
            const avatarUrl = profile.picture || '';

            const payload = {
              provider: 'google',
              email: profile.email,
              firstName: profile.given_name || profile.name || 'Google',
              lastName: profile.family_name || 'User',
              providerId: profile.sub || ('google_' + Date.now()),
              avatar: avatarUrl
            };
            await sendSocialAuthToBackend(payload, 'Google');
          } catch (err) {
            showToast('Lỗi lấy thông tin Google', true);
          }
        },
      });
    }
  }

  function loginWithGoogle(e) {
    if (e) e.preventDefault();
    if (!googleClient) {
      showToast('Hệ thống Google chưa sẵn sàng. Vui lòng tải lại trang.', true);
      return;
    }
    googleClient.requestAccessToken();
  }

  // --- FACEBOOK LOGIN ---
  window.fbAsyncInit = function() {
    if (window.FB) {
      try {
        window.FB.init({
          appId: '1043538668533467',
          cookie: true,
          xfbml: true,
          version: 'v18.0'
        });
      } catch (_e) {}
    }
  };

  function loginWithFacebook(e) {
    if (e) e.preventDefault();
    if (!window.FB) {
      showToast('Hệ thống Facebook chưa sẵn sàng. Vui lòng tải lại trang.', true);
      return;
    }
    showToast('Đang kết nối Facebook...', false);
    FB.login(function(response) {
      if (response.authResponse) {
         try {
             FB.api('/me', { fields: 'id, name, first_name, last_name, email, picture.type(large)' }, function(profile) {
                 const fbAvatarUrl = (profile.picture && profile.picture.data && profile.picture.data.url) || '';
                 const payload = {
                    provider: 'facebook',
                    email: profile.email || (`fb_${profile.id}@facebook.com`),
                    firstName: profile.first_name || profile.name || 'Facebook',
                    lastName: profile.last_name || 'User',
                    providerId: profile.id || ('fb_' + Date.now()),
                    avatar: fbAvatarUrl
                 };
                 sendSocialAuthToBackend(payload, 'Facebook');
             });
         } catch (err) {
             showToast('Lỗi xử lý Facebook: ' + err.message, true);
         }
      } else {
        showToast('Đăng nhập Facebook bị hủy.', true);
      }
    }, { scope: 'public_profile,email' });
  }

  // Gắn sự kiện cho các nút MXH
  document.getElementById('loginGoogle')?.addEventListener('click', loginWithGoogle);
  document.getElementById('registerGoogle')?.addEventListener('click', loginWithGoogle);
  document.getElementById('loginFacebook')?.addEventListener('click', loginWithFacebook);
  document.getElementById('registerFacebook')?.addEventListener('click', loginWithFacebook);

  setTimeout(initGoogleOAuth, 1000);

  /* ---- Khôi phục phiên đăng nhập từ token (Tránh văng F5) ---- */
  let sessionRestored = false;
  async function restoreSession() {
    const urlParams = new URLSearchParams(window.location.search);
    const isLoggedOut = urlParams.has('logged_out') || window.location.hash.includes('logged_out');

    if (isLoggedOut) {
      if (Api && typeof Api.setToken === 'function') Api.setToken('');
      localStorage.removeItem('vnvd_user');
      localStorage.removeItem('vnvd_token');
      sessionStorage.removeItem('vnvd_user');
      sessionStorage.removeItem('vnvd_token');
      setCurrentUser(null);
      if (window.history && window.history.replaceState) {
        window.history.replaceState({}, document.title, window.location.pathname + window.location.hash);
      }
      updateAuthUI();
      return;
    }

    if (sessionRestored) return;
    sessionRestored = true;

    localStorage.removeItem('vnvd_logout_signal');

    const curUser = getCurrentUser();

    if (await backendReady() && Api.getToken()) {
      try {
        // Bypass kiểm tra Node.js nếu tài khoản thuộc MXH
        if (curUser && (curUser.provider === 'google' || curUser.provider === 'facebook')) {
           // Giữ nguyên phiên đăng nhập
        } else {
           const { user } = await Api.me();
           setCurrentUser(user, Api.remembered());
        }
      } catch (_e) {
        Api.setToken('');
        setCurrentUser(null);
      }
    }
    updateAuthUI();
    document.dispatchEvent(new CustomEvent('vnvd:authchange')); // thêm
  }

  /* ---- Init & Storage Event Listener ---- */
  document.addEventListener('DOMContentLoaded', () => {
    restoreSession();
    if (window.lucide) lucide.createIcons();
  });
  if (document.readyState !== 'loading') restoreSession();

  window.addEventListener('storage', function(e) {
      if (e.key === 'vnvd_logout_signal' && e.newValue) {
          if (window.VNVDAuth) window.VNVDAuth.setCurrentUser(null);
          if (window.VNVDApi) window.VNVDApi.setToken('');
          window.location.href = window.location.pathname + '?logged_out=1' + window.location.hash; 
      }
      
      if (e.key === 'vnvd_login_signal' && e.newValue) {
          const newUser = JSON.parse(localStorage.getItem('vnvd_user'));
          const newToken = localStorage.getItem('vnvd_token');
          
          if (newUser) {
              setCurrentUser(newUser, true);
              if (Api && newToken) Api.setToken(newToken, true);
              
              updateAuthUI();
              closeAllModals(); 
              showToast(`Hệ thống đã đồng bộ đăng nhập! 👋`);
          }
      }
  });

})();