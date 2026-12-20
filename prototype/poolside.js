const $ = (id) => document.getElementById(id),
    money = (n) => "₱" + n.toLocaleString("en-PH"),
    day = (offset = 0) => {
        let d = new Date();
        d.setDate(d.getDate() + offset);
        return [
            d.getFullYear(),
            String(d.getMonth() + 1).padStart(2, "0"),
            String(d.getDate()).padStart(2, "0"),
        ].join("-");
    },
    date = (d) =>
        new Date(d + "T00:00").toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
        }),
    esc = (s) =>
        String(s)
            .replaceAll("&", "&amp;")
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;")
            .replaceAll('"', "&quot;"),
    sum = (a) => a.reduce((x, y) => x + y, 0);
let seed = {
    users: ["Jerraidee Centeno", "Mika Reyes", "Luis Garcia", "Ana Cruz"],
    groups: [
        {
            name: "Campus Crew",
            members: [0, 1, 2, 3],
            tx: [
                [-35, 1, 4500],
                [-28, 0, 3000],
                [-23, 2, 6000],
                [-18, 3, 4000],
                [-14, 1, -1500, "Event supplies"],
                [-10, 0, 2000],
                [-6, 3, 3000],
                [-4, 0, -1200, "Study materials"],
                [-2, 1, 5500],
                [-1, 2, 1500],
            ].map(([d, u, n, note]) => ({
                d: day(d),
                u,
                n,
                note: note || "Savings contribution",
                type: n > 0 ? "Deposit" : "Expense",
            })),
            loans: [
                {
                    u: 1,
                    l: 0,
                    n: 1500,
                    own: 0,
                    due: day(14),
                    note: "Laptop repair",
                    status: "Pending",
                    paid: 0,
                },
            ],
            log: [],
        },
    ],
};
let data,
    gi = 0,
    u = null,
    page = 0,
    g,
    timer;
try {
    data =
        localStorage.poolside1 === undefined
            ? structuredClone(seed)
            : JSON.parse(localStorage.poolside1);
    if (!Array.isArray(data.users) || !Array.isArray(data.groups))
        throw Error("Invalid demo records");
} catch {
    throw Error("Cannot read demo data. Original storage preserved.");
}
const names = [
        "Dashboard",
        "Analysis",
        "History",
        "Borrowing",
        "Groups",
        "Friends",
        "Users",
        "Activity log",
        "My profile",
    ],
    paths = [
        "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
        "M4 20V10m8 10V4m8 16v-7",
        "M3 11a9 9 0 1 1 2 7M3 4v7h6m3-4v6l4 2",
        "M3 7h18l-4-4M21 17H3l4 4",
        "M12 3l10 5-10 5L2 8zM2 13l10 5 10-5M2 18l10 5 10-5",
        "M9 12a4 4 0 1 0 0-8 4 4 0 1 0 0 8M2 21a7 7 0 0 1 14 0m3-14v6m-3-3h6",
        "M12 12a5 5 0 1 0 0-10 5 5 0 1 0 0 10M3 22a9 9 0 0 1 18 0",
        "M2 12h5l3-8 4 16 3-8h5",
    ];
const icon = (i) =>
        '<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="' +
        paths[i] +
        '"/></svg>',
    name = (i) => esc(data.users[i]),
    avatar = (i) =>
        photos.has(i)
            ? '<img class="avatar photo" alt="" src="' + photos.get(i) + '"> '
            : "<span class=avatar>" +
              esc(
                  data.users[i]
                      .split(" ")
                      .map((s) => s[0])
                      .join("")
                      .slice(0, 2)
                      .toUpperCase(),
              ) +
              "</span> ",
    transactionTotal = (group, i, type) =>
        sum(
            group.tx
                .filter((t) => t.u === i && t.type === type)
                .map((t) => t.n),
        ),
    balance = (i, group = g) =>
        sum(group.tx.filter((t) => t.u === i).map((t) => t.n)),
    cash = () => sum(g.tx.map((t) => t.n)),
    late = (r) =>
        Math.max(0, (Date.parse(day()) - Date.parse(r.due)) / 86400000),
    debt = (r) => (r.status === "Active" ? r.n + 500 * late(r) - r.paid : 0),
    options = (ids, sel) =>
        ids
            .map(
                (i) =>
                    '<option value="' +
                    i +
                    '" ' +
                    (i === sel ? "selected" : "") +
                    ">" +
                    name(i) +
                    "</option>",
            )
            .join("");
