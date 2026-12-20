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
    busy = true;
    try {
        const page = Livewire.find(root.getAttribute('wire:id'));
        const error = await page.record(action, fields);
        if (!error) {
            location.reload();
            return;
        }
        if (modal.open) modal.querySelector('form:not([hidden]) [role=alert]').textContent = error;
        else notify(error);
    } catch {
        notify('Unable to save. Refresh and try again.');
    }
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
