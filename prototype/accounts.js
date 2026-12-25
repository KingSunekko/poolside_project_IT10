// Financial references are zero-based positions. Never remove or reorder users.
const photos = new Map(),
    phones = new Map();
const isAdmin = () => data.accounts[u]?.role === "Administrator";
const ownsGroup = () => allowed(g, "manage");
const signedIn = () =>
    Number.isInteger(u) &&
    data.accounts[u]?.active &&
    sessionStorage.getItem("poolside.user") === userId(u);
const role = (i) =>
    data.accounts[i].role === "Administrator"
        ? "System administrator"
        : data.groups.some(
                (group) => groupRole(group, i) === "Owner" && !group.archived,
            )
          ? "Group owner"
          : "Group member";
const statusText = (a) => (a.active ? "Active" : "Inactive");

function appendMember(full, username, email, active = true, role = "Member") {
    const id = data.users.push(full) - 1;
    if (!username) {
        username = "member" + (id + 1);
        while (
            data.accounts.some(
                (a) =>
                    a.username === username ||
                    a.email === username + "@example.com",
            )
        )
            username += "x";
    }
    data.accounts.push({
        id: uniqueId(),
        username,
        email: email || username + "@example.com",
        active,
        role,
        created: day(),
    });
    return id;
}
function persistAccounts() {
    try {
        persistDemo();
        return true;
    } catch {
        rollbackDemo();
        notify("Unable to save account changes. Refresh and try again.");
        return false;
    }
}
function migrateAccounts() {
    if (data.accounts) return;
    data.accounts = data.users.map((_, i) => {
        const username =
            ["jerraidee", "mika", "luis", "ana"][i] || "member" + (i + 1);
        return {
            username,
            email: username + "@example.com",
            active: true,
            role: "Member",
            created: null,
        };
    });
    data.audit = [];
    data.registration = true;
    appendMember("Robin Santos", "admin", null, true, "Administrator");
    appendMember("Noel Lim", "inactive", null, false);
    appendMember("Alex Tan", "newcomer");
}
function beginSession(id) {
    if (!data.accounts[id]?.active)
        return notify("This demo account is inactive.");
    clearSavingsView();
    sessionStorage.setItem("poolside.user", userId(id));
    u = id;
    gi = selectedGroup();
    body.classList.remove("guest");
    $("access").replaceChildren();
    go(isAdmin() ? 6 : 0);
}
function logout() {
    confirmAction(
        "Log out",
        "Your demo records and display preferences will stay on this device.",
        () => {
            sessionStorage.removeItem("poolside.user");
            photos.forEach((url) => URL.revokeObjectURL(url));
            photos.clear();
            phones.clear();
            clearSavingsView();
            u = null;
            gi = -1;
            g = null;
            showAccess();
        },
    );
}
// Discard stale views, including dialogs, when another tab changes the shared ledger.
window.addEventListener("storage", (event) => {
    if (event.key === "poolside1" || event.key === null) {
        if (!event.newValue) sessionStorage.removeItem("poolside.user");
        location.reload();
    }
});
window.addEventListener("pageshow", (e) => {
    if (e.persisted) location.reload();
});

