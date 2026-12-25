const categories = [
    "Friends",
    "Family",
    "School",
    "Travel",
    "Emergency Fund",
    "Organization",
    "Other",
];
function codeValue() {
    let code;
    do {
        code = uniqueId().replaceAll("-", "").slice(0, 12).toUpperCase();
    } while (data.groups.some((x) => x.code === code));
    return code;
}
function pending(inv) {
    if (
        inv.status === "Pending" &&
        inv.until &&
        Date.parse(inv.until) <= Date.now()
    )
        inv.status = "Expired";
    return inv.status === "Pending";
}
const pendingInvites = (x) =>
    data.invitations.filter((inv) => inv.group === x.id && pending(inv));
const inbox = () =>
    data.invitations.filter((inv) => inv.to === userId(u) && pending(inv));
function saveGroup(x, v) {
    const creating = !x;
    if (!creating) requireDemo(allowed(x, "manage"));
    const name = v.note.trim(),
        description = v.description.trim(),
        limit = Number(v.limit),
        goal = Number(v.goal || 0);
    requireDemo(
        name &&
            name.length <= 60 &&
            description.length <= 240 &&
            categories.includes(v.category) &&
            ["Private", "Invite Only"].includes(v.privacy),
        "Check group name, category and privacy.",
    );
    requireDemo(
        Number.isSafeInteger(limit) &&
            limit >= (x?.members.length || 1) &&
            limit <= 10000,
        "Limit must fit current members and be at most 10,000.",
    );
    requireDemo(
        !v.goal || (Number.isFinite(goal) && goal > 0),
        "Enter a positive savings goal.",
    );
    if (creating) {
        x = {
            id: uniqueId(),
            created: now(),
            members: [u],
            tx: [],
            loans: [],
            log: [],
            archived: false,
        };
        data.groups.push(x);
        data.memberships.push(membership(x, u, "Owner"));
    }
    const enabled = v.privacy === "Private" && v.codes;
    requireDemo(
        !enabled ||
            !v.expires ||
            Date.parse(v.expires + "T23:59:59+08:00") > Date.now(),
        "Choose a future expiration date.",
    );
    Object.assign(x, {
        name,
        description,
        limit,
        goal: x.goal || 0,
        category: v.category,
        privacy: v.privacy,
        picture: v.picture || x.picture || "",
        code: enabled ? x.code || codeValue() : "",
        expires: enabled ? v.expires : "",
    });
    groupTarget(x, goal);
    logEvent(
        creating ? "created" : "updated",
        (creating ? "Created " : "Updated ") + name,
        x,
    );
    if (creating) {
        selectGroup(x);
        social.detail = null;
        social.tab = 0;
        page = 4;
    }
    return creating ? "Group created" : "Group updated";
}
function eligible(x, i) {
    requireDemo(x && !x.archived, "Group unavailable or archived.");
    requireDemo(data.accounts[i]?.active, "Account inactive.");
    requireDemo(!memberOf(x, i), "Already a member.");
    requireDemo(x.members.length < x.limit, "Group membership limit reached.");
}
function inviteUsers(x, ids, message = "") {
    requireDemo(allowed(x, "invite"));
    requireDemo(
        ids.length && new Set(ids).size === ids.length,
        "Select different users.",
    );
    requireDemo(
        ids.length + x.members.length <= x.limit,
        "Group membership limit reached.",
    );
    for (const i of ids) {
        eligible(x, i);
        requireDemo(
            !pendingInvites(x).some((inv) => inv.to === userId(i)),
            "Invitation already pending.",
        );
    }
    for (const i of ids) {
        data.invitations.unshift({
            id: uniqueId(),
            group: x.id,
            from: userId(u),
            to: userId(i),
            sent: now(),
            until: new Date(Date.now() + 7 * 86400000).toISOString(),
            message: message.trim().slice(0, 200),
            status: "Pending",
        });
        logEvent("invited", "Invited " + data.users[i], x);
    }
    return "Invitations sent";
}
function join(x, invitationId, code) {
    requireDemo(signedIn() && x && groupById(x.id) === x);
    const direct = pendingInvites(x).some(
        (inv) => inv.id === invitationId && inv.to === userId(u),
    );
    requireDemo(
        direct || (code && checkCode(code) === x),
        "Validate a code or accept a direct invitation.",
    );
    eligible(x, u);
    x.members.push(u);
    data.memberships.push(membership(x, u));
    for (const inv of pendingInvites(x))
        if (inv.to === userId(u)) inv.status = "Accepted";
    logEvent("joined", data.users[u] + " joined", x);
    selectGroup(x);
    social.detail = null;
    social.tab = 0;
    page = 4;
    return "Joined " + x.name;
}
function replyInvite(id, status) {
    const inv = data.invitations.find((a) => a.id === id);
    requireDemo(inv && pending(inv), "Invitation expired or already handled.");
    const x = groupById(inv.group);
    requireDemo(
        status === "Cancelled"
            ? allowed(x, "invite")
            : inv.to === userId(u) && ["Accepted", "Declined"].includes(status),
    );
    if (status === "Accepted") join(x, inv.id);
    inv.status = status;
    logEvent(status, "Invitation " + status.toLowerCase(), x);
    return "Invitation " + status.toLowerCase();
}
function checkCode(value) {
    const x = data.groups.find(
        (x) => x.code && x.code === value.trim().toUpperCase(),
    );
    requireDemo(
        x && x.privacy === "Private",
        "Invalid or disabled invitation code.",
    );
    requireDemo(
        !x.expires || Date.parse(x.expires + "T23:59:59+08:00") > Date.now(),
        "Invitation code expired.",
    );
    eligible(x, u);
    return x;
}
function selectGroup(x) {
    requireDemo(allowed(x, "finance"));
    gi = data.groups.indexOf(x);
    remember("last." + userId(u), x.id);
}
function selectedGroup() {
    const saved = preference("last." + userId(u), "");
    return data.groups.indexOf(
        joinedGroups().find((x) => x.id === saved) || joinedGroups()[0],
    );
}
const social = {
    tab: 0,
    detail: null,
    query: "",
    category: "",
    role: "",
    oldest: false,
    list: false,
    number: 1,
};
function socialReset() {
    Object.assign(social, {
        tab: 0,
        detail: null,
        query: "",
        category: "",
        role: "",
        number: 1,
    });
}
function tabTo(tab) {
    Object.assign(social, { tab, query: "", number: 1 });
    pageNumber = 1;
    render();
}
function groupDetails(id, tab = 0) {
    const x = groupById(id);
    if (!allowed(x)) return notify("Group unavailable");
    if (!x.archived) selectGroup(x);
    social.detail = id;
    page = 4;
    tabTo(tab);
    scrollTo(0, 0);
}
const btn = (label, action, primary = false) =>
    `<button type="button" class="${primary ? "primary" : ""}" onclick="${action}">${label}</button>`;
