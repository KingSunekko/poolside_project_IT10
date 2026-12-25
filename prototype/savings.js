let savingsFilters = {};
function resetSavingsFilters() {
    savingsFilters = {};
}
function clearSavingsView() {
    $("modal").close();
    $("form").replaceChildren();
    resetSavingsFilters();
}
function contributionDialog(previous = null) {
    const x = g,
        actor = userId(u),
        id = uniqueId();
    if (!allowed(x, "finance") || (previous && previous.user_id !== actor))
        return;
    const form = socialDialog(
        "Add Contribution",
        `
 <p>Simulation only. Use fictional details and sample receipts. Never enter passwords or OTPs.</p>
 <b>${name(u)} · ${esc(x.name)}</b>
 <label>Amount (₱)<input name=n required inputmode=decimal value="${previous ? previous.amount_centavos / 100 : ""}"></label>
 <div class="socialRow quick">${[100, 500, 1000, 2000, 5000, 0].map((n) => btn(n ? money(n) : "Custom amount", "this.form.elements.n.value='" + (n || "") + "';this.form.elements.n.focus();this.form.oninput()")).join("")}</div>
 <label>Contribution date<input type=date required name=date max="${manilaDay()}" value="${manilaDay()}"></label>
 <label>Payment method<select name=method>${choices(paymentMethods, previous?.payment_method)}</select></label>
 <div id=paymentFields></div>
 <div id=receiptDrop><label>Sample receipt · drop or select up to 2 MB<input id=sampleFile type=file accept=".jpg,.jpeg,.png,.webp"></label>
 <div class=proof id=samplePreview></div><div class=socialRow><button type=button id=replaceFile>Replace</button><button type=button id=removeFile>Remove</button></div></div>
 <label>Description (optional)<textarea maxlength=300 name=description>${esc(previous?.description || "")}</textarea></label>
 <div id=projection aria-live=polite></div>
 <label class=ack><input type=checkbox required name=confirmed> I confirm this simulated submission.</label>`,
        "Submit for review",
    );
    const readFile = attachReceipt(),
        button = $("submitBtn");
    let method;
    form.oninput = () => {
        const fields = form.elements;
        if (method !== fields.method.value) {
            method = fields.method.value;
            $("paymentFields").innerHTML = electronic(method)
                ? `<p>Demo recipient · Poolside Sample. Sample image required.</p>${method === "Bank Transfer" ? "<label>Fictional bank name<input required maxlength=60 name=bank></label>" : ""}<label>Fictional reference number<input required maxlength=80 name=reference></label>`
                : method === "Other"
                  ? "<label>Describe method<input required name=other maxlength=80></label>"
                  : "<p>Simulate handing cash to the group. Receipt optional.</p>";
        }
        let amount;
        try {
            amount = toCents(fields.n.value);
        } catch {}
        $("projection").innerHTML =
            `<b>Preview · ${name(u)} · ${esc(x.name)}</b><p>${method} · ${fields.date.value} · ${amount ? money(amount / 100) : "Enter a valid amount"}</p>Available now · ${money(balance(u))}<br>Projected after approval · ${amount ? money((ledgerTotal(x, u) + amount) / 100) : "—"}<p>${independentReviewers(x, actor).length ? "Independent manual review required." : "No independent reviewer. The owner must assign another active Treasurer."} Pending funds are unavailable.</p>`;
    };
    form.oninput();
    form.onsubmit = async (e) => {
        e.preventDefault();
        if (button.disabled) return;
        button.disabled = true;
        let saved = false,
            receipt;
        try {
            const file = readFile(),
                v = Object.fromEntries(new FormData(form));
            if (file) receipt = { id: uniqueId(), owner: actor };
            validateContribution(v, receipt);
            if (file) await storeSample(receipt, file);
            requireDemo(
                button.isConnected &&
                    $("modal").open &&
                    actor === userId(u) &&
                    x === g,
                "Reopen the contribution form.",
            );
            saved = changeDemo(() =>
                submitContribution(x, v, id, receipt, previous?.id),
            );
        } catch (error) {
            if (button.isConnected)
                $("socialError").textContent = error.message;
        } finally {
            if (!saved && storedSamples.has(receipt))
                await receiptStore((store) => store.delete(receipt.id)).catch(
                    () => {},
                );
            button.disabled = false;
        }
    };
}
function statusBadge(status) {
    return `<span class="state ${status}">${{ Pending: "◷", Verified: "✓", Rejected: "✕", Cancelled: "⊘", Reversed: "↶" }[status]} ${status}</span>`;
}
const personName = (id) => (id ? name(userIndex(id)) : "—");
function recordActions(c) {
    const x = groupById(c.group_id);
    const action = (label, status) =>
        btn(label, "requestReview('" + c.id + "','" + status + "')");
    if (c.user_id === userId(u)) {
        if (c.status === "Pending")
            return action("Cancel contribution", "Cancelled");
        if (["Cancelled", "Rejected"].includes(c.status) && x === g)
            return btn(
                "Correct and resubmit",
                "replaceContribution('" + c.id + "')",
            );
    } else if (allowed(x, "review")) {
        if (c.status === "Pending")
            return action("Approve", "Verified") + action("Reject", "Rejected");
        if (c.status === "Verified") return action("Reverse", "Reversed");
    }
    return "";
}
function replaceContribution(id) {
    const c = data.contributions.find((row) => row.id === id);
    if (canReadContribution(c) && c.group_id === g.id) contributionDialog(c);
}
function requestReview(id, status) {
    try {
        const { c, x, n } = reviewTarget(id, status),
            actor = userId(u);
        const label = {
            Cancelled: "Cancel contribution",
            Verified: "Approve",
            Rejected: "Reject",
            Reversed: "Reverse",
        }[status];
        const confirm = (reason) =>
            confirmAction(
                label,
                [
                    x.name,
                    data.users[userIndex(c.user_id)],
                    money(n / 100),
                    id,
                    reason,
                    "Simulated manual review only",
                ]
                    .filter(Boolean)
                    .join(" · "),
                () =>
                    changeDemo(() => {
                        requireDemo(actor === userId(u));
                        return reviewContribution(id, status, reason);
                    }),
            );
        if (["Rejected", "Reversed"].includes(status)) {
            const form = socialDialog(
                label + " contribution",
                `<p>${id} · ${money(n / 100)}</p><label>Reason<textarea name=reason required maxlength=300></textarea></label>`,
                "Continue",
            );
            form.onsubmit = (e) => {
                e.preventDefault();
                const reason = form.elements.reason.value.trim();
                if (reason) confirm(reason);
                else $("socialError").textContent = "Enter a reason.";
            };
        } else confirm("");
    } catch (error) {
        if ($("modal").open) $("socialError").textContent = error.message;
        else notify(error.message);
    }
}
function contributionDetails(id) {
    const c = data.contributions.find((row) => row.id === id);
    if (!canReadContribution(c)) return notify("Record unavailable.");
    const r = data.reversals.find((item) => item.contribution_id === id);
    socialDialog(
        "Contribution details",
        `<div class=record>${statusBadge(c.status)}<p>${id}</p>
 <b>${personName(c.user_id)} · ${esc(groupById(c.group_id).name)} · ${money(c.amount_centavos / 100)}</b>
 <p>${esc([c.payment_method, c.bank, c.other, c.reference_number].filter(Boolean).join(" · "))}</p>
 <p>Contribution date · ${c.contribution_date}<br>Submitted · ${c.legacy ? "Legacy deposit (time unknown)" : pht(c.created_at)}<br>Reviewed · ${personName(c.reviewed_by)} · ${c.reviewed_at ? pht(c.reviewed_at) : "—"}</p>
 <p>${esc(c.description || "")}</p>${c.rejection_reason ? "Rejected · " + esc(c.rejection_reason) : ""}
 ${c.replaces ? "Replaces " + c.replaces : ""}
 ${r ? `Reversal ${r.id} · ${personName(r.reversed_by)} · ${pht(r.reversed_at)} · ${esc(r.reason)}` : ""}
 <div class=proof id=storedSample></div><p>Simulated manual review only.</p>
 ${c.status === "Pending" && !independentReviewers(groupById(c.group_id), c.user_id).length ? "Pending until the owner assigns another active Treasurer." : ""}
 <div class=socialRow>${recordActions(c)}</div></div>`,
    );
    if (c.receipt_reference) showReceipt(id, $("storedSample"));
}
function historyFilters() {
    const f = savingsFilters;
    const field = (label, key, type = "search") =>
        `<label>${label}<input name="${key}" type="${type}" value="${esc(f[key] || "")}" ${type === "number" ? 'min="0" step=".01"' : ""}></label>`;
    const select = (label, key, options) =>
        `<label>${label}<select name="${key}">${choices(options, f[key])}</select></label>`;
    return `<form class=savingFilters onsubmit="event.preventDefault();savingsFilters=Object.fromEntries(new FormData(this));pageNumber=1;render()">
 ${field("Search", "query")}${select("Status", "status", ["All", "Pending", "Verified", "Rejected", "Cancelled", "Reversed"])}
 ${select("Method", "method", ["All", ...paymentMethods, "Legacy"])}
 <label>Group<select name=group><option value=all>All active groups</option>${joinedGroups()
     .map(
         (x) =>
             `<option value="${x.id}" ${(f.group || g.id) === x.id ? "selected" : ""}>${esc(x.name)}</option>`,
     )
     .join("")}</select></label>
 ${field("Submitted from", "from", "date")}${field("Through", "until", "date")}${field("Minimum ₱", "min", "number")}${field("Maximum ₱", "max", "number")}
 ${select("Sort", "sort", ["Newest", "Oldest", "Highest amount", "Lowest amount"])}
 <button class=primary>Apply filters</button>${btn("Reset filters", "resetSavingsFilters();pageNumber=1;render()")}</form>`;
}
function contributionRows(tab) {
    const f = tab === 3 ? savingsFilters : {},
        group = f.group || g.id;
    const records = data.contributions.filter((c) => {
        const x = groupById(c.group_id);
        if (
            !canReadContribution(c) ||
            x.archived ||
            (group !== "all" && x.id !== group)
        )
            return false;
        if (tab === 1 && c.user_id !== userId(u)) return false;
        if (tab === 4 && (!allowed(x, "review") || c.status !== "Pending"))
            return false;
        const date = new Date(Date.parse(c.created_at) + 28800000)
            .toISOString()
            .slice(0, 10);
        return (
            (!f.from || date >= f.from) &&
            (!f.until || date <= f.until) &&
            (!f.min || c.amount_centavos >= cents(f.min)) &&
            (!f.max || c.amount_centavos <= cents(f.max)) &&
            (!f.method ||
                f.method === "All" ||
                c.payment_method === f.method) &&
            (!f.status || f.status === "All" || c.status === f.status) &&
            [
                c.id,
                data.users[userIndex(c.user_id)],
                x.name,
                c.reference_number,
                c.description,
            ]
                .join(" ")
                .toLowerCase()
                .includes((f.query || "").toLowerCase())
        );
    });
    records.sort((a, b) =>
        f.sort === "Highest amount"
            ? b.amount_centavos - a.amount_centavos
            : f.sort === "Lowest amount"
              ? a.amount_centavos - b.amount_centavos
              : (Date.parse(b.created_at) - Date.parse(a.created_at)) *
                (f.sort === "Oldest" ? -1 : 1),
    );
    if (!records.length)
        return empty(
            tab === 4
                ? "No contributions awaiting review."
                : "No matching contributions. Try another filter or add a contribution.",
        );
    const review = tab === 4;
    return table(
        "Contribution ID|Contributor|Group|Amount|Method|Submitted (PHT)|" +
            (review ? "Reference|Receipt" : "Verified (PHT)") +
            "|Status|Actions",
        records
            .slice(0, tab === 0 ? 4 : undefined)
            .map((c) => [
                "<span class=recordId>" + c.id + "</span>",
                personName(c.user_id),
                esc(groupById(c.group_id).name),
                money(c.amount_centavos / 100),
                esc(c.payment_method),
                c.legacy ? c.contribution_date : pht(c.created_at),
                ...(review
                    ? [
                          esc(c.reference_number || "—"),
                          c.receipt_reference
                              ? btn(
                                    "Preview receipt",
                                    "contributionDetails('" + c.id + "')",
                                )
                              : "—",
                      ]
                    : [
                          ["Verified", "Reversed"].includes(c.status) &&
                          c.reviewed_at
                              ? pht(c.reviewed_at)
                              : "—",
                      ]),
                statusBadge(c.status),
                btn("Details", "contributionDetails('" + c.id + "')") +
                    (review ? recordActions(c) : ""),
            ]),
    );
}
function savingsOverview() {
    const personal = savingsSummary(g, u);
    const members = g.members.map((i) => ({ i, ...savingsSummary(g, i) }));
    const total = (key) => totalCents(members, (m) => m[key]);
    const groupBalance = ledgerTotal(g);
    const card = (title, n, iconId, caption) =>
        `<section><b>${icon(iconId)} ${title}</b><div class=amount>${money(n / 100)}</div><small>${n < 0 ? "Check negative balance · " : ""}${caption}</small></section>`;
    const row = (title, n) =>
        `<div class=row><span>${title}</span><b>${money(n / 100)}</b></div>`;
    const manager = allowed(g, "review");
    const discrepancy =
        total("available") !== groupBalance ||
        members.some((m) => m.available < 0) ||
        postingMismatch(g);
    return `<div class="socialGrid balances">
 ${card("Available Personal Savings", personal.available, 9, "Available to spend")}
 ${card("Total Personal Contributions", personal.verified, 1, "Verified, net of reversals")}
 ${card("Group Available Savings", groupBalance, 4, "Cash held by this group")}
 ${card("Pending Contributions", personal.pending, 2, "Your submissions awaiting review")}
 ${card("Money Lent", personal.lent, 3, "Principal still with borrowers")}
 ${card("Outstanding Personal Debt", personal.debt, 7, "Includes accrued fees, separate from savings")}</div>
 ${discrepancy ? "<section role=alert>Ledger discrepancy. Review transactions and member totals before posting more funds.</section>" : ""}
 <div class=socialRow>${btn("View Contribution History", "tabTo(3)")}${btn("View Savings Goal", "tabTo(2)")}${manager ? btn("Review Pending Contributions", "tabTo(4)") : ""}</div>
 <div class="socialGrid breakdown"><section><h2>My savings · ${esc(g.name)}</h2>
 ${row("Verified contributions", personal.verified)}${row("Expenses from savings", -personal.expenses)}${row("Outstanding money lent", -personal.lent)}${row("Received fees", personal.fees)}<hr>${row("Available", personal.available)}
 <p>Principal returned · ${money(personal.repaid / 100)} (already reflected above)</p></section>
 <section><h2>Group summary</h2>${row("Verified", total("verified"))}${row("Pending", total("pending"))}${row("Outstanding principal", total("lent"))}${row("Expenses from savings", total("expenses"))}<p>${members.filter((m) => m.verified > 0).length} contributing members</p></section>
 <section><h2>My active groups</h2>${joinedGroups()
     .map((x) => row(esc(x.name), ledgerTotal(x, u)))
     .join("")}<hr>${row(
     "Total",
     totalCents(joinedGroups(), (x) => ledgerTotal(x, u)),
 )}<p>Each group spends only its own funds.</p></section></div>
 <div class=socialGrid>${goalCard(true)}${goalCard(false)}</div>
 <section><h2>Recent contributions</h2>${contributionRows(0)}</section>
 ${
     manager
         ? "<section><h2>Member contributions</h2>" +
           table(
               "Member|Role|Verified|Available|Lent|Last contribution|Status",
               members.map((m) => {
                   const latest = data.contributions
                       .filter(
                           (c) =>
                               c.group_id === g.id && c.user_id === userId(m.i),
                       )
                       .sort(
                           (a, b) =>
                               Date.parse(b.created_at) -
                               Date.parse(a.created_at),
                       )[0];
                   return [
                       name(m.i),
                       groupRole(g, m.i),
                       money(m.verified / 100),
                       money(m.available / 100),
                       money(m.lent / 100),
                       latest?.contribution_date || "—",
                       latest ? statusBadge(latest.status) : "None",
                   ];
               }),
           ) +
           "</section>"
         : ""
 }
 ${!data.groups.some((x) => x.sampleOwner === userId(u)) ? btn("Create fictional sample group", "sampleGroupDialog()") : ""}`;
}
function showSavings() {
    if (!allowed(g, "finance")) return;
    const labels = [
        "Overview",
        "My Contributions",
        "Savings Goals",
        "Contribution History",
    ];
    if (allowed(g, "review")) labels.push("Verification Requests");
    if (!labels[social.tab]) social.tab = 0;
    const tab = social.tab;
    $("content").innerHTML =
        `<div class="row intro"><div><h1 tabindex="-1">Savings</h1><small>${esc(g.name)} · ${groupRole(g)} · Simulated funds</small></div>${btn(icon("plus") + " Add Contribution", "edit(0)", true)}</div>${tabs(labels)}` +
        (tab === 0
            ? savingsOverview()
            : tab === 2
              ? "<div class=socialGrid>" +
                goalCard(true) +
                goalCard(false) +
                "</div>"
              : `<section><h2>${labels[tab]}</h2>${tab === 3 ? historyFilters() : ""}${tab === 4 ? "<p>Simulated manual review. Another eligible reviewer must handle your own submissions.</p>" : ""}${contributionRows(tab)}</section>`);
    $("content").setAttribute("aria-busy", "false");
}
function sampleGroupDialog() {
    confirmAction(
        "Create sample group",
        "Adds a separate College Friends demo with two new fictional accounts, Zidrek and Mika. You are the owner. Existing groups are unchanged.",
        () =>
            changeDemo(() => {
                requireDemo(
                    !data.groups.some((x) => x.sampleOwner === userId(u)),
                );
                const treasurer = appendMember("Zidrek · Sample"),
                    member = appendMember("Mika · Sample");
                saveGroup(null, {
                    note: "College Friends · Sample",
                    description: "Fictional contributions",
                    category: "Friends",
                    privacy: "Invite Only",
                    goal: "15000",
                    limit: 3,
                });
                const x = data.groups[gi];
                x.sampleOwner = userId(u);
                x.members.push(treasurer, member);
                data.memberships.push(
                    membership(x, treasurer, "Treasurer"),
                    membership(x, member),
                );
                for (const [i, n, status] of [
                    [u, 5000, "Verified"],
                    [treasurer, 3000, "Verified"],
                    [member, 4000, "Verified"],
                    [member, 200, "Cancelled"],
                    [member, 300, "Rejected"],
                    [member, 1500, "Pending"],
                ]) {
                    const time = now(),
                        id = uniqueId(),
                        reviewed = ["Verified", "Rejected"].includes(status);
                    const c = {
                        id,
                        group_id: x.id,
                        user_id: userId(i),
                        membership_id: memberOf(x, i).id,
                        amount_centavos: n * 100,
                        payment_method: "Cash",
                        status,
                        description: "Fictional example",
                        contribution_date: manilaDay(),
                        created_at: time,
                        updated_at: time,
                        reviewed_by: reviewed
                            ? userId(i === u ? treasurer : u)
                            : null,
                        reviewed_at: reviewed ? time : null,
                        rejection_reason:
                            status === "Rejected"
                                ? "Incorrect sample amount"
                                : null,
                    };
                    if (status === "Verified")
                        c.transaction_id = ledgerEntry(
                            x,
                            i,
                            n * 100,
                            "Deposit",
                            "Sample deposit",
                            id,
                        ).id;
                    data.contributions.unshift(c);
                }
                page = 9;
                social.tab = 0;
                return "Sample group created";
            }),
    );
}
