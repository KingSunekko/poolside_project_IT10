const themeButton = document.querySelector('.ps-theme');

function syncThemeButton() {
    themeButton.setAttribute('aria-pressed', document.documentElement.classList.contains('dark'));
}

syncThemeButton();
themeButton.addEventListener('click', () => {
    const dark = document.documentElement.classList.toggle('dark');
    window.theme = dark ? 'dark' : 'light';
    localStorage.setItem('filament:theme:mode', window.theme);
    syncThemeButton();
});

// This hint stays in the browser. Filament enforces the actual password rules.
document.addEventListener('input', event => {
    const input = event.target;
    if (input.id !== 'form.password' || !document.getElementById('form.passwordConfirmation')) return;

    let hint = document.querySelector('.ps-strength');
    if (!hint) {
        hint = document.createElement('div');
        hint.className = 'ps-strength';
        hint.setAttribute('role', 'status');
        input.closest('.fi-input-wrp').after(hint);
    }

    const value = input.value;
    hint.hidden = !value;
    const mixed = /[a-z]/i.test(value) && /[^a-z]/i.test(value);
    const varied = new Set(value).size >= 6;
    let level = 0;
    if (value.length >= 8 && varied) level = 1;
    if (value.length >= 12 && varied && mixed) level = 2;
    if (value.length >= 16 && varied && mixed) level = 3;
    hint.style.setProperty('--score', (level + 1) * 25 + '%');
    hint.style.setProperty('--level', ['#dc4848', '#d79e38', '#43a877', '#21815b'][level]);
    hint.textContent = ['Weak · Try a longer, more varied password', 'Fair', 'Good', 'Strong'][level];
});