const tabs = (labels) =>
    `<div class="socialRow tabs">${labels.map((label, i) => `<button aria-pressed="${social.tab === i}" onclick="tabTo(${i})">${label}</button>`).join("")}</div>`;
const groupPic = (x) =>
    x.picture?.match(/^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/)
        ? `<img class="avatar photo" alt="" src="${x.picture}">`
        : `<span class="avatar">${esc(x.name.slice(0, 2).toUpperCase())}</span>`;
const groupActions = () =>
    btn("Join group", "joinDialog()") +
    btn(icon("plus") + " Create group", "groupForm()", true);
function switcher() {
    return `<div class="dropdown group"><button class="pick" data-bs-toggle="dropdown" aria-label="Switch group" aria-expanded="false">${gi < 0 ? icon(4) : groupPic(g)}<span>${esc(g.name || "Groups")}</span>${icon("down")}</button><div class="dropdown-menu">${joinedGroups()
        .map(
            (x) =>
                `<button class="dropdown-item" onclick="switchGroup(${data.groups.indexOf(x)})">${groupPic(x)} ${esc(x.name)} · ${groupRole(x)} ${x === g ? "✓" : ""}</button>`,
        )
        .join("")}<div class="socialRow">${groupActions()}</div></div></div>`;
}
function socialDialog(title, body, label, submit) {
    const form = $("form");
    form.onsubmit = null;
    form.oninput = null;
    form.noValidate = false;
    form.innerHTML = `<h2 id="formTitle">${title}</h2>${body}<p role="alert" id="socialError"></p><div class="socialRow">${btn(label ? "Cancel" : "Close", "$('modal').close()")}${label ? `<button class="primary" id="submitBtn" type="submit">${label}</button>` : ""}</div>`;
    form.onsubmit = (e) => {
        e.preventDefault();
        const button = $("submitBtn");
        if (!label || button.disabled) return;
        const fields = Object.fromEntries(new FormData(form));
        button.disabled = true;
        button.textContent = "Saving…";
        requestAnimationFrame(() => {
            if (button.isConnected && $("modal").open)
                changeDemo(() => submit(fields));
            button.disabled = false;
            button.textContent = label;
        });
    };
    if (!$("modal").open) $("modal").showModal();
    return form;
}
function choices(values, selected) {
    return values
        .map(
            (v) =>
                `<option ${v === selected ? "selected" : ""}>${esc(v)}</option>`,
        )
        .join("");
}
function groupForm(id) {
    const x = groupById(id);
    if (id && !allowed(x, "manage")) return notify("Owner access required.");
    let picture = "";
    const form = socialDialog(
        x ? "Edit group" : "Create group",
        `
 <label>Group name *<input name="note" maxlength="60" required value="${esc(x?.name || "")}"></label>
 <label>Description<textarea name="description" maxlength="240">${esc(x?.description || "")}</textarea></label>
 <label>Demo picture · PNG, JPEG or WebP up to 250 KB<input type="file" id="picture" accept="image/png,image/jpeg,image/webp"></label><div id="preview">${x ? groupPic(x) : ""}</div>
 <label>Category<select name="category">${choices(categories, x?.category)}</select></label>
 <label>Savings goal (₱)<input name="goal" type="number" min=".01" step=".01" value="${x?.goal || ""}"></label>
 <label>Maximum members *<input name="limit" required type="number" min="${x?.members.length || 1}" max="10000" value="${x?.limit || 30}"></label>
 <label>Privacy<select name="privacy">${choices(["Private", "Invite Only"], x?.privacy)}</select></label>
 <label><input name="codes" type="checkbox" ${x?.code ? "checked" : ""}> Allow invitation codes</label>
 <label>Code expiration (optional, PHT)<input type="date" name="expires" value="${esc(x?.expires || "")}"></label>`,
        x ? "Save changes" : "Create group",
        (v) => saveGroup(groupById(id), { ...v, picture }),
    );
    const fields = form.elements;
    fields.privacy.onchange = () => {
        fields.codes.disabled = fields.privacy.value === "Invite Only";
        fields.expires.disabled =
            fields.codes.disabled || !fields.codes.checked;
    };
    fields.codes.onchange = fields.privacy.onchange;
    fields.privacy.onchange();
    $("picture").onchange = async (e) => {
        const input = e.target,
            file = input.files[0];
        picture = "";
        input.setCustomValidity("");
        $("preview").replaceChildren();
        if (!file) return;
        const submit = $("submitBtn");
        submit.disabled = true;
        $("preview").textContent = "Loading preview…";
        try {
            requireDemo(
                ["image/png", "image/jpeg", "image/webp"].includes(file.type) &&
                    file.size <= 250000,
                "Use PNG, JPEG or WebP up to 250 KB.",
            );
            const bitmap = await createImageBitmap(file);
            bitmap.close();
            const reader = new FileReader();
            picture = await new Promise((resolve, reject) => {
                reader.onload = () => resolve(reader.result);
                reader.onerror = reject;
                reader.readAsDataURL(file);
            });
            $("preview").innerHTML = groupPic({ picture, name: "" });
        } catch {
            $("preview").textContent = "";
            input.setCustomValidity("Choose a valid image up to 250 KB.");
            input.reportValidity();
        } finally {
            submit.disabled = false;
        }
    };
}
function joinDialog() {
    socialDialog(
        "Join group",
        `<label>Demo invitation code<input id="joinCode" required maxlength="30"></label>${btn("Validate code", "previewCode()")}<div id="joinPreview"></div>`,
        "Confirm join",
        () => join(checkCode($("joinCode").value), null, $("joinCode").value),
    );
    $("submitBtn").disabled = true;
    $("joinCode").oninput = () => {
        $("submitBtn").disabled = true;
        $("joinPreview").replaceChildren();
    };
}
function previewCode() {
    try {
        const x = checkCode($("joinCode").value);
        $("joinPreview").innerHTML =
            `${groupPic(x)} ${esc(x.name)} · ${x.members.length} members`;
        $("submitBtn").disabled = false;
        $("socialError").textContent = "";
    } catch (e) {
        $("socialError").textContent = e.message;
    }
}

