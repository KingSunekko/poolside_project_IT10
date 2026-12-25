// Legacy ledger indices remain readable. All new relationships use stable IDs.
const uniqueId = () => crypto.randomUUID();
const userId = (i) => data.accounts[i]?.id;
const userIndex = (id) => data.accounts.findIndex((a) => a.id === id);
const groupById = (id) => data.groups.find((x) => x.id === id);
function membership(x, i, role = "Member", joined = new Date().toISOString()) {
    return {
        id: uniqueId(),
        group: x.id,
        user: userId(i),
        role,
        joined,
        status: "Active",
    };
}
function ledgerSnapshot() {
    return JSON.stringify(
        data.groups.map((x) => [
            x.members,
            x.tx.map(({ id, ...t }) => t),
            x.loans.map(({ id, ...r }) => r),
            x.log,
            x.members.map((i) => balance(i, x)),
        ]),
    );
}
function upgradeDemo() {
    const raw = localStorage.poolside1;
    if (data.schema === 3) {
        data = restoreRecord(data);
        return;
    }
    if (data.schema != null) throw Error("Unknown demo format");
    if (raw) localStorage.setItem("poolside.backup." + uniqueId(), raw);
    migrateAccounts();
    const valid = (i) => Number.isInteger(i) && !!data.accounts[i];
    if (
        data.accounts.length !== data.users.length ||
        data.groups.some(
            (x) =>
                !x.members.length ||
                new Set(x.members).size !== x.members.length ||
                !x.members.every(valid) ||
                !x.tx.every((t) => valid(t.u) && Number.isFinite(t.n)) ||
                !x.loans.every(
                    (r) => valid(r.u) && valid(r.l) && Number.isFinite(r.n),
                ) ||
                !Array.isArray(x.log),
        )
    )
        throw Error("Invalid membership or ledger");
    for (const entry of [...data.audit, ...data.groups.flatMap((x) => x.log)])
        entry[3] ??= uniqueId();
    const before = ledgerSnapshot();
    Object.assign(data, {
        schema: 3,
        memberships: [],
        invitations: [],
        requests: [],
        friendships: [],
        events: [],
    });
    data.accounts.forEach((a) => (a.id = uniqueId()));
    for (const x of data.groups) {
        Object.assign(x, {
            id: uniqueId(),
            created: null,
            category: "Other",
            description: "",
            limit: Math.max(30, x.members.length),
            privacy: "Private",
            goal: 0,
            archived: false,
            code: "",
            expires: "",
        });
        x.members.forEach((i, n) =>
            data.memberships.push(
                membership(x, i, n ? "Member" : "Owner", null),
            ),
        );
        for (const item of [...x.tx, ...x.loans]) item.id = uniqueId();
    }
    data = restoreRecord(JSON.parse(storageRecord()));
    if (before !== ledgerSnapshot()) throw Error("Ledger mismatch");
    // Commit only after the savings migration also reconciles.
}

// Store foreign keys, then translate them to the original calculator's in-memory indices.
function convertLedger(group, resolve) {
    for (const tx of group.tx) tx.u = resolve(tx.u);
    for (const loan of group.loans) {
        loan.u = resolve(loan.u);
        loan.l = resolve(loan.l);
    }
    for (const entry of group.log) entry[1] = resolve(entry[1]);
}
function storageRecord() {
    const copy = structuredClone(data);
    copy.users = data.users.map((name, i) => ({ id: userId(i), name }));
    for (const x of copy.groups) {
        delete x.members; // Membership rows are the source of truth on reload.
        if (copy.savingsVersion) {
            delete x.goal;
            for (const r of x.loans) {
                r.principal_centavos = cents(r.n);
                r.paid_centavos = cents(r.paid ?? 0);
                r.own_centavos = cents(r.own ?? 0);
                delete r.n;
                delete r.paid;
                delete r.own;
            }
        }
        convertLedger(x, userId);
    }
    for (const entry of copy.audit) entry[1] = userId(entry[1]);
    return JSON.stringify(copy);
}
function restoreRecord(copy) {
    const ids = new Map(copy.accounts.map((account, i) => [account.id, i]));
    const names = new Map(copy.users.map((user) => [user.id, user.name]));
    const resolve = (id) => {
        requireDemo(ids.has(id), "Unknown user reference");
        return ids.get(id);
    };
    requireDemo(
        ids.size === copy.accounts.length && names.size === ids.size,
        "Duplicate account",
    );
    copy.users = copy.accounts.map((a) => names.get(a.id));
    requireDemo(
        copy.users.every((name) => typeof name === "string"),
        "Missing profile",
    );
    for (const x of copy.groups) {
        const active = copy.memberships.filter(
            (m) => m.group === x.id && m.status === "Active",
        );
        x.members = active.map((m) => resolve(m.user));
        requireDemo(
            new Set(x.members).size === x.members.length &&
                active.filter((m) => m.role === "Owner").length === 1,
            "Invalid group ownership",
        );
        if (copy.savingsVersion) {
            const target = copy.goals.find(
                (a) =>
                    a.group_id === x.id &&
                    !a.user_id &&
                    a.status !== "Archived",
            );
            x.goal = target ? target.target_amount_centavos / 100 : 0;
            for (const r of x.loans) {
                if (r.principal_centavos === undefined) continue;
                r.n = r.principal_centavos / 100;
                r.paid = r.paid_centavos / 100;
                r.own = r.own_centavos / 100;
                delete r.principal_centavos;
                delete r.paid_centavos;
                delete r.own_centavos;
            }
        }
        convertLedger(x, resolve);
    }
    for (const entry of copy.audit) entry[1] = resolve(entry[1]);
    return copy;
}