function field(key, label, type = "text", value = "", extra = "") {
    const secret = type === "password";
    return `<div class="entry"><label for="a-${key}">${label}${key === "phone" ? " (optional)" : " *"}</label>
    <div class="control"><input id="a-${key}" name="${key}" type="${type}" value="${esc(value)}" ${key === "phone" ? "" : "required"} maxlength="${key === "full" ? 45 : 90}" aria-describedby="err-${key}" ${extra}>
    ${secret ? `<button type="button" aria-label="Show ${label}" onclick="reveal(this)">Show</button>` : ""}</div>
    <small role="alert" id="err-${key}"></small></div>`;
}
function reveal(button) {
    const input = button.previousElementSibling;
    input.type = input.type === "password" ? "text" : "password";
    button.textContent = input.type === "text" ? "Hide" : "Show";
    button.setAttribute(
        "aria-label",
        button.textContent + " " + input.labels[0].textContent,
    );
}
function identityFields(i) {
    const a = data.accounts[i];
    return (
        field("full", "Full name", "text", data.users[i] || "") +
        field("username", "Username", "text", a?.username || "") +
        field(
            "email",
            "Email address",
            "email",
            a?.email || "",
            'placeholder="alias@example.com"',
        ) +
        field("phone", "Phone number", "tel", phones.get(i) || "")
    );
}
function passwordFields() {
    return (
        field(
            "password",
            "New password",
            "password",
            "",
            'autocomplete="new-password" oninput="strength(this)"',
        ) +
        '<small id="strength">Use at least 8 fictional characters.</small><meter min="0" max="4" value="0" aria-label="Password strength"></meter>' +
        field(
            "repeat",
            "Confirm password",
            "password",
            "",
            'autocomplete="new-password"',
        )
    );
}
function strength(input) {
    const s = input.value;
    const score =
        s.length < 8
            ? 1
            : 2 +
              Number(/[0-9]/.test(s)) +
              Number(s.length >= 12 && /[^a-z0-9]/i.test(s));
    $("strength").textContent = [
        "",
        "Too short · 8 characters minimum",
        "Fair",
        "Good",
        "Strong",
    ][score];
    $("strength").nextElementSibling.value = score;
}
function validate(form, i) {
    const values = Object.fromEntries(new FormData(form));
    const errors = {};
    for (const input of form.querySelectorAll("input")) {
        if (input.type !== "password" && input.type !== "file")
            input.value = input.value.trim();
        if (input.type !== "file") values[input.name] = input.value;
        if (!input.validity.valid) errors[input.name] = input.validationMessage;
    }
    const v = values;
    if (v.email) v.email = v.email.toLowerCase();
    if (v.username !== undefined) {
        v.username = v.username.toLowerCase();
        if (!/^[\w.-]{3,24}$/.test(v.username))
            errors.username =
                "Use 3–24 letters, numbers, dots, underscores or hyphens.";
        if (!/^[\w.+-]+@example\.com$/.test(v.email))
            errors.email = "Use a fictional @example.com address.";
        if (v.phone && !/^\+?[\d ()-]{7,20}$/.test(v.phone))
            errors.phone = "Use a fictional phone number with 7–20 characters.";
        for (const key of ["username", "email"])
            if (data.accounts.some((a, id) => id !== i && a[key] === v[key]))
                errors[key] = "Already in use. Choose another " + key + ".";
    }
    if (v.repeat !== undefined) {
        if (v.password.trim().length < 8)
            errors.password = "Enter at least 8 characters.";
        if (v.password !== v.repeat) errors.repeat = "Passwords must match.";
    }
    if (form.id === "login") {
        v.id = data.accounts.findIndex((a) => a.email === v.email);
        if (v.id < 0 || v.password !== "demo")
            errors.password = "Use a listed email and the public demo code.";
        else if (!data.accounts[v.id].active)
            errors.email = "This account is inactive.";
    }
    if (v.current !== undefined && v.current !== "demo")
        errors.current = "Enter the public code demo.";
    let first;
    for (const input of form.querySelectorAll("input")) {
        const error = errors[input.name];
        input.setAttribute("aria-invalid", !!error);
        const message = $("err-" + input.name);
        if (message) message.textContent = error || "";
        if (error) first ??= input;
    }
    if (first) {
        first.focus();
        return;
    }
    // Only return the allowlisted profile fields. Passwords stay in the form.
    return {
        full: v.full,
        username: v.username,
        email: v.email,
        phone: v.phone,
        id: v.id,
    };
}
function handleForm(form, action, i) {
    form.noValidate = true;
    form.onsubmit = (e) => {
        e.preventDefault();
        const button = form.querySelector('[type="submit"]');
        if (button.disabled) return;
        const values = validate(form, i);
        if (!values) return;
        const label = button.innerHTML;
        button.disabled = true;
        button.innerHTML = '<span class="spinner"></span> Working…';
        setTimeout(() => {
            button.disabled = false;
            button.innerHTML = label;
            if (
                !form.contains(button) ||
                !form.isConnected ||
                form.closest("dialog:not([open])")
            )
                return;
            action(values);
        }, 220);
    };
}
function showAccess(mode = "login") {
    body.classList.add("guest");
    for (const id of ["topbar", "nav", "content", "form"])
        $(id).replaceChildren();
    $("content").setAttribute("aria-busy", "false");
    $("toast").textContent = "";
    const titles = {
        login: "Welcome back",
        register: "Create your account",
        forgot: "Forgot your password?",
        reset: "Try a password reset",
    };
    const submit = {
        login: "Log in",
        register: "Create account",
        forgot: "Simulate recovery",
        reset: "Reset password",
    };
    const remembered = preference("email", "");
    const demoOptions = data.accounts
        .map(
            (a, id) =>
                `<option value="${id}">${name(id)} · ${esc(a.email)} · ${!a.active ? "Inactive" : a.username === "newcomer" ? "New member" : role(id)}</option>`,
        )
        .join("");
    let fields;
    if (mode === "login")
        fields =
            field(
                "email",
                "Email address",
                "email",
                remembered,
                'placeholder="mika@example.com"',
            ) +
            field(
                "password",
                "Password",
                "password",
                "",
                'placeholder="Public code: demo"',
            ) +
            `<div class="row"><label><input type="checkbox" name="remember" ${remembered ? "checked" : ""}> Remember email</label>
        <button type="button" class="link" onclick="showAccess('forgot')">Forgot password?</button></div>`;
    if (mode === "register")
        fields =
            identityFields() +
            passwordFields() +
            '<label><input type="checkbox" name="terms" required> I accept the demo terms * — use fictional details only and keep sample profiles on this device.</label><small role="alert" id="err-terms"></small>';
    if (mode === "forgot") fields = field("email", "Email address", "email");
    if (mode === "reset")
        fields =
            "<p role=status>If the account exists, recovery would start now. No email was sent.</p>" +
            passwordFields();
    $("access").innerHTML =
        `<div class="story"><strong><img src="poolside-logo.png" alt="Poolside" width="180" style="display: block; max-width: 100%; height: auto; background: white; border-radius: 10px"></strong>
    <div><small>GROUP SAVINGS</small><h2>Save together.<br><em>Stay in control.</em></h2>
    <p>See what you’ve saved, follow shared expenses and review requests for your funds.</p></div>
    <div class="scene">${art}</div>
    <div class="features">${icon(4)} Shared groups ${icon(3)} Personal loans</div></div>
    <div class="entrySide"><div><button class="tool" id="theme" aria-label="Switch theme" onclick="toggleTheme()">${icon(body.classList.contains("dark") ? "sun" : "moon")}</button>
    <h1 tabindex="-1">${titles[mode]}</h1><p>Local simulation only. Use fictional details and passwords. No emails are sent.</p>
    <form id="${mode}" autocomplete="off">${fields}<button class="primary wide" type="submit">${submit[mode]}</button></form>
    ${
        mode === "login"
            ? `<div class="center">${data.registration ? `New to Poolside? <button class="link" onclick="showAccess('register')">Create account</button>` : "Registration paused"}</div>
    <div class="demo"><label for="demo">Fictional demo accounts · code <b>demo</b></label>
    <select id="demo">${demoOptions}</select><button class="wide" onclick="beginSession(+$('demo').value)">Continue with demo account</button></div>`
            : '<button class="link" onclick="showAccess()">← Return to login</button>'
    }</div></div>`;
    scrollTo(0, 0);
    const form = $(mode);
    handleForm(form, (v) => {
        if (mode === "login") {
            remember("email", form.elements.remember.checked ? v.email : "");
            beginSession(v.id);
        } else if (mode === "register" && data.registration) {
            const id = appendMember(v.full, v.username, v.email);
            phones.set(id, v.phone);
            data.audit.unshift([day(), id, "Registered member", uniqueId()]);
            if (!persistAccounts()) return;
            beginSession(id);
            notify("Account created. Use the demo selector next time.");
        } else if (mode === "forgot") showAccess("reset");
        else {
            showAccess();
            notify("Simulation complete. The public demo code stays the same.");
        }
    });
}