function notify(s) {
    $("toast").textContent = s;
    clearTimeout(timer);
    timer = setTimeout(() => ($("toast").textContent = ""), 3500);
}
function save(s) {
    pageNumber = 1;
    if (gi >= 0) g.log.unshift([day(), u, s]);
    try {
        localStorage.poolside1 = JSON.stringify(data);
    } catch {
        notify("Storage unavailable. Changes last until reload.");
        render();
        return;
    }
    render();
    notify(s);
}
// UI preferences are separate from the existing poolside1 financial records.
const phone = matchMedia("(max-width: 860px)");
const body = document.body;
function preference(key, fallback) {
    try {
        return localStorage.getItem("poolside." + key) ?? fallback;
    } catch {
        return fallback;
    }
}
function remember(key, value) {
    try {
        localStorage.setItem("poolside." + key, value);
    } catch {
        notify("Preference saved for this session only.");
    }
}
body.classList.toggle("compact", preference("compact", "false") === "true");
body.classList.toggle(
    "dark",
    preference(
        "theme",
        matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light",
    ) === "dark",
);

Object.assign(paths, {
    8: paths[6],
    menu: "M3 6h18M3 12h18M3 18h18",
    back: "M15 5l-7 7 7 7",
    next: "M9 5l7 7-7 7",
    down: "M6 9l6 6 6-6",
    bell: "M18 9a6 6 0 0 0-12 0c0 5-2 6-3 8h18c-1-2-3-3-3-8M10 21h4",
    moon: "M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z",
    sun: "M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1",
    plus: "M5 12h14M12 5v14",
    spend: "M5 19 19 5M6 5h13v13",
    close: "M6 6l12 12M6 18 18 6",
    empty: "M3 13l4-9h10l4 9v7H3zM3 13h6l2 3h2l2-3h6",
});
function updateNav() {
    const open = phone.matches
        ? body.classList.contains("drawer")
        : !body.classList.contains("compact");
    const button = $("collapse");
    button.title = phone.matches
        ? "Close menu"
        : open
          ? "Collapse sidebar"
          : "Expand sidebar";
    button.setAttribute("aria-label", button.title);
    button.setAttribute("aria-expanded", open);
    button.innerHTML = icon(phone.matches ? "close" : open ? "back" : "next");
    $("sidebar").inert = phone.matches && !open;
    document.querySelector("main").inert = phone.matches && open;
    $("menu")?.setAttribute("aria-expanded", phone.matches && open);
}
function closeNav() {
    const wasOpen = body.classList.contains("drawer");
    body.classList.remove("drawer");
    updateNav();
    if (wasOpen) $("menu")?.focus();
}
function toggleNav() {
    if (phone.matches) {
        if (body.classList.contains("drawer")) return closeNav();
        body.classList.add("drawer");
        updateNav();
        $("collapse").focus();
    } else {
        remember("compact", body.classList.toggle("compact"));
        updateNav();
    }
}
phone.addEventListener("change", closeNav);
document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !document.querySelector("dialog[open]"))
        closeNav();
});
function toggleTheme() {
    const dark = body.classList.toggle("dark");
    remember("theme", dark ? "dark" : "light");
    $("theme").innerHTML =
        icon(dark ? "sun" : "moon") +
        "<span>" +
        (dark ? "Light mode" : "Dark mode") +
        "</span>";
}
function switchGroup(index) {
    if (!data.groups[index]?.members.includes(u)) return;
    gi = index;
    go(0);
}
function navigation() {
    $("nav").innerHTML = names
        .map((label, i) =>
            i === 6 && !isAdmin()
                ? ""
                : `
 ${i === 0 ? "<small>OVERVIEW</small>" : i === 4 ? "<small>MANAGE</small>" : ""}
 <button title="${label}" aria-label="${label}" ${page === i ? 'class="active" aria-current="page"' : ""} onclick="go(${i})">${icon(i)}<span>${label}</span></button>`,
        )
        .join("");
    $("reset").innerHTML = icon(2) + "<span>Reset demo</span>";
    const notices = [];
    for (const loan of g.loans) {
        if (loan.status === "Pending" && loan.l === u)
            notices.push(name(loan.u) + " requested " + money(loan.n));
        if (loan.u === u && debt(loan) && late(loan))
            notices.push(money(debt(loan)) + " overdue · " + esc(loan.note));
    }
    // Dispose old dropdowns before replacing their buttons and Popper references.
    $("topbar")
        .querySelectorAll("[data-bs-toggle]")
        .forEach((button) => bootstrap.Dropdown.getInstance(button)?.dispose());
    const dark = body.classList.contains("dark");
    $("topbar").innerHTML = `
 <button id="menu" aria-controls="sidebar" aria-label="Open menu" onclick="toggleNav()">${icon("menu")}</button>
 <div class="group">${icon(4)}<select aria-label="Group" ${gi < 0 ? "disabled" : ""} onchange="switchGroup(+this.value)">${gi < 0 ? "<option>No groups</option>" : ""}${data.groups.map((group, i) => (!group.members.includes(u) ? "" : '<option value="' + i + '" ' + (i === gi ? "selected" : "") + ">" + esc(group.name) + "</option>")).join("")}</select></div>
 <div class="dropdown">
 <button class="tool" id="bell" aria-label="Notifications, ${notices.length}" data-bs-toggle="dropdown" aria-expanded="false">${icon("bell")}${notices.length ? "<sup>" + notices.length + "</sup>" : ""}</button>
 <div class="dropdown-menu dropdown-menu-end" aria-labelledby="bell"><h2>Notifications</h2>${notices.map((text) => '<button class="dropdown-item" onclick="go(3)">' + text + "</button>").join("") || "<p>No pending approvals or overdue loans.</p>"}</div></div>
 <button class="tool" aria-label="Switch theme" id="theme" title="Switch theme" onclick="toggleTheme()">${icon(dark ? "sun" : "moon")}<span>${dark ? "Light mode" : "Dark mode"}</span></button>
 <div class="dropdown"><button class="tool" id="profile" aria-label="Profile for ${name(u)}" data-bs-toggle="dropdown" aria-expanded="false">${avatar(u)}<span class="username">${name(u)}</span>${icon("down")}</button>
 <div class="dropdown-menu dropdown-menu-end" aria-labelledby="profile">${profileMenu()}</div></div>`;
    updateNav();
}
let pageNumber = 1;
function go(i) {
    if (!signedIn() || (i === 6 && !isAdmin())) return;
    closeNav();
    page = i;
    pageNumber = 1;
    render();
    scrollTo(0, 0);
    document.querySelector("h1").focus({ preventScroll: true });
}
function empty(text) {
    return '<div class="empty">' + icon("empty") + text + "</div>";
}
function changePage(delta) {
    pageNumber += delta;
    render();
    document.querySelector(".pager")?.focus({ preventScroll: true });
}
function table(head, rows) {
    const columns = head.split("|");
    if (!rows.length)
        return empty(
            page === 7
                ? "No activity yet. Changes to this group will appear here."
                : page === 2 || page === 0
                  ? "No transactions yet. Contribute to start saving."
                  : "No records yet.",
        );
    const size = 6;
    const count = Math.ceil(rows.length / size);
    pageNumber = Math.min(count, Math.max(1, pageNumber));
    const start = (pageNumber - 1) * size;
    const items = rows.slice(start, start + size);
    return `<div class="scroll" tabindex="0" role="region" aria-label="${names[page]} table">
 <table><thead><tr>${columns.map((label) => '<th scope="col">' + label + "</th>").join("")}</tr></thead>
 <tbody>${items.map((row) => "<tr>" + row.map((cell) => "<td>" + cell + "</td>").join("") + "</tr>").join("")}</tbody></table></div>
 ${
     count > 1
         ? `<div class="pager" tabindex="-1"><small aria-live="polite">${start + 1}–${start + items.length} of ${rows.length}</small>
 <button aria-label="Previous page" onclick="changePage(-1)" ${pageNumber === 1 ? "disabled" : ""}>${icon("back")}</button>
 <b>${pageNumber} / ${count}</b>
 <button aria-label="Next page" onclick="changePage(1)" ${pageNumber === count ? "disabled" : ""}>${icon("next")}</button></div>`
         : ""
 }`;
}
// Only run the original mutation after an explicit decision. Escape always cancels.
function confirmAction(label, detail, action) {
    const box = $("confirmBox");
    $("question").textContent = label + "?";
    $("detail").textContent = detail;
    $("accept").textContent = label;
    box.returnValue = "";
    box.onclose = () => {
        if (box.returnValue === "yes") action();
    };
    box.showModal();
}
function resetDemo() {
    confirmAction(
        "Reset demo",
        "All demo accounts, local groups, transactions and requests will be replaced by sample data.",
        () => {
            try {
                localStorage.removeItem("poolside1");
                localStorage.removeItem("poolside.email");
                sessionStorage.removeItem("poolside.user");
                location.reload();
            } catch {
                notify("Unable to clear local storage.");
            }
        },
    );
}
function decide(i, yes) {
    const loan = g.loans[i];
    const action = yes
        ? "Approve"
        : loan.u === u
          ? "Cancel request"
          : "Decline";
    confirmAction(action, money(loan.n) + " · " + loan.note, () =>
        applyDecision(i, yes),
    );
}
function historyView(limit) {
    return (
        "<section><div class=row><h2>Transactions</h2>" +
        (limit
            ? '<button class=link onclick="go(2)">View all →</button>'
            : "") +
        "</div>" +
        table(
            "Description|Member|Date|Type|Cash change",
            g.tx
                .slice()
                .reverse()
                .slice(0, limit || Infinity)
                .map((t) => [
                    esc(t.note),
                    name(t.u),
                    date(t.d),
                    '<span class="badge ' +
                        (t.n < 0 ? "gold" : "") +
                        '">' +
                        t.type +
                        "</span>",
                    "<b>" +
                        (t.n < 0 ? "−" : "+") +
                        money(Math.abs(t.n)) +
                        "</b>",
                ]),
        ) +
        "</section>"
    );
}
function chart() {
    let a = Array.from({ length: 7 }, (_, i) =>
            sum(g.tx.filter((t) => t.d <= day(i * 5 - 30)).map((t) => t.n)),
        ),
        max = Math.max(...a, 1),
        points = a
            .map((n, i) => i * 100 + "," + (170 - (n / max) * 154))
            .join(" ");
    return (
        "<section><div class=row><h2>Group cash balance</h2><small>Last 30 days</small></div><p class=tick>Peak sampled balance · " +
        money(max === 1 && a.every((x) => !x) ? 0 : max) +
        '</p><svg class=chart viewBox="-6 0 612 180" preserveAspectRatio="none"><defs><linearGradient id=fill x2="0" y2="1"><stop stop-color="#80d59b" stop-opacity=".5"/><stop offset="1" stop-color="#80d59b" stop-opacity=".03"/></linearGradient></defs>' +
        [16, 67, 119, 170]
            .map(
                (y) =>
                    '<path d="M0 ' +
                    y +
                    'h600" stroke="#dde6df" stroke-dasharray="5 5"/>',
            )
            .join("") +
        '<polygon points="0,170 ' +
        points +
        ' 600,170" fill="url(#fill)"/><polyline points="' +
        points +
        '" stroke="#21815b" stroke-width="4" stroke-linejoin="round" fill="none"/>' +
        a
            .map(
                (n, i) =>
                    '<circle cx="' +
                    i * 100 +
                    '" cy="' +
                    (170 - (n / max) * 154) +
                    '" r="5" fill="white" stroke="#21815b" stroke-width="3"><title>' +
                    money(n) +
                    "</title></circle>",
            )
            .join("") +
        '</svg><div class="row tick">' +
        a
            .map(
                (n, i) =>
                    '<span title="' +
                    money(n) +
                    '">' +
                    (i === 6 ? "Today" : date(day(i * 5 - 30)).split(",")[0]) +
                    "</span>",
            )
            .join("") +
        "</div></section>"
    );
}
function request(r, i) {
    return (
        "<hr><div class=row><b>" +
        avatar(r.u) +
        name(r.u) +
        '</b><span class="badge ' +
        (r.status === "Pending" || (debt(r) && late(r)) ? "gold" : "") +
        '">' +
        (debt(r) && late(r) ? "Overdue" : r.status) +
        '</span></div><h2 style="margin-top:15px">' +
        money(debt(r) || r.n) +
        " · " +
        esc(r.note) +
        "</h2><p><small>Lender · " +
        name(r.l) +
        "<br>Due " +
        date(r.due) +
        (r.own ? " · Own funds " + money(r.own) : "") +
        (debt(r)
            ? "<br>Principal " +
              money(r.n) +
              " · Fees " +
              money(500 * late(r)) +
              " · Paid " +
              money(r.paid)
            : "") +
        "</small></p><div class=flex>" +
        (r.status === "Pending" && r.l === u
            ? '<button class=primary onclick="decide(' +
              i +
              ',true)">Approve</button><button onclick="decide(' +
              i +
              ',false)">Decline</button>'
            : r.status === "Pending" && r.u === u
              ? '<button onclick="decide(' +
                i +
                ',false)">Cancel request</button>'
              : debt(r) && r.u === u
                ? '<button class=primary onclick="edit(6,' +
                  i +
                  ')">Repay</button>'
                : "") +
        "</div>"
    );
}
const art =
    '<svg class=art viewBox="0 0 150 150"><circle cx="120" cy="110" r="99" fill="none" stroke="#44856d"/><circle cx="120" cy="110" r="83" fill="none" stroke="#44856d"/>' +
    [0, 1, 2, 3, 4]
        .map(
            (i) =>
                '<ellipse cx="91" cy="' +
                (137 - i * 10) +
                '" rx="43" ry="15" fill="#98cb5b" stroke="#175641" stroke-width="2"/>',
        )
        .join("") +
    '<g transform="rotate(-24 87 62)"><circle cx="87" cy="62" r="38" fill="#90ba55" stroke="#175641" stroke-width="2"/><circle cx="92" cy="60" r="38" fill="#d4fa87" stroke="#175641" stroke-width="2"/><circle cx="92" cy="60" r="30" fill="none" stroke="#88b751" stroke-width="2"/><text x="77" y="75" font-size="44" font-weight="bold" fill="#236044">₱</text></g><path fill="#e5ffac" d="M26 40l4 12 10 4-10 3-4 12-4-12-10-3 10-4z"/></svg>';