function inviteDialog(id, selected = -1) {
    const x = groupById(id);
    if (!allowed(x, "invite")) return notify("Manager access required.");
    const users = data.accounts
        .map((a, i) => i)
        .filter(
            (i) =>
                data.accounts[i].active &&
                !memberOf(x, i) &&
                !pendingInvites(x).some((inv) => inv.to === userId(i)),
        );
    const form = socialDialog(
        "Invite members",
        `<label>Search friends or usernames<input type="search" id="inviteSearch"></label><div id="candidates">${users.map((i) => `<label><input type="checkbox" name="who" value="${i}" ${selected === i ? "checked" : ""}>${name(i)} @${esc(data.accounts[i].username)} ${isFriend(i) ? "· Friend" : ""}</label>`).join("") || empty("No eligible users")}</div><small id="chosen"></small><label>Message (optional)<textarea maxlength="200" name="message"></textarea></label>`,
        "Send invitation",
        (v) =>
            inviteUsers(
                groupById(id),
                new FormData(form).getAll("who").map(Number),
                v.message,
            ),
    );
    form.oninput = () => {
        if (!$("candidates")) return;
        for (const label of $("candidates").children)
            label.hidden = !label.textContent
                .toLowerCase()
                .includes($("inviteSearch").value.toLowerCase());
        const ids = new FormData(form).getAll("who");
        $("chosen").textContent =
            "Selected · " + ids.map((i) => data.users[i]).join(", ");
        $("submitBtn").disabled = !ids.length;
    };
    form.oninput();
}
function invitationCard(inv, outgoing = false) {
    const x = groupById(inv.group);
    const answer = (status) =>
        btn(
            status === "Accepted"
                ? "Accept"
                : status === "Declined"
                  ? "Decline"
                  : "Cancel invitation",
            `changeDemo(()=>replyInvite('${inv.id}','${status}'))`,
            status === "Accepted",
        );
    return `<section>${groupPic(x)} <b>${esc(x.name)}</b><p>${outgoing ? "To " + name(userIndex(inv.to)) : "Invited by " + name(userIndex(inv.from))} · ${x.members.length} members</p><small>${pht(inv.sent)} PHT · Pending</small><p>${esc(inv.message)}</p><div class="socialRow">${outgoing ? answer("Cancelled") : answer("Accepted") + answer("Declined")}</div></section>`;
}
function searchBox(label) {
    return `<input id="socialSearch" type="search" aria-label="${label}" placeholder="${label}" value="${esc(social.query)}" oninput="searchSocial(this)">`;
}
function searchSocial(field) {
    const pos = field.selectionStart;
    social.query = field.value;
    social.number = pageNumber = 1;
    render();
    const next = $("socialSearch");
    next.focus();
    next.setSelectionRange(pos, pos);
}
const matches = (s) =>
    s.toLowerCase().includes(social.query.toLowerCase().trim());
