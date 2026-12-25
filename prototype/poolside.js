const $ = (id) => document.getElementById(id),
    money = (n) =>
        (n < 0 ? "−₱" : "₱") +
        Math.abs(n).toLocaleString("en-PH", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        }),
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
    sum = (amounts) => totalCents(amounts, cents) / 100;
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
        "Savings",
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
        (ledgerTotal(group, i, type) +
            (type === "Deposit" ? ledgerTotal(group, i, "Reversal") : 0)) /
        100,
    balance = (i, group = g) => ledgerTotal(group, i) / 100,
    cash = (group = g) => ledgerTotal(group) / 100,
    late = (r) =>
        Math.max(0, (Date.parse(day()) - Date.parse(r.due)) / 86400000),
    debt = (r) =>
        r.status === "Active"
            ? (cents(r.n) + 50000 * late(r) - cents(r.paid)) / 100
            : 0,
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
    if (gi >= 0) g.log.unshift([now(), u, s, uniqueId()]);
    try {
        syncGoals();
        persistDemo();
    } catch {
        rollbackDemo();
        notify("Storage unavailable. Changes were not saved.");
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
    9: "M3 6h18v14H3z M3 6l14-4v4 M21 11h-7v4h7",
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
    if (!allowed(data.groups[index], "finance")) return;
    selectGroup(data.groups[index]);
    go(page === 9 ? 9 : 0);
}
function navigation() {
    $("nav").innerHTML = [0, 9, 1, 2, 3, 4, 5, 6, 7, 8]
        .map((i) =>
            i === 6 && !isAdmin()
                ? ""
                : `
 ${i === 0 ? "<small>OVERVIEW</small>" : i === 4 ? "<small>MANAGE</small>" : ""}
 <button title="${names[i]}" aria-label="${names[i]}" ${page === i ? 'class="active" aria-current="page"' : ""} onclick="go(${i})">${icon(i)}<span>${names[i]}</span></button>`,
        )
        .join("");
    $("reset").innerHTML = icon(2) + "<span>Reset demo</span>";
    const notices = [];
    const alerts = savingsAlerts();
    const socialNotices =
        alerts
            .map(([x, tab, text]) =>
                btn(
                    esc(x.name + " · " + text),
                    "switchGroup(" +
                        data.groups.indexOf(x) +
                        ");go(9);tabTo(" +
                        tab +
                        ")",
                ),
            )
            .join("") +
        (inbox().length
            ? btn(inbox().length + " group invitations", "go(4);tabTo(1)")
            : "") +
        (received().length
            ? btn(received().length + " friend requests", "go(5);tabTo(2)")
            : "");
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
 ${switcher()}
 <div class="dropdown">
 <button class="tool" id="bell" aria-label="Notifications, ${alerts.length + notices.length + inbox().length + received().length}" data-bs-toggle="dropdown" aria-expanded="false">${icon("bell")}${alerts.length + notices.length + inbox().length + received().length ? "<sup>" + (alerts.length + notices.length + inbox().length + received().length) + "</sup>" : ""}</button>
 <div class="dropdown-menu dropdown-menu-end" aria-labelledby="bell"><h2>Notifications</h2>${socialNotices}${notices.map((text) => '<button class="dropdown-item" onclick="go(3)">' + text + "</button>").join("") || "<p>No pending approvals or overdue loans.</p>"}</div></div>
 <button class="tool" aria-label="Switch theme" id="theme" title="Switch theme" onclick="toggleTheme()">${icon(dark ? "sun" : "moon")}<span>${dark ? "Light mode" : "Dark mode"}</span></button>
 <div class="dropdown"><button class="tool" id="profile" aria-label="Profile for ${name(u)}" data-bs-toggle="dropdown" aria-expanded="false">${avatar(u)}<span class="username">${name(u)}</span>${icon("down")}</button>
 <div class="dropdown-menu dropdown-menu-end" aria-labelledby="profile">${profileMenu()}</div></div>`;
    updateNav();
}
let pageNumber = 1;
function go(i) {
    if (!signedIn() || (i === 6 && !isAdmin())) return;
    closeNav();
    socialReset();
    resetSavingsFilters();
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
    const original = g;
    const action = yes
        ? "Approve"
        : loan.u === u
          ? "Cancel request"
          : "Decline";
    confirmAction(
        action,
        money(loan.n) + " · " + loan.note,
        () => original === g && loan === g.loans[i] && applyDecision(i, yes),
    );
}
function historyView(limit, x = g) {
    if (!allowed(x)) return "";
    return (
        "<section><div class=row><h2>Transactions</h2>" +
        (limit && x === g
            ? '<button class=link onclick="go(2)">View all →</button>'
            : "") +
        "</div>" +
        table(
            "Description|Member|Date|Type|Cash change",
            x.tx
                .filter((t) => allowed(x, "review") || t.u === u)
                .reverse()
                .slice(0, limit || Infinity)
                .map((t) => [
                    esc(t.note),
                    name(t.u),
                    date(t.d),
                    '<span class="badge ' +
                        (t.amount_centavos < 0 ? "gold" : "") +
                        '">' +
                        t.type +
                        "</span>",
                    "<b>" +
                        (t.amount_centavos < 0 ? "−" : "+") +
                        money(Math.abs(t.amount_centavos) / 100) +
                        "</b>",
                ]),
        ) +
        "</section>"
    );
}
function chart() {
    let a = Array.from(
            { length: 7 },
            (_, i) =>
                totalCents(
                    g.tx.filter((t) => t.d <= day(i * 5 - 30)),
                    (t) => t.amount_centavos,
                ) / 100,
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
    if (!allowed(data.groups[gi], "finance")) gi = selectedGroup();
    g = data.groups[gi] ?? { members: [], loans: [], tx: [], log: [] };
    navigation();
    if (page === 8) return showProfile();
    if (isAdmin() && (page === 6 || page === 7)) return showAdministration();
    if (page === 6) page = 0;
    if (page === 4) return showGroups();
    if (page === 5) return showFriends();
    if (gi < 0) return welcomeMember();
    if (page === 9) return showSavings();
    let pending = g.loans.findIndex((r) => r.status === "Pending" && r.l === u),
        total = savingsSummary(g, u).debt / 100;
    let actions = [
        '<button onclick="edit(1)">' +
            icon("spend") +
            ' Spend</button><button class=primary onclick="edit(0)">' +
            icon("plus") +
            " Add Contribution</button>",
        "",
        "",
        '<button class=primary onclick="edit(2)">' +
            icon("plus") +
            " Request loan</button>",
        "",
        "",
        "",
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
                g.members
                    .filter((i) => allowed(g, "review") || i === u)
                    .map((i) => [
                        name(i),
                        ...["Deposit", "Expense"].map((k) =>
                            money(Math.abs(transactionTotal(g, i, k))),
                        ),
                        money(balance(i)),
                        money(savingsSummary(g, i).debt / 100),
                    ]),
            ) +
            "</section>";
    if (page === 2) html += historyView();
    if (page === 3)
        html +=
            "<section><h2>Loans & requests</h2><p>Only the selected lender can approve. Each overdue calendar day adds ₱500 until fully paid. Repayments return to the lender’s savings.</p>" +
            (g.loans
                .map((r, i) =>
                    allowed(g, "review") || r.u === u || r.l === u
                        ? request(r, i)
                        : "",
                )
                .join("") ||
                empty("No loans yet. Request a loan to get started.")) +
            "</section>";
    if (page === 7)
        html +=
            "<section>" +
            table("Date (PHT)|Actor|Activity", activityRows(g)) +
            "</section>";
    $("content").innerHTML = html;
    $("content").setAttribute("aria-busy", "false");
}
function tx(i, n, type, note, related = null) {
    requireDemo(
        allowed(g, "finance") &&
            memberOf(g, i) &&
            ["Expense", "Loan out", "Repayment"].includes(type),
    );
    ledgerEntry(g, i, cents(n), type, note, related);
}
function applyDecision(i, yes) {
    if (!allowed(g, "finance")) return;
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
        if (r.own) tx(r.u, -r.own, "Expense", r.note, r.id);
        tx(r.l, -r.n, "Loan out", r.note + " for " + data.users[r.u], r.id);
        r.status = "Active";
    } else r.status = u === r.u ? "Cancelled" : "Declined";
    save(r.status + " · " + r.note + " · " + money(r.n));
}
function edit(k, index) {
    if (!signedIn()) return;
    if (k === 0) return contributionDialog();
    if (k === 3) return groupForm();
    if (k === 4) return inviteDialog(g.id);
    if (k === 5) return go(5);
    if (!allowed(g, "finance") || ![1, 2, 6].includes(k)) return;
    const editingGroup = g.id;
    $("form").oninput = null;
    if (k === 6 && (g.loans[index]?.u !== u || !debt(g.loans[index]))) return;
    $("form").onsubmit = null;
    let title = {
            1: "Spend savings",
            2: "Request loan",
            6: "Repay loan",
        }[k],
        others = g.members.filter((i) => i !== u && data.accounts[i].active),
        r = g.loans[index];
    let field = (s, h) => "<label>" + s + " *" + h + "</label>",
        amount = field(
            "Amount (₱)",
            '<input name=n type=number required min=0.01 max="' +
                (k === 6 ? debt(r) : 100000000) +
                '" step=0.01>',
        ),
        note = field(
            "Purpose",
            '<input name=note required maxlength=45 pattern=".*\\S.*">',
        );
    $("form").innerHTML =
        '<div class=row><h2 id="formTitle">' +
        title +
        '</h2><button type=button aria-label="Close" onclick="modal.close()">' +
        icon("close") +
        "</button></div>" +
        (k <= 2 || k === 6 ? amount : "") +
        ([1, 2].includes(k) ? note : "") +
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
            borrow =
                k === 2
                    ? n
                    : Math.max(0, Math.round(n * 100) - ledgerTotal(g, u)) /
                      100,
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
        if (
            !allowed(g, "finance") ||
            editingGroup !== g.id ||
            !$("modal").open ||
            !f.reportValidity()
        )
            return;
        let v = Object.fromEntries(new FormData(f)),
            n = +v.n,
            s = v.note?.trim(),
            msg = title;

        if (k === 1 || k === 2) {
            if (balance(u) < 0)
                return error("Check the negative savings balance first.");
            let own = k === 1 ? Math.min(n, balance(u)) : 0;
            if (n > own) {
                if (
                    !others.includes(+v.l) ||
                    cents(balance(+v.l)) < cents(n) - cents(own)
                )
                    return error(
                        "This member has insufficient available savings.",
                    );
                g.loans.unshift({
                    id: uniqueId(),
                    u,
                    l: +v.l,
                    n: (cents(n) - cents(own)) / 100,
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
        if (k === 6) {
            if (g.loans[index] !== r || r.u !== u || n > debt(r))
                return error("Loan changed. Reopen the repayment.");
            r.paid = (cents(r.paid) + cents(n)) / 100;
            tx(r.l, n, "Repayment", data.users[u] + " · " + r.note, r.id);
            if (!debt(r)) r.status = "Paid";
            msg = "Repaid " + money(n);
        }
        $("modal").close();
        save(msg);
    }
    $("modal").showModal();
}
