// Parse decimal text before doing arithmetic. The legacy UI still accepts pesos.
const manilaDay = () =>
    new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
function cents(value) {
    const match = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(String(value));
    requireDemo(match, "Enter a number with at most two decimal places.");
    const amount = Number(match[2] + (match[3] || "").padEnd(2, "0"));
    requireDemo(Number.isSafeInteger(amount), "Amount exceeds the safe range.");
    return match[1] ? -amount : amount;
}
function toCents(value) {
    const amount = cents(value);
    requireDemo(
        amount > 0 && amount <= 10000000000,
        "Enter ₱0.01 to ₱100,000,000.00.",
    );
    return amount;
}
function totalCents(rows, read) {
    return rows.reduce((total, row) => {
        const next = total + read(row);
        requireDemo(Number.isSafeInteger(next), "Check the ledger total.");
        return next;
    }, 0);
}
function ledgerTotal(x, i, type) {
    return totalCents(
        x.tx.filter(
            (t) =>
                (i === undefined || t.u === i) &&
                (!type || t.type === type) &&
                (!t.status || t.status === "Verified"),
        ),
        (t) => t.amount_centavos ?? cents(t.n),
    );
}
function savingsSummary(x, i) {
    const loans = x.loans.filter(
        (r) => r.l === i && ["Active", "Paid"].includes(r.status),
    );
    const principal = totalCents(loans, (r) => cents(r.n));
    // Existing repayments go to the lender. Only principal reduces outstanding principal.
    const repaid = totalCents(loans, (r) =>
        Math.min(cents(r.n), cents(r.paid)),
    );
    return {
        available: ledgerTotal(x, i),
        verified: ledgerTotal(x, i, "Deposit") + ledgerTotal(x, i, "Reversal"),
        expenses: -ledgerTotal(x, i, "Expense"),
        lent: principal - repaid,
        repaid,
        fees: ledgerTotal(x, i, "Repayment") - repaid,
        pending: totalCents(
            data.contributions.filter(
                (c) =>
                    c.group_id === x.id &&
                    c.user_id === userId(i) &&
                    c.status === "Pending",
            ),
            (c) => c.amount_centavos,
        ),
        debt: totalCents(
            x.loans.filter((r) => r.u === i),
            (r) => cents(debt(r)),
        ),
    };
}
function ledgerEntry(x, i, amount, type, note, related = null) {
    requireDemo(
        Number.isSafeInteger(amount) && amount !== 0,
        "Invalid ledger amount.",
    );
    const entry = {
        id: uniqueId(),
        d: manilaDay(),
        u: i,
        amount_centavos: amount,
        type,
        note,
        related_record_id: related,
        membership_id: memberOf(x, i)?.id,
        created_at: now(),
    };
    x.tx.push(entry);
    return entry;
}
// Refuse a stale snapshot before overwriting another tab's changes.
let committedDemo;
function persistDemo() {
    requireDemo(
        localStorage.poolside1 === committedDemo,
        "Data changed in another tab. Refresh before saving.",
    );
    const snapshot = storageRecord();
    localStorage.poolside1 = snapshot;
    committedDemo = snapshot;
}
function rollbackDemo() {
    data = restoreRecord(JSON.parse(committedDemo));
    gi = allowed(data.groups[gi], "finance") ? gi : selectedGroup();
    g = data.groups[gi] ?? { members: [], loans: [], tx: [], log: [] };
}
function upgradeSavings() {
    committedDemo = localStorage.poolside1;
    if (data.savingsVersion === 1) {
        requireDemo(
            data.groups.every((x) =>
                x.tx.every((t) => Number.isSafeInteger(t.amount_centavos)),
            ),
            "Invalid stored centavos.",
        );
        return;
    }
    requireDemo(
        data.savingsVersion == null && !data.contributions,
        "Unknown savings format.",
    );
    const raw = localStorage.poolside1;
    if (raw && JSON.parse(raw).schema === 3)
        localStorage.setItem("poolside.backup." + uniqueId(), raw);
    Object.assign(data, {
        savingsVersion: 1,
        contributions: [],
        goals: [],
        reversals: [],
    });
    const ids = new Set();
    for (const x of data.groups) {
        for (const loan of x.loans) {
            requireDemo(
                loan.id &&
                    Number.isFinite(loan.n) &&
                    loan.n > 0 &&
                    Number.isFinite(loan.paid ?? 0) &&
                    (loan.paid ?? 0) >= 0 &&
                    Number.isFinite(loan.own ?? 0) &&
                    (loan.own ?? 0) >= 0,
                "Invalid legacy loan.",
            );
        }
        const before = data.users.map((_, i) =>
            Math.round(
                100 *
                    x.tx
                        .filter(
                            (t) =>
                                t.u === i &&
                                (!t.status || t.status === "Verified"),
                        )
                        .reduce((s, t) => s + t.n, 0),
            ),
        );
        for (const t of x.tx) {
            requireDemo(
                t.id &&
                    !ids.has(t.id) &&
                    Number.isFinite(t.n) &&
                    (!t.status || t.status === "Verified"),
                "Check legacy transaction IDs, statuses and amounts.",
            );
            ids.add(t.id);
            const amount = cents(t.n);
            requireDemo(
                amount !== 0 &&
                    ["Deposit", "Expense", "Loan out", "Repayment"].includes(
                        t.type,
                    ) &&
                    amount > 0 === ["Deposit", "Repayment"].includes(t.type),
                "Invalid legacy transaction.",
            );
            t.amount_centavos = amount;
            delete t.n;
            t.membership_id = data.memberships.find(
                (m) => m.group === x.id && m.user === userId(t.u),
            )?.id;
            t.created_at = t.d + "T00:00:00+08:00";
            if (t.type === "Deposit") {
                t.related_record_id = uniqueId();
                data.contributions.unshift({
                    id: t.related_record_id,
                    user_id: userId(t.u),
                    group_id: x.id,
                    membership_id: t.membership_id,
                    amount_centavos: amount,
                    contribution_date: t.d,
                    created_at: t.created_at,
                    updated_at: t.created_at,
                    status: "Verified",
                    payment_method: "Legacy",
                    description: t.note,
                    legacy: true,
                    transaction_id: t.id,
                });
            }
        }
        requireDemo(
            before.every((n, i) => n === ledgerTotal(x, i)),
            "Migration balance mismatch.",
        );
        if (x.goal) importGroupGoal(x);
    }
    const restored = restoreRecord(JSON.parse(storageRecord()));
    requireDemo(
        restored.groups.every(
            (x, index) => ledgerTotal(x) === ledgerTotal(data.groups[index]),
        ),
        "Stored balance mismatch.",
    );
    data = restored;
    persistDemo();
}
// Compare both sides of the contribution-to-ledger relationship.
function postingMismatch(x) {
    const records = new Map(
        data.contributions
            .filter((c) => c.group_id === x.id)
            .map((c) => [c.id, c]),
    );
    const seen = new Set();
    for (const t of x.tx) {
        if (!["Deposit", "Reversal"].includes(t.type)) continue;
        const c = records.get(t.related_record_id);
        const reverse = t.type === "Reversal";
        const key = t.type + t.related_record_id;
        if (
            !c ||
            seen.has(key) ||
            userId(t.u) !== c.user_id ||
            t.amount_centavos !== (reverse ? -1 : 1) * c.amount_centavos
        )
            return true;
        if (
            reverse
                ? !data.reversals.some(
                      (r) =>
                          r.id === c.reversal_id &&
                          r.transaction_id === t.id &&
                          r.contribution_id === c.id,
                  )
                : t.id !== c.transaction_id
        )
            return true;
        seen.add(key);
    }
    return [...records.values()].some(
        (c) =>
            seen.has("Deposit" + c.id) !==
                ["Verified", "Reversed"].includes(c.status) ||
            seen.has("Reversal" + c.id) !== (c.status === "Reversed"),
    );
}
function financialEvent(x, record, action, description) {
    logEvent(action, description, x);
    Object.assign(data.events[0], {
        related_record_id: record.id,
        subject: record.user_id,
        personal: record.goal_type === "Personal",
        financial: true,
    });
}
function visibleEvent(e, x) {
    return (
        !e.financial ||
        !e.subject ||
        e.subject === userId(u) ||
        (!e.personal && allowed(x, "review"))
    );
}
function savingsAlerts() {
    const alerts = [];
    for (const x of joinedGroups()) {
        const waiting = data.contributions.filter(
            (c) =>
                c.group_id === x.id &&
                c.status === "Pending" &&
                c.user_id !== userId(u),
        );
        if (allowed(x, "review") && waiting.length)
            alerts.push([x, 4, waiting.length + " awaiting review"]);
        for (const event of data.events
            .filter(
                (e) =>
                    e.group === x.id &&
                    e.financial &&
                    visibleEvent(e, x) &&
                    (!e.subject || e.subject === userId(u)) &&
                    ["Verified", "Rejected", "Reversed", "Achieved"].includes(
                        e.type,
                    ),
            )
            .slice(0, 3))
            alerts.push([
                x,
                event.type === "Achieved" ? 2 : 1,
                event.description,
            ]);
    }
    return alerts;
}
