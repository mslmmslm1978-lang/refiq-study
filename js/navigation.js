function applyTheme(theme, persist = true) {
  const allowed = ['blue','orange','red','mono','purple','emerald','gold','teal','rose','aurora'];
  const selected = allowed.includes(theme) ? theme : 'blue';
  document.body.dataset.theme = selected;
  const picker = document.getElementById('themeSelect');
  if (picker) picker.value = selected;
  if (persist) { try { localStorage.setItem(THEME_KEY, selected); } catch (_) {} }
}
function playNavigationSound(){effect('nav')}
function updateThemeChoices(theme) {
  document.querySelectorAll('[data-theme-choice]').forEach(btn => btn.classList.toggle('active', btn.dataset.themeChoice === theme));
  const hidden = document.getElementById('themeSelect'); if (hidden) hidden.value = theme;
}
function initAccountNavigation() {
  document.querySelectorAll('[data-account-tab]').forEach(btn => btn.addEventListener('click', () => {
    const target = btn.dataset.accountTab;
    document.querySelectorAll('.account-tab').forEach(x => x.classList.toggle('active', x.dataset.accountTab === target));
    document.querySelectorAll('.account-panel').forEach(x => x.classList.toggle('active', x.id === 'accountPanel-' + target));
  }));
  document.querySelectorAll('[data-theme-choice]').forEach(btn => btn.addEventListener('click', () => {
    const theme = btn.dataset.themeChoice; applyTheme(theme); updateThemeChoices(theme); showToast('تم تطبيق سمة ' + btn.querySelector('span').textContent + '.');
  }));
  document.querySelectorAll('[data-page-jump]').forEach(btn => btn.addEventListener('click', () => showPage(btn.dataset.pageJump, document.querySelector('.tab[data-page="' + btn.dataset.pageJump + '"]'))));
}
function initAppearanceSettings() {
  let savedTheme = 'blue', soundOn = false;
  try { savedTheme = localStorage.getItem(THEME_KEY) || 'blue'; soundOn = localStorage.getItem(NAV_SOUND_KEY) === 'on'; } catch (_) {}
  if(savedTheme==='light')savedTheme='aurora';
  applyTheme(savedTheme, false);
  updateThemeChoices(savedTheme);
  const themeSelect = document.getElementById('themeSelect');
  const soundToggle = document.getElementById('navSoundInput');
  if (themeSelect) themeSelect.addEventListener('change', () => { applyTheme(themeSelect.value); updateThemeChoices(themeSelect.value); showToast('تم تغيير سمة رفيق.'); });
  if (soundToggle) {
    soundToggle.checked = soundOn;
    soundToggle.addEventListener('change', () => {
      try { localStorage.setItem(NAV_SOUND_KEY, soundToggle.checked ? 'on' : 'off'); } catch (_) {}
      if (soundToggle.checked) playNavigationSound();
      showToast(soundToggle.checked ? 'تم تشغيل أصوات رفيق.' : 'تم إيقاف أصوات رفيق.');
    });
  }
}
async function handleGoogleLogin() {
  if (!sbClient) { showToast('اتصال Supabase غير جاهز.'); return; }
  const button = document.getElementById('googleLoginBtn');
  button.disabled = true; button.textContent = 'جارٍ فتح Google…';
  try {
    const redirectTo = window.location.origin + window.location.pathname;
    const { error } = await sbClient.auth.signInWithOAuth({ provider:'google', options:{ redirectTo } });
    if (error) throw error;
  } catch (error) {
    showToast('تعذر تسجيل الدخول باستخدام Google: ' + (error.message || error));
    button.disabled = false; button.innerHTML = '<span class="google-mark">G</span> المتابعة باستخدام Google';
  }
}

function showPage(pageId, tabElement) {
  if(pageId==='study')pageId='home';
  syncRail(pageId);
  const currentPage = document.querySelector('.page.active')?.id;
  if (currentPage && currentPage !== pageId) playNavigationSound();
  document.querySelectorAll('.page').forEach(p => p.classList.toggle('active', p.id === pageId));
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.page === pageId));
  if (pageId === 'timerPage') renderStats();
  if (pageId === 'subjectsPage') renderSubjects();
  if(pageId==='friendsPage'){openPane('people');refreshFriends()}
  if(pageId==='home'){dashboard();renderStats();renderUpcomingExam()}
  if (pageId === 'leaders') renderLeaders();
  if (pageId === 'account') renderProfileFields();

  window.scrollTo({ top: 0, behavior: 'instant' });
}

