const root = document.getElementById('poolside');
const modal = document.getElementById('modal');
const toast = document.getElementById('toast');
const money = amount => '₱' + amount.toLocaleString('en-PH');
let busy = false;
let timer;

function notify(message) {
    toast.textContent = message;
    clearTimeout(timer);
    timer = setTimeout(() => toast.textContent = '', 3500);
}

async function save(action, fields) {
    if (busy) return;
    if (['approve','decline','cancel','repay'].includes(action) && !confirm('Confirm this loan action?')) return;
    busy = true;
    root.setAttribute('aria-busy','true');
    try {
        const page = Livewire.find(root.getAttribute('wire:id'));
        const error = await page.record(action, fields);
        if (!error) {
            sessionStorage.setItem('poolside:notice',action === 'switch' ? 'Group selected.' : 'Changes saved.');
            location.reload();
            return;
        }
        if (modal.open) modal.querySelector('form:not([hidden]) [role=alert]').textContent = error;
        else notify(error);
    } catch {
        notify('Unable to save. Refresh and try again.');
    }
    root.removeAttribute('aria-busy');
    busy = false;
}

function edit(action, id, outstanding) {
    const form = document.getElementById(action);
    for (const item of modal.querySelectorAll('form')) item.hidden = item !== form;
    form.reset();
    form.querySelector('[role=alert]').textContent = '';
    if (action === 'repay') {
        form.elements.namedItem('id').value = id;
        form.elements.amount.max = outstanding;
        form.querySelector('.outstanding').textContent = 'Outstanding · ' + money(outstanding) + ' including fees';
    }
    if (form.querySelector('fieldset')) updateLoan(form);
    modal.showModal();
}

function updateLoan(form) {
    const balance = Number(form.querySelector('[data-balance]').dataset.balance);
    const amount = Number(form.elements.amount.value);
    const borrow = form.id === 'borrow';
    const request = borrow ? amount : Math.max(0, amount - balance);
    const fields = form.querySelector('fieldset');
    // Disabled fields are excluded from validation and FormData.
    fields.hidden = fields.disabled = !borrow && !request;
    fields.querySelector('b').textContent = money(request);
    form.querySelector('[type=submit]').textContent = fields.hidden ? 'Spend savings' : 'Send request';
}

modal.addEventListener('input', event => {
    if (event.target.name === 'amount' && event.target.form.querySelector('fieldset')) {
        updateLoan(event.target.form);
    }
});

modal.addEventListener('submit', event => {
    event.preventDefault();
    const form = event.target;
    const fields = Object.fromEntries(new FormData(form));
    for (const key of Object.keys(fields)) fields[key] = fields[key].trim();
    save(form.getAttribute('id'), fields);
});

function toggleNavigation() {
    const compact = document.documentElement.classList.toggle('compact');
    localStorage.setItem('poolside:compact',compact);
    document.querySelector('#toggle-nav').setAttribute('aria-expanded',!compact);
}

function toggleAppearance() {
    const dark = document.documentElement.classList.toggle('dark');
    localStorage.setItem('filament:theme:mode',dark ? 'dark' : 'light');
}

document.addEventListener('click',event => {
    for (const menu of document.querySelectorAll('.popover[open]')) {
        if (!menu.contains(event.target)) menu.open = false;
    }
});
document.addEventListener('keydown',event => {
    if (event.key === 'Escape') {
        const menu = document.querySelector('.popover[open]');
        if (menu) {
            menu.open = false;
            menu.querySelector('summary').focus();
        }
    }
});
document.getElementById('logout').addEventListener('submit',event => {
    if (!confirm('Sign out of Poolside?')) event.preventDefault();
});
const notice = sessionStorage.getItem('poolside:notice');
if (notice) {
    sessionStorage.removeItem('poolside:notice');
    notify(notice);
}

document.querySelector('#toggle-nav').setAttribute('aria-expanded',!document.documentElement.classList.contains('compact'));

async function copyGroupCode(button) {
    try {
        await navigator.clipboard.writeText(button.previousElementSibling.textContent);
        notify('Invitation code copied.');
    } catch {
        notify('Clipboard unavailable. Select and copy the displayed code.');
    }
}
