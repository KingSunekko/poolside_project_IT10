const now = () => new Date().toISOString();
const pht = (t) =>
    t
        ? new Date(t).toLocaleString("en-PH", {
              timeZone: "Asia/Manila",
              dateStyle: "medium",
              timeStyle: "short",
          })
        : "Legacy record";
const memberOf = (x, i = u) =>
    data.memberships.find(
        (m) =>
            m.group === x?.id && m.user === userId(i) && m.status === "Active",
    );
const groupRole = (x, i = u) => memberOf(x, i)?.role;
const joinedGroups = () =>
    data.groups.filter((x) => memberOf(x) && !x.archived);
function allowed(x, action = "view") {
    if (!signedIn() || !x || !memberOf(x)) return false;
    if (action === "view") return true;
    const role = groupRole(x);
    if (action === "review") return ["Owner", "Treasurer"].includes(role);
    if (x.archived) return action === "restore" && role === "Owner";
    if (action === "invite") return ["Owner", "Treasurer"].includes(role);
    if (action === "finance") return true;
    if (action === "leave") return role !== "Owner";
    return action === "manage" && role === "Owner";
}
function requireDemo(
    ok,
    message = "You do not have permission for this action.",
) {
    if (!ok) throw Error(message);
}
function settlement(x, i) {
    const reasons = [];
    if (
        data.contributions.some(
            (c) =>
                c.group_id === x.id &&
                c.user_id === userId(i) &&
                c.status === "Pending",
        )
    )
        reasons.push("Pending contribution");
    if (balance(i, x) !== 0)
        reasons.push("Remaining savings " + money(balance(i, x)));
    if (x.tx.some((t) => t.u === i && t.status === "Pending"))
        reasons.push("Pending transaction");
    for (const r of x.loans) {
        if (![r.u, r.l].includes(i)) continue;
        if (r.status === "Pending") reasons.push("Pending borrowing agreement");
        if (r.status === "Active")
            reasons.push(
                (r.u === i ? "Outstanding debt " : "Unrecovered loan ") +
                    money(debt(r)),
            );
    }
    return reasons.join(" · ");
}
function logEvent(type, description, x = null, other = null) {
    data.events.unshift({
        id: uniqueId(),
        actor: userId(u),
        group: x?.id || null,
        type,
        description,
        time: now(),
        other,
    });
}
function changeDemo(action) {
    try {
        requireDemo(signedIn());
        const result = action();
        syncGoals();
        persistDemo();
        $("modal").close();
        render();
        notify(result || "Changes saved");
        return true;
    } catch (error) {
        rollbackDemo();
        const inline = $("socialError");
        if ($("modal").open && inline) inline.textContent = error.message;
        else notify(error.message);
        return false;
    }
}
function manage(x, action, i = u) {
    requireDemo(
        allowed(
            x,
            action === "restore" || action === "leave" ? action : "manage",
        ),
    );
    const m = memberOf(x, i);
    requireDemo(
        (m && m.role !== "Owner") || ["archive", "restore"].includes(action),
        "Choose a non-owner member.",
    );
    let message;
    if (action === "archive" || action === "restore") {
        if (action === "archive") {
            for (const index of x.members) {
                const reason = settlement(x, index);
                requireDemo(!reason, data.users[index] + " · " + reason);
            }
            requireDemo(
                !x.loans.some((r) =>
                    ["Pending", "Active"].includes(r.status),
                ) && !x.tx.some((t) => t.status === "Pending"),
                "Pending financial records remain.",
            );
            for (const inv of pendingInvites(x)) inv.status = "Cancelled";
        }
        x.archived = action === "archive";
        message = x.archived ? "Group archived" : "Group restored";
    } else if (action === "remove" || action === "leave") {
        requireDemo(action !== "leave" || i === u);
        const reason = settlement(x, i);
        requireDemo(!reason, reason);
        m.status = action === "leave" ? "Left" : "Removed";
        m.ended = now();
        x.members = x.members.filter((k) => k !== i);
        message =
            data.users[i] +
            (action === "leave" ? " left the group" : " was removed");
    } else {
        requireDemo(
            i !== u && data.accounts[i]?.active,
            "Choose another active member.",
        );
        if (action === "transfer") {
            memberOf(x).role = "Member";
            m.role = "Owner";
            message = "Ownership transferred to " + data.users[i];
        } else {
            requireDemo(action === "role");
            m.role = m.role === "Treasurer" ? "Member" : "Treasurer";
            message = data.users[i] + " is now " + m.role;
        }
    }
    logEvent(action, message, x);
    return message;
}