function profileMenu() {
    return `<div class="identity">${avatar(u)}<b>${name(u)}</b><small>${esc(data.accounts[u].email)}<br>${role(u)}</small></div>
    <button class="dropdown-item" onclick="go(8)">${icon(8)} My profile</button>
    <button class="dropdown-item" onclick="go(8);$('settings').scrollIntoView()">${icon(1)} Account settings</button>
    <button class="dropdown-item" onclick="go(8);$('appearance').scrollIntoView()">${icon("moon")} Appearance</button>
    <button class="dropdown-item" onclick="logout()">${icon("back")} Log out</button>`;
}
function screen(title, content) {
    $("content").innerHTML = `<h1 tabindex="-1">${title}</h1>${content}`;
    $("content").setAttribute("aria-busy", "false");
}
function welcomeMember() {
    screen(
        names[page],
        `<section class="hero">${art}<h2>Welcome, ${name(u)}</h2><p>No groups yet. Your savings and debt are both ₱0.</p>
    <div class="socialRow">${groupActions()}</div></section><section>${empty("Create your first group or join an existing group.")}</section>`,
    );
}
function details(i) {
    const a = data.accounts[i];
    return `<div class="identity">${avatar(i)}<h2>${name(i)}</h2><small>@${esc(a.username)} · ID ${i + 1}</small>
    <p>${esc(a.email)}<br>${esc(phones.get(i) || "No phone added")}</p>
    <span class="badge">${statusText(a)}</span> ${role(i)}
    <small>Registered · ${a.created ? date(a.created) : "Unknown (legacy profile)"}</small></div>`;
}
function showProfile() {
    const groups = joinedGroups();
    const totals = [
        ["Joined groups", groups.length],
        [
            "Contributions",
            money(sum(groups.map((x) => transactionTotal(x, u, "Deposit")))),
        ],
        ["Available savings", money(sum(groups.map((x) => balance(u, x))))],
        [
            "Outstanding debt",
            money(
                sum(
                    groups.map((x) =>
                        sum(x.loans.filter((r) => r.u === u).map(debt)),
                    ),
                ),
            ),
        ],
    ];
    screen(
        "My profile",
        `<div class="profileGrid"><section><h2>Personal information</h2>${details(u)}</section>
    <section><h2>Financial overview</h2><small>Across all your groups</small>
    ${totals.map(([label, value]) => `<p class="row"><span>${label}</span><b>${value}</b></p>`).join("")}</section>
    <section id="settings"><h2>Account settings</h2><p>Update your demo identity and picture.</p><button class="primary" onclick="editAccount(u)">Edit profile</button></section>
    <section><h2>Security</h2><p>Practice changing a password. No credentials are saved.</p><button onclick="changePassword()">Change password</button></section>
    <section id="appearance"><h2>Appearance</h2><p>Display preferences are shared on this device.</p>
    <button onclick="toggleTheme();showProfile()">Use ${body.classList.contains("dark") ? "light" : "dark"} mode</button></section></div>`,
    );
}
function openAccountForm(title, html, button) {
    const form = $("form");
    form.innerHTML = `<h2 id="formTitle">${title}</h2>${html}<div class="flex"><button type="submit" class="primary">${button}</button>
    <button type="button" id="discard">Cancel</button></div>`;
    form.autocomplete = "off";
    let dirty = false;
    form.oninput = () => (dirty = true);
    $("discard").onclick = () =>
        dirty
            ? confirmAction("Discard changes", "Your edits will be lost.", () =>
                  $("modal").close(),
              )
            : $("modal").close();
    $("modal").oncancel = (e) => {
        e.preventDefault();
        $("discard").click();
    };
    $("modal").onclose = () => {
        form.replaceChildren();
        form.oninput = null;
        form.noValidate = false;
        form.removeAttribute("autocomplete");
        $("modal").oncancel = null;
        $("modal").onclose = null;
    };
    $("modal").showModal();
    return form;
}
function editAccount(i) {
    if (!signedIn() || (i !== u && !isAdmin())) return;
    const form = openAccountForm(
        "Edit profile",
        `<p>Use fictional details. Photos and phones clear on reload or logout.</p>
    <div id="preview">${avatar(i)}</div><label>Profile picture · PNG or JPEG, up to 2 MB<input type="file" accept="image/png,image/jpeg" name="picture"></label>
    <small role="alert" id="err-picture"></small>${identityFields(i)}`,
        "Save changes",
    );
    let picture;
    $("modal").addEventListener(
        "close",
        () => {
            if (picture && photos.get(i) !== picture)
                URL.revokeObjectURL(picture);
        },
        { once: true },
    );
    const file = form.elements.picture;
    file.onchange = async () => {
        const image = file.files[0];
        if (picture) URL.revokeObjectURL(picture);
        picture = null;
        $("preview").innerHTML = avatar(i);
        file.setCustomValidity("");
        $("err-picture").textContent = "";
        if (!image) return;
        const url = URL.createObjectURL(image);
        const preview = new Image();
        preview.className = "avatar photo";
        preview.src = url;
        file.setCustomValidity("Checking image…");
        try {
            if (
                !["image/png", "image/jpeg"].includes(image.type) ||
                image.size > 2097152
            )
                throw Error();
            await preview.decode();
            if (!file.isConnected || image !== file.files[0]) return;
            picture = url;
            file.setCustomValidity("");
            $("preview").replaceChildren(preview);
        } catch {
            if (!file.isConnected || image !== file.files[0]) return;
            file.setCustomValidity("Choose a valid PNG or JPEG up to 2 MB.");
        } finally {
            if (!picture || picture !== url) URL.revokeObjectURL(url);
            if (file.isConnected)
                $("err-picture").textContent = file.validationMessage;
        }
    };
    handleForm(
        form,
        (v) => {
            const account = data.accounts[i];
            if (preference("email", "") === account.email)
                remember("email", v.email);
            data.users[i] = v.full;
            account.username = v.username;
            account.email = v.email;
            phones.set(i, v.phone);
            if (picture) {
                if (photos.has(i)) URL.revokeObjectURL(photos.get(i));
                photos.set(i, picture);
            }
            $("modal").close();
            record("Updated profile", i);
        },
        i,
    );
}
function changePassword() {
    const form = openAccountForm(
        "Change password",
        "<p>Simulation only. Enter demo as your current password. Nothing is saved.</p>" +
            field("current", "Current password", "password") +
            passwordFields(),
        "Change password",
    );
    handleForm(form, () =>
        confirmAction(
            "Simulate change",
            "The shared demo code will remain unchanged.",
            () => {
                $("modal").close();
                notify("Password simulation complete.");
            },
        ),
    );
}
function record(message, id) {
    data.audit.unshift([
        day(),
        u,
        message + (id === undefined ? "" : " · ID " + (id + 1)),
        uniqueId(),
    ]);
    if (!persistAccounts()) return;

    render();
    notify(message);
}
function changeStatus(i) {
    if (!signedIn() || !isAdmin() || u === i) return;
    const a = data.accounts[i];
    if (a.active && data.groups.some((x) => groupRole(x, i) === "Owner"))
        return notify("Transfer group ownership before deactivation.");
    const action = a.active ? "Deactivate" : "Activate";
    confirmAction(
        action,
        data.users[i] + " · Financial history will be preserved.",
        () => {
            a.active = !a.active;
            record(action + "d account", i);
        },
    );
}
function registrationSetting() {
    if (!signedIn() || !isAdmin()) return;
    confirmAction(
        data.registration ? "Pause registration" : "Enable registration",
        "Existing accounts can still sign in.",
        () => {
            data.registration = !data.registration;
            record(
                data.registration
                    ? "Registration enabled"
                    : "Registration paused",
            );
        },
    );
}
function showAdministration() {
    if (!isAdmin()) return;
    if (page === 7) {
        screen(
            "Activity log",
            "<section><h2>Account activity</h2>" +
                table(
                    "Date|Actor|Action",
                    data.audit.map(([d, id, s]) => [date(d), name(id), esc(s)]),
                ) +
                "</section>",
        );
        return;
    }
    const filters = $("directory");
    if (!filters) {
        screen(
            "Users",
            `<section><div class="row"><h2 id="accountCount"></h2>
        <button id="registrationToggle" onclick="registrationSetting()"></button></div>
        <form id="directory" onsubmit="return false"><label>Search<input name="query" type="search" placeholder="Name, username, email or ID"></label>
        <label>Status<select name="status"><option value="">All statuses</option><option>Active</option><option>Inactive</option></select></label>
        <label>Platform role<select name="role"><option value="">All roles</option><option>Member</option><option>Administrator</option></select></label>
        <label>Sort by<select name="order"><option>ID</option><option>Name A–Z</option><option>Name Z–A</option><option>Newest</option></select></label></form>
        <div id="results"></div></section>`,
        );
        $("directory").oninput = () => {
            pageNumber = 1;
            showAdministration();
        };
    }
    $("accountCount").textContent =
        data.accounts.filter((a) => a.active).length +
        " active · " +
        data.accounts.length +
        " registered";
    $("registrationToggle").textContent =
        (data.registration ? "Pause" : "Enable") + " registration";
    const f = Object.fromEntries(new FormData($("directory")));
    const ids = data.accounts
        .map((_, i) => i)
        .filter((i) => {
            const a = data.accounts[i];
            return (
                (!f.role || a.role === f.role) &&
                (!f.status || statusText(a) === f.status) &&
                [i + 1, data.users[i], a.username, a.email]
                    .join(" ")
                    .toLowerCase()
                    .includes(f.query.trim().toLowerCase())
            );
        });
    if (f.order === "Newest") ids.reverse();
    if (f.order.startsWith("Name"))
        ids.sort(
            (a, b) =>
                data.users[a].localeCompare(data.users[b]) *
                (f.order === "Name A–Z" ? 1 : -1),
        );
    $("results").innerHTML = table(
        "ID|Full name|Username|Email address|Platform role|Status|Registered|Actions",
        ids.map((i) => {
            const a = data.accounts[i];
            return [
                i + 1,
                avatar(i) + name(i),
                esc(a.username),
                esc(a.email),
                a.role,
                statusText(a),
                a.created || "Unknown",
                `<button onclick="viewAccount(${i})">View</button> <button onclick="editAccount(${i})">Edit</button>
        <button onclick="changeStatus(${i})" ${i === u ? "disabled" : ""}>${a.active ? "Deactivate" : "Activate"}</button>`,
            ];
        }),
    );
}
function viewAccount(i) {
    if (!signedIn() || !isAdmin()) return;
    $("form").onsubmit = null;
    $("form").innerHTML =
        '<h2 id="formTitle">Account details</h2>' +
        details(i) +
        '<button type="button" onclick="$(\'modal\').close()">Close</button>';
    $("modal").showModal();
}

// Stop here if the ledger script failed. Never replace unreadable financial data.
if (
    typeof data !== "undefined" &&
    Array.isArray(data?.users) &&
    Array.isArray(data?.groups)
) {
    try {
        upgradeDemo();
        upgradeSavings();
    } catch (error) {
        document.body.textContent =
            "Cannot read demo data. Original records preserved. " +
            error.message;
        throw error;
    }
    const savedUser = sessionStorage.getItem("poolside.user");
    const sessionIndex = /^\d+$/.test(savedUser)
        ? Number(savedUser)
        : userIndex(savedUser);
    if (savedUser !== null && data.accounts[sessionIndex]?.active)
        beginSession(sessionIndex);
    else {
        sessionStorage.removeItem("poolside.user");
        showAccess();
    }
}
