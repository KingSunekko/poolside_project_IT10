function validDay(d) {
    return (
        /^\d{4}-\d{2}-\d{2}$/.test(d) &&
        Number.isFinite(Date.parse(d)) &&
        new Date(d).toISOString().slice(0, 10) === d
    );
}
function currentGoal(x, owner) {
    return data.goals.find(
        (a) =>
            a.group_id === x.id &&
            a.user_id === owner &&
            a.status !== "Archived",
    );
}
function goalProgress(a) {
    const x = groupById(a.group_id);
    const saved = ledgerTotal(x, a.user_id ? userIndex(a.user_id) : undefined);
    const target = a.target_amount_centavos;
    requireDemo(
        Number.isSafeInteger(target) && target > 0,
        "Invalid goal target.",
    );
    const days = a.target_date
        ? (Date.parse(a.target_date) - Date.parse(manilaDay())) / 86400000
        : null;
    return {
        saved,
        target,
        days,
        percent: (100 * saved) / target,
        status: saved >= target ? "Achieved" : days < 0 ? "Overdue" : "Active",
    };
}
function importGroupGoal(x) {
    const a = {
        id: uniqueId(),
        user_id: null,
        group_id: x.id,
        goal_type: "Group",
        title: "Group savings",
        target_amount_centavos: cents(x.goal),
        target_date: null,
        description: "",
        created_at: x.created || now(),
        updated_at: now(),
    };
    a.status = goalProgress(a).status;
    data.goals.push(a);
}
function syncGoals() {
    for (const a of data.goals) {
        if (a.status === "Archived") continue;
        const status = goalProgress(a).status;
        if (a.status === status) continue;
        a.status = status;
        a.updated_at = now();
        if (status === "Achieved")
            financialEvent(
                groupById(a.group_id),
                a,
                status,
                a.title + " achieved",
            );
    }
}
function saveGoal(x, personal, v, id) {
    const owner = personal ? userId(u) : null;
    requireDemo(
        groupById(x.id) === x && allowed(x, personal ? "finance" : "manage"),
    );
    const existing = currentGoal(x, owner);
    requireDemo(existing?.id === id, "Goal changed. Open it again.");
    const a = existing || {
        id: uniqueId(),
        group_id: x.id,
        user_id: owner,
        goal_type: personal ? "Personal" : "Group",
        created_at: now(),
        status: "Active",
    };
    if (v) {
        requireDemo(
            v.title?.trim() && (!v.date || validDay(v.date)),
            "Enter a title and valid date.",
        );
        Object.assign(a, {
            title: v.title.trim(),
            description: v.description?.trim() || "",
            target_date: v.date || null,
            target_amount_centavos: toCents(v.target),
        });
        if (!existing) data.goals.push(a);
    } else {
        requireDemo(existing);
        a.status = "Archived";
    }
    a.updated_at = now();
    if (!personal) x.goal = v ? a.target_amount_centavos / 100 : 0;
    const action = !v ? "Archived" : existing ? "Updated" : "Created";
    financialEvent(
        x,
        a,
        action,
        a.goal_type + " goal " + action.toLowerCase() + " · " + a.title,
    );
    return "Goal " + action.toLowerCase();
}
function groupTarget(x, value) {
    const a = currentGoal(x, null);
    if (value === 0 && !a) return;
    if (a && a.target_amount_centavos === cents(value)) return;
    saveGoal(
        x,
        false,
        value
            ? {
                  title: a?.title || "Group savings",
                  target: value,
                  date: a?.target_date,
                  description: a?.description,
              }
            : null,
        a?.id,
    );
}
function goalDialog(personal) {
    const x = g,
        a = currentGoal(x, personal ? userId(u) : null);
    socialDialog(
        (a ? "Edit" : "Create") + (personal ? " personal" : " group") + " goal",
        `<label>Goal name<input required name=title maxlength=70 value="${esc(a?.title || "")}"></label>
 <label>Target (₱)<input name=target required inputmode=decimal value="${a ? a.target_amount_centavos / 100 : ""}"></label>
 <label>Target date<input name=date type=date value="${a?.target_date || ""}"></label>
 <label>Description<textarea maxlength=300 name=description>${esc(a?.description || "")}</textarea></label>`,
        "Save goal",
        (v) => saveGoal(groupById(x.id), personal, v, a?.id),
    );
}
function archiveGoal(personal) {
    const x = g,
        a = currentGoal(x, personal ? userId(u) : null);
    confirmAction("Archive goal", a.title, () =>
        changeDemo(() => saveGoal(x, personal, null, a.id)),
    );
}
function goalCard(personal) {
    const a = currentGoal(g, personal ? userId(u) : null);
    let html =
        "<section><h2>" +
        (personal ? "Personal" : "Group") +
        " savings goal</h2>";
    if (a) {
        const { saved, target, days, percent, status } = goalProgress(a);
        html += `<b>${esc(a.title)} · ${status}</b><p>${esc(a.description)}</p>
 <progress aria-label="Goal progress" max=100 value="${Math.min(100, Math.max(0, percent))}"></progress>
 <p>${money(saved / 100)} of ${money(target / 100)} · ${percent.toFixed(1)}%</p>
 <p>${money(Math.max(0, target - saved) / 100)} remaining · ${days === null ? "No deadline" : a.target_date + " · " + Math.abs(days) + (days < 0 ? " days overdue" : " days left")}</p>`;
    } else html += "<p>Set a target to track available savings.</p>";
    if (personal || ownsGroup())
        html +=
            "<div class=socialRow>" +
            btn(
                a ? "Edit goal" : "Create goal",
                "goalDialog(" + personal + ")",
            ) +
            (a ? btn("Archive", "archiveGoal(" + personal + ")") : "") +
            "</div>";
    return html + "</section>";
}