function render() {
    if (!signedIn()) return showAccess();
    if (!data.groups[gi]?.members.includes(u))
        gi = data.groups.findIndex((group) => group.members.includes(u));
    g = data.groups[gi] ?? { members: [], loans: [], tx: [], log: [] };
    navigation();
    if (page === 8) return showProfile();
    if (isAdmin() && (page === 6 || page === 7)) return showAdministration();
    if (page === 6) page = 0;
    if (gi < 0 && page !== 5) return welcomeMember();
    let pending = g.loans.findIndex((r) => r.status === "Pending" && r.l === u),
        total = sum(g.loans.filter((r) => r.u === u).map(debt)),
        ids = data.users.map((_, i) => i);
    let actions = [
        '<button onclick="edit(1)">' +
            icon("spend") +
            ' Spend</button><button class=primary onclick="edit(0)">' +
            icon("plus") +
            " Contribute</button>",
        "",
        "",
        '<button class=primary onclick="edit(2)">' +
            icon("plus") +
            " Request loan</button>",
        (ownsGroup() ? '<button onclick="edit(4)">Add member</button>' : "") +
            '<button class=primary onclick="edit(3)">' +
            icon("plus") +
            " Create group</button>",
        '<button class=primary onclick="edit(5)">' +
            icon("plus") +
            " Add friend</button>",
        '<button class=primary onclick="edit(5)">' +
            icon("plus") +
            " Add user</button>",
        '<button onclick="resetDemo()">Reset demo</button>',
    ];
    let html =
        '<div class="row intro"><div><h1 tabindex="-1">' +
        names[page] +
        "</h1><small>" +
        esc(g.name || "Directory") +
        "　·　" +
        g.members.length +
        " member" +
        (g.members.length === 1 ? "" : "s") +
        "</small></div><div class=flex>" +
        actions[page] +
        "</div></div>";
    if (page <= 1)
        html +=
            "<div class=grid><section class=hero>" +
            art +
            "<b>Group savings</b><div class=amount>" +
            money(cash()) +
            "</div><small>Available cash</small></section><section><div class=row><b>My savings</b>" +
            icon(4) +
            "</div><div class=amount>" +
            money(balance(u)) +
            "</div><small>Available to spend</small></section><section><div class=row><b>My debt</b>" +
            icon(3) +
            "</div><div class=amount>" +
            money(total) +
            "</div><small>" +
            (total ? "Includes accrued fees" : "No outstanding loans") +
            "</small></section></div>";
    if (!page)
        html +=
            "<div class=split>" +
            chart() +
            '<section><div class=row><h2>Approval inbox</h2><button class=link onclick="go(3)">View all →</button></div>' +
            (pending < 0
                ? empty("No requests waiting for you.")
                : request(g.loans[pending], pending)) +
            "</section></div>" +
            historyView(5);
    if (page === 1)
        html +=
            chart() +
            "<section><h2>Member breakdown</h2>" +
            table(
                "Member|Contributed|Spent from savings|Available|Debt",
                g.members.map((i) => [
                    name(i),
                    ...["Deposit", "Expense"].map((k) =>
                        money(Math.abs(transactionTotal(g, i, k))),
                    ),
                    money(balance(i)),
                    money(sum(g.loans.filter((r) => r.u === i).map(debt))),
                ]),
            ) +
            "</section>";
    if (page === 2) html += historyView();
    if (page === 3)
        html +=
            "<section><h2>Loans & requests</h2><p>Only the selected lender can approve. Each overdue calendar day adds ₱500 until fully paid. Repayments return to the lender’s savings.</p>" +
            (g.loans.map(request).join("") ||
                empty("No loans yet. Request a loan to get started.")) +
            "</section>";
    if (page === 4)
        html +=
            "<section>" +
            table(
                "Group|Creator|Members|Cash|Action",
                data.groups
                    .map((x, i) =>
                        !x.members.includes(u)
                            ? null
                            : [
                                  esc(x.name),
                                  name(x.members[0]),
                                  x.members.length,
                                  money(sum(x.tx.map((t) => t.n))),
                                  i === gi
                                      ? "Selected"
                                      : '<button onclick="switchGroup(' +
                                        i +
                                        ')">Open</button>',
                              ],
                    )
                    .filter(Boolean),
            ) +
            "</section><section><h2>Current members</h2>" +
            g.members
                .map((i) => "<p>" + avatar(i) + name(i) + "</p>")
                .join("") +
            "</section>";
    if (page === 5)
        html +=
            "<section><p>Only group owners can add active friends to their group.</p>" +
            table(
                "ID|Name|Groups|Current group|Action",
                ids
                    .filter((i) => i !== u)
                    .map((i) => [
                        i + 1,
                        avatar(i) + name(i),
                        data.groups.filter((x) => x.members.includes(i)).length,
                        g.members.includes(i) ? "Member" : "Outside",
                        g.members.includes(i)
                            ? "Joined"
                            : !ownsGroup() || !data.accounts[i].active
                              ? "—"
                              : '<button onclick="add(' +
                                i +
                                ')">Add to group</button>',
                    ]),
            ) +
            "</section>";
    if (page === 7)
        html +=
            "<section>" +
            table(
                "Date|Actor|Action|Group|Record",
                g.log.map(([d, i, s], j) => [
                    date(d),
                    name(i),
                    esc(s),
                    esc(g.name),
                    g.log.length - j,
                ]),
            ) +
            "<p><small>Tracks actions since the demo started. Sample transactions are in History.</small></p></section>";
    $("content").innerHTML = html;
    $("content").setAttribute("aria-busy", "false");
}
function add(i) {
    if (
        !signedIn() ||
        !ownsGroup() ||
        !data.accounts[i]?.active ||
        g.members.includes(i)
    )
        return;
    g.members.push(i);
    save("Added " + data.users[i] + " to group");
}
function tx(i, n, type, note) {
    g.tx.push({ d: day(), u: i, n, type, note });
}
function applyDecision(i, yes) {
    let r = g.loans[i];
    if (
        !signedIn() ||
        !r ||
        (r.l !== u && (yes || r.u !== u)) ||
        r.status !== "Pending"
    )
        return;
    if (yes) {
        if (r.due < day() || balance(r.l) < r.n || balance(r.u) < r.own)
            return notify(
                "Date expired or funds changed. Decline and request again.",
            );
        if (r.own) tx(r.u, -r.own, "Expense", r.note);
        tx(r.l, -r.n, "Loan out", r.note + " for " + data.users[r.u]);
        r.status = "Active";
    } else r.status = u === r.u ? "Cancelled" : "Declined";
    save(r.status + " · " + r.note + " · " + money(r.n));
}
function edit(k, index) {
    if (
        !signedIn() ||
        (gi < 0 && ![3, 5].includes(k)) ||
        (k === 4 && !ownsGroup())
    )
        return;
    if (k === 6 && (g.loans[index]?.u !== u || !debt(g.loans[index]))) return;
    if (k === 5 && !data.registration)
        return notify("New accounts are paused by the administrator.");
    $("form").onsubmit = null;
    let title = [
            "Contribute",
            "Spend savings",
            "Request loan",
            "Create group",
            "Add member",
            "Add friend / user",
            "Repay loan",
        ][k],
        ids = data.users.map((_, i) => i),
        others = g.members.filter((i) => i !== u && data.accounts[i].active),
        outside = ids.filter(
            (i) => data.accounts[i].active && !g.members.includes(i),
        ),
        r = g.loans[index];
    if (k === 4 && !outside.length)
        return notify("Everyone is already a member. Add a new friend first.");
    let field = (s, h) => "<label>" + s + " *" + h + "</label>",
        amount = field(
            "Amount (₱)",
            '<input name=n type=number required min=1 max="' +
                (k === 6 ? debt(r) : 100000000) +
                '" step=1>',
        ),
        note = field(
            k === 3 ? "Group name" : k === 5 ? "Full name" : "Purpose",
            '<input name=note required maxlength=45 pattern=".*\\S.*">',
        );
    $("form").innerHTML =
        '<div class=row><h2 id="formTitle">' +
        title +
        '</h2><button type=button aria-label="Close" onclick="modal.close()">' +
        icon("close") +
        "</button></div>" +
        (k <= 2 || k === 6 ? amount : "") +
        ([1, 2, 3, 5].includes(k) ? note : "") +
        (k === 4
            ? field(
                  "Friend",
                  "<select name=m>" + options(outside) + "</select>",
              )
            : "") +
        "<div id=extra></div><p id=error role=alert></p><button id=submitBtn class=primary>" +
        title +
        "</button>";
    let f = $("form"),
        error = (s) => ($("error").textContent = s);
    $("error").setAttribute("aria-live", "polite");
    f.querySelectorAll("input").forEach((input) => {
        input.oninvalid = () => error(input.validationMessage);
    });
    function update() {
        let n = +f.elements.n.value,
            borrow = k === 2 ? n : Math.max(0, n - balance(u)),
            need = k === 2 || borrow > 0;
        $("extra").innerHTML =
            "<p>Available savings · " +
            money(balance(u)) +
            "</p>" +
            (need
                ? "<p>Request <b>" +
                  money(borrow) +
                  "</b> from another member. Nothing is spent until approval.</p>" +
                  field(
                      "Lender",
                      "<select required name=l>" +
                          others
                              .map(
                                  (i) =>
                                      '<option value="' +
                                      i +
                                      '">' +
                                      name(i) +
                                      " · " +
                                      money(balance(i)) +
                                      "</option>",
                              )
                              .join("") +
                          "</select>",
                  ) +
                  field(
                      "Due date",
                      '<input type=date name=due required min="' +
                          day(1) +
                          '" value="' +
                          day(14) +
                          '">',
                  ) +
                  "<small>Late fee · ₱500 per overdue day. " +
                  (!others.length ? "Add another group member first." : "") +
                  "</small>"
                : "");
        $("submitBtn").textContent = need ? "Send request" : title;
    }
    if (k === 1 || k === 2) {
        f.elements.n.oninput = update;
        update();
    }
    if (k === 6)
        $("extra").textContent =
            "Outstanding · " + money(debt(r)) + " including fees";
    f.onsubmit = (e) => {
        e.preventDefault();
        if (k === 1 || k === 6) {
            const amount = Number(f.elements.n.value);
            const label =
                k === 6
                    ? "Repay"
                    : amount > balance(u)
                      ? "Send request"
                      : "Spend";
            confirmAction(
                label,
                money(amount) +
                    " · " +
                    (k === 6 ? r.note : f.elements.note.value),
                submitForm,
            );
        } else submitForm();
    };
    function submitForm() {
        if (!signedIn() || !$("modal").open || !f.reportValidity()) return;
        let v = Object.fromEntries(new FormData(f)),
            n = +v.n,
            s = v.note?.trim(),
            msg = title;
        if (k === 0) {
            tx(u, n, "Deposit", "Savings contribution");
            msg = "Contributed " + money(n);
        }
        if (k === 1 || k === 2) {
            let own = k === 1 ? Math.min(n, balance(u)) : 0;
            if (n > own) {
                if (!others.includes(+v.l) || balance(+v.l) < n - own)
                    return error(
                        "This member has insufficient available savings.",
                    );
                g.loans.unshift({
                    u,
                    l: +v.l,
                    n: n - own,
                    own,
                    due: v.due,
                    note: s,
                    status: "Pending",
                    paid: 0,
                });
                msg =
                    "Requested " + money(n - own) + " from " + data.users[v.l];
                page = 3;
            } else {
                tx(u, -n, "Expense", s);
                msg = "Spent " + money(n) + " · " + s;
            }
        }
        if (k === 3) {
            g = { name: s, members: [u], tx: [], loans: [], log: [] };
            gi = data.groups.push(g) - 1;
            msg = "Created " + s;
        }
        if (k === 4) {
            $("modal").close();
            return add(+v.m);
        }
        if (k === 5) {
            if (data.users.some((x) => x.toLowerCase() === s.toLowerCase()))
                return error("Name already exists.");
            appendMember(s);
            data.audit.unshift([
                day(),
                u,
                "Added directory member · ID " + data.users.length,
            ]);
            msg = "Added " + s + " to directory";
        }
        if (k === 6) {
            r.paid += n;
            tx(r.l, n, "Repayment", data.users[u] + " · " + r.note);
            if (!debt(r)) r.status = "Paid";
            msg = "Repaid " + money(n);
        }
        $("modal").close();
        save(msg);
    }
    $("modal").showModal();
}
