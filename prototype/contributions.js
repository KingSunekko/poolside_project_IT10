const paymentMethods = ["Cash", "GCash", "Maya", "Bank Transfer", "Other"];
const electronic = (method) =>
    ["GCash", "Maya", "Bank Transfer"].includes(method);
function independentReviewers(x, contributor) {
    return x.members.filter(
        (i) =>
            data.accounts[i]?.active &&
            userId(i) !== contributor &&
            ["Owner", "Treasurer"].includes(groupRole(x, i)),
    );
}
function canReadContribution(c) {
    const x = groupById(c?.group_id);
    return (
        !!c && allowed(x) && (c.user_id === userId(u) || allowed(x, "review"))
    );
}
function validateContribution(v, receipt) {
    const amount = toCents(v.n);
    requireDemo(
        paymentMethods.includes(v.method) && v.confirmed === "on",
        "Choose a method and confirm this simulation.",
    );
    requireDemo(
        validDay(v.date) && v.date <= manilaDay(),
        "Choose a valid contribution date through today.",
    );
    if (electronic(v.method))
        requireDemo(
            v.reference?.trim() && receipt?.id && receipt.owner === userId(u),
            "Provide a fictional reference and sample receipt.",
        );
    if (v.method === "Bank Transfer")
        requireDemo(v.bank?.trim(), "Enter a fictional bank.");
    if (v.method === "Other")
        requireDemo(v.other?.trim(), "Describe the payment method.");
    return amount;
}
function submitContribution(x, v, id, receipt = null, replaces = null) {
    requireDemo(
        x === g &&
            groupById(x.id) === x &&
            allowed(x, "finance") &&
            id &&
            !data.contributions.some((c) => c.id === id),
        "Group changed or submission already saved.",
    );
    const amount = validateContribution(v, receipt);
    if (receipt)
        requireDemo(
            storedSamples.has(receipt) &&
                receipt.owner === userId(u) &&
                !data.contributions.some(
                    (c) => c.receipt_reference === receipt.id,
                ),
            "Choose a new sample receipt.",
        );
    if (replaces)
        requireDemo(
            data.contributions.some(
                (c) =>
                    c.id === replaces &&
                    c.user_id === userId(u) &&
                    x.id === c.group_id &&
                    ["Cancelled", "Rejected"].includes(c.status),
            ),
            "Invalid replacement.",
        );
    const time = now();
    const c = {
        id,
        user_id: userId(u),
        membership_id: memberOf(x).id,
        group_id: x.id,
        amount_centavos: amount,
        payment_method: v.method,
        reference_number: electronic(v.method) ? v.reference.trim() : null,
        bank: v.method === "Bank Transfer" ? v.bank.trim() : null,
        other: v.method === "Other" ? v.other.trim() : null,
        receipt_reference: receipt?.id || null,
        description: v.description?.trim() || "",
        contribution_date: v.date,
        status: "Pending",
        reviewed_by: null,
        reviewed_at: null,
        rejection_reason: null,
        created_at: time,
        updated_at: time,
        replaces,
    };
    data.contributions.unshift(c);
    financialEvent(x, c, "Submitted", "Contribution submitted");
    return independentReviewers(x, c.user_id).length
        ? "Submitted for simulated review"
        : "Pending. The owner must assign another active Treasurer.";
}
function reviewTarget(id, status) {
    const c = data.contributions.find((item) => item.id === id),
        x = groupById(c?.group_id);
    requireDemo(
        canReadContribution(c) &&
            allowed(x, "finance") &&
            ["Verified", "Rejected", "Cancelled", "Reversed"].includes(status),
    );
    const i = userIndex(c.user_id);
    requireDemo(
        memberOf(x, i)?.id === c.membership_id &&
            (status !== "Verified" || data.accounts[i]?.active),
        "Contributor membership is inactive.",
    );
    requireDemo(
        status === "Cancelled" ? i === u : allowed(x, "review") && i !== u,
        "Only an independent Owner or Treasurer can review.",
    );
    const reverse = status === "Reversed";
    requireDemo(
        c.status === (reverse ? "Verified" : "Pending"),
        "This record is no longer eligible.",
    );
    const n = c.amount_centavos;
    requireDemo(
        Number.isSafeInteger(n) && n > 0 && (c.legacy || n <= 10000000000),
        "Invalid contribution amount.",
    );
    const entries = x.tx.filter((t) => t.related_record_id === id);
    if (reverse) {
        requireDemo(
            !c.reversal_id &&
                entries.length === 1 &&
                entries[0].id === c.transaction_id &&
                entries[0].type === "Deposit" &&
                entries[0].amount_centavos === n &&
                entries[0].u === i,
            "Check the original posting.",
        );
        requireDemo(
            ledgerTotal(x, i) >= n && ledgerTotal(x) >= n,
            "Insufficient available savings. Expenses or loans may have used these funds.",
        );
    } else
        requireDemo(
            !entries.length && !c.transaction_id,
            "An entry already exists.",
        );
    return { c, x, i, n };
}
function reviewContribution(id, status, reason = "") {
    const { c, x, i, n } = reviewTarget(id, status);
    const time = now();
    if (["Rejected", "Reversed"].includes(status))
        requireDemo(reason.trim(), "Enter a reason.");
    if (status === "Verified")
        c.transaction_id = ledgerEntry(
            x,
            i,
            n,
            "Deposit",
            "Verified contribution",
            id,
        ).id;
    if (status === "Reversed") {
        const entry = ledgerEntry(
            x,
            i,
            -n,
            "Reversal",
            "Full contribution reversal",
            id,
        );
        entry.related_transaction_id = c.transaction_id;
        c.reversal_id = uniqueId();
        data.reversals.push({
            id: c.reversal_id,
            contribution_id: id,
            transaction_id: entry.id,
            reason: reason.trim(),
            reversed_by: userId(u),
            reversed_at: time,
        });
    } else if (status !== "Cancelled") {
        c.reviewed_by = userId(u);
        c.reviewed_at = time;
        if (status === "Rejected") c.rejection_reason = reason.trim();
    }
    c.status = status;
    c.updated_at = time;
    financialEvent(
        x,
        c,
        status,
        "Contribution " + status.toLowerCase() + " · " + money(n / 100),
    );
    return "Contribution " + status.toLowerCase();
}