function collection(items, draw, message) {
    const pages = Math.ceil(items.length / 6);
    social.number = Math.max(1, Math.min(social.number, pages));
    const start = (social.number - 1) * 6;
    return (
        `<div class="socialGrid ${social.list ? "asList" : ""}">${
            items
                .slice(start, start + 6)
                .map((item) => draw(item))
                .join("") || empty(message)
        }</div>` +
        (pages > 1
            ? `<div class="socialRow">${social.number > 1 ? btn("Previous", "social.number--;render()") : ""} ${social.number} / ${pages} ${social.number < pages ? btn("Next", "social.number++;render()") : ""}</div>`
            : "")
    );
}
function groupCard(x) {
    const open = `groupDetails('${x.id}'`;
    return `<section><div class="row">${groupPic(x)}<span class="badge">${groupRole(x)}</span><details><summary aria-label="Group menu">•••</summary>${btn("Settings", open + ",4)")}${!x.archived ? btn("Switch", `switchGroup(${data.groups.indexOf(x)})`) : ""}</details></div>
 <h2>${esc(x.name)}</h2><small>${esc(x.category)} · ${x.members.length} members · ${x.archived ? "Archived" : "Active"}</small><p>${esc(x.description)}</p>
 <small>Group available</small><div class="amount">${money(cash(x))}</div><p>My savings · ${money(balance(u, x))}</p>${btn("View group", open + ")", true)}</section>`;
}
function showGroups() {
    const detail = groupById(social.detail);
    if (allowed(detail)) return showDetail(detail);
    const all = joinedGroups();
    const stats = [
        ["Joined groups", all.length],
        ["Owned", all.filter((x) => allowed(x, "manage")).length],
        ["Invitations", inbox().length],
        ["My savings", money(sum(all.map((x) => balance(u, x))))],
    ];
    let html = `<div class="socialRow">${groupActions()}</div><div class="socialStats">${stats.map(([s, n]) => `<section><small>${s}</small><b>${n}</b></section>`).join("")}</div>${tabs(["My Groups", "Invitations", "Archived Groups"])}`;
    if (social.tab === 1)
        html += collection(inbox(), invitationCard, "No pending invitations");
    else {
        const filter = (key, values) =>
            `<select aria-label="Filter by ${key}" onchange="social.${key}=this.selectedIndex?this.value:'';social.number=1;render()"><option>All ${key === "role" ? "roles" : "categories"}</option>${choices(values, social[key])}</select>`;
        html += `<div class="socialRow">${searchBox("Search groups")}${filter("role", ["Owner", "Treasurer", "Member"])}${filter("category", categories)}${btn(social.oldest ? "Oldest first" : "Newest first", "social.oldest=!social.oldest;render()")}${btn(social.list ? "Grid view" : "List view", "social.list=!social.list;render()")}</div>`;
        const found = data.groups.filter(
            (x) =>
                allowed(x) &&
                x.archived === (social.tab === 2) &&
                matches(x.name + " " + x.description) &&
                (!social.role || groupRole(x) === social.role) &&
                (!social.category || social.category === x.category),
        );
        html += collection(
            social.oldest ? found : found.reverse(),
            groupCard,
            "No matching groups. Create a group or join with a code.",
        );
    }
    screen("Groups", html);
}
function askManage(id, action, i = u) {
    const x = groupById(id);
    const title = {
        role:
            groupRole(x, i) === "Treasurer"
                ? "Revoke Treasurer"
                : "Assign Treasurer",
        leave: "Leave group",
        remove: "Remove member",
        transfer: "Transfer ownership",
        archive: "Archive group",
        restore: "Restore group",
    }[action];
    confirmAction(
        title,
        x.name +
            " · " +
            data.users[i] +
            (action === "transfer"
                ? " becomes the only Owner. You will become a Member."
                : " · Financial history will be preserved."),
        () => changeDemo(() => manage(groupById(id), action, i)),
    );
}
function memberTable(x) {
    return (
        searchBox("Search members") +
        table(
            "Member ID|Member|Role|Status|Joined (PHT)|Contributed|Actions",
            x.members
                .filter((i) =>
                    matches(data.users[i] + " " + data.accounts[i].username),
                )
                .map((i) => {
                    const m = memberOf(x, i),
                        active = data.accounts[i].active;
                    const action = (label, key) =>
                        btn(label, `askManage('${x.id}','${key}',${i})`);
                    return [
                        m.id.slice(0, 8),
                        avatar(i) + name(i),
                        m.role,
                        active ? "Active" : "Inactive",
                        pht(m.joined),
                        allowed(x, "review") || i === u
                            ? money(transactionTotal(x, i, "Deposit"))
                            : "Private",
                        btn("View profile", `publicProfile(${i})`) +
                            (allowed(x, "manage") && i !== u
                                ? (active
                                      ? action(
                                            m.role === "Treasurer"
                                                ? "Revoke Treasurer"
                                                : "Assign Treasurer",
                                            "role",
                                        ) +
                                        action("Transfer ownership", "transfer")
                                      : "") + action("Remove", "remove")
                                : ""),
                    ];
                }),
        )
    );
}
function activityRows(x, limit = Infinity) {
    const events = data.events
        .filter((e) => e.group === x.id && visibleEvent(e, x))
        .map((e) => [e.time, e.actor, e.description]);
    const records = x.log
        .filter(([, i]) => allowed(x, "review") || i === u)
        .map(([d, i, s]) => [d, userId(i), s]);
    return [...events, ...records]
        .sort((a, b) => b[0].localeCompare(a[0]))
        .slice(0, limit)
        .map(([t, id, s]) => [
            t.length === 10 ? date(t) : pht(t),
            name(userIndex(id)),
            esc(s),
        ]);
}
function codeAction(id, action) {
    const x = groupById(id);
    if (!allowed(x, "manage") || x.privacy === "Invite Only") return;
    confirmAction(action + " code", "Existing codes will stop working.", () =>
        changeDemo(() => {
            const current = groupById(id);
            requireDemo(
                allowed(current, "manage") && current.privacy === "Private",
            );
            current.code = action === "Disable" ? "" : codeValue();
            current.expires = "";
            logEvent("code", action + " code", current);
            return "Invitation settings updated";
        }),
    );
}
async function copyCode(id) {
    const x = groupById(id);
    if (!allowed(x, "invite")) return;
    try {
        await navigator.clipboard.writeText(x.code);
        notify("Code copied");
    } catch {
        notify("Select the code and copy manually.");
    }
}
function groupSettings(x) {
    const ask = (label, key) => btn(label, `askManage('${x.id}','${key}')`);
    if (x.archived)
        return `<section>Archived · Read only ${allowed(x, "restore") ? ask("Restore group", "restore") : ""}</section>`;
    let html = `<section><h2>Group settings</h2><p>${x.privacy} · ${x.members.length} of ${x.limit} members</p><div class="socialRow">`;
    if (allowed(x, "manage"))
        html +=
            btn("Edit group", `groupForm('${x.id}')`) +
            btn("Transfer ownership", "tabTo(1)") +
            ask("Archive group", "archive");
    else html += ask("Leave group", "leave");
    if (allowed(x, "invite")) {
        html += btn("Invite members", `inviteDialog('${x.id}')`, true);
        if (x.privacy === "Private") {
            html += `<p>Demo code · <b>${esc(x.code || "Disabled")}</b> ${esc(x.expires || "")}</p>`;
            if (x.code) html += btn("Copy", `copyCode('${x.id}')`);
            if (allowed(x, "manage"))
                for (const action of x.code
                    ? ["Regenerate", "Disable"]
                    : ["Enable"])
                    html += btn(action, `codeAction('${x.id}','${action}')`);
        }
        html +=
            "</div></section><h2>Pending invitations</h2><div class='socialGrid'>" +
            (pendingInvites(x)
                .map((inv) => invitationCard(inv, true))
                .join("") || empty("No pending invitations"));
    }
    return html + "</div>" + (allowed(x, "invite") ? "" : "</section>");
}
function showDetail(x) {
    let html =
        btn("← My groups", "go(4)") +
        `<section>${groupPic(x)} <b>${groupRole(x)} · ${x.archived ? "Archived" : esc(x.category)}</b><p>${esc(x.description)}</p></section>` +
        tabs(["Overview", "Members", "Transactions", "Activity", "Settings"]);
    const activity = (n) =>
        `<section><h2>Group activity</h2>${table("Date (PHT)|Actor|Activity", activityRows(x, n))}</section>`;
    if (social.tab === 0)
        html +=
            `<section><h2>${money(cash(x))} available</h2>${x.archived ? "" : btn("Add Contribution", "edit(0)", true) + btn("Savings", "go(9)")}<p>My savings · ${money(balance(u, x))} · ${x.members.length} members</p>${x.goal ? `Goal · ${money(x.goal)} <progress aria-label="Savings goal" max="${x.goal}" value="${Math.max(0, cash(x))}"></progress>` : "No savings goal set"}</section>` +
            historyView(4, x) +
            activity(4);
    if (social.tab === 1) html += `<section>${memberTable(x)}</section>`;
    if (social.tab === 2) html += historyView(null, x);
    if (social.tab === 3) html += activity();
    if (social.tab === 4) html += groupSettings(x);
    screen(esc(x.name), html);
}
