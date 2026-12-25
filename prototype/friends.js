const pairFor = (record, a, b) =>
    [record.from, record.to].includes(a) &&
    [record.from, record.to].includes(b) &&
    a !== b;
const friendsOf = (id) =>
    data.friendships
        .filter(
            (f) => f.status === "Accepted" && (f.from === id || f.to === id),
        )
        .map((f) => (f.from === id ? f.to : f.from));
const isFriend = (i) => friendsOf(userId(u)).includes(userId(i));
const friendPending = (i) =>
    data.requests.find(
        (r) => r.status === "Pending" && pairFor(r, userId(u), userId(i)),
    );
const received = () =>
    data.requests.filter((r) => r.status === "Pending" && r.to === userId(u));
function friendship(i, action) {
    const from = userId(u),
        to = userId(i),
        r = friendPending(i);
    requireDemo(signedIn() && from !== to && to, "Choose another user.");
    if (["Send", "Accept"].includes(action))
        requireDemo(data.accounts[i].active, "Inactive account.");
    if (action === "Send") {
        requireDemo(
            !r && !isFriend(i),
            "Already friends or a request is pending.",
        );
        data.requests.unshift({
            id: uniqueId(),
            from,
            to,
            status: "Pending",
            time: now(),
        });
    } else if (action === "Remove") {
        const f = data.friendships.find(
            (f) => f.status === "Accepted" && pairFor(f, from, to),
        );
        requireDemo(f, "Friendship unavailable.");
        f.status = "Removed";
        f.ended = now();
    } else {
        requireDemo(
            r &&
                (action === "Cancel"
                    ? r.from === from
                    : ["Accept", "Decline"].includes(action) && r.to === from),
        );
        r.status = {
            Accept: "Accepted",
            Cancel: "Cancelled",
            Decline: "Declined",
        }[action];
        r.resolved = now();
        if (action === "Accept") {
            requireDemo(!isFriend(i));
            data.friendships.push({
                id: uniqueId(),
                from,
                to,
                status: "Accepted",
                time: now(),
            });
        }
    }
    const message = {
        Send: "Friend request sent",
        Accept: "Friend request accepted",
        Decline: "Request declined",
        Cancel: "Request cancelled",
        Remove: "Friendship removed",
    }[action];
    logEvent("friend." + action, message, null, to);
    return message;
}
function friendInfo(i) {
    const mutual = friendsOf(userId(i))
        .filter((id) => friendsOf(userId(u)).includes(id))
        .map((id) => name(userIndex(id)));
    const shared = joinedGroups()
        .filter((x) => memberOf(x, i))
        .map((x) => esc(x.name));
    const status =
        i === u
            ? "You"
            : isFriend(i)
              ? "Friends"
              : friendPending(i)
                ? friendPending(i).from === userId(u)
                    ? "Sent"
                    : "Received"
                : "Not connected";
    return { mutual, shared, status };
}
function publicProfile(i) {
    const { mutual, shared, status } = friendInfo(i);
    socialDialog(
        "Public profile",
        `${avatar(i)} <b>${name(i)}</b><p>@${esc(data.accounts[i].username)} · ${status}</p><h3>Mutual friends</h3>${mutual.join(", ") || "None"}<h3>Shared groups</h3>${shared.join(", ") || "None"}`,
    );
}
function inviteFriend(i) {
    const groups = joinedGroups().filter(
        (x) =>
            allowed(x, "invite") &&
            !memberOf(x, i) &&
            x.members.length < x.limit &&
            !pendingInvites(x).some((inv) => inv.to === userId(i)),
    );
    socialDialog(
        "Choose a group",
        groups
            .map((x) => btn(esc(x.name), `inviteDialog('${x.id}',${i})`))
            .join("") || empty("No eligible groups to invite this friend to."),
    );
}
function removeFriend(i) {
    confirmAction(
        "Remove friend",
        data.users[i] +
            " · Shared groups, balances and loans will stay unchanged.",
        () => changeDemo(() => friendship(i, "Remove")),
    );
}
function friendCard(i) {
    const { mutual, shared, status } = friendInfo(i);
    const action = (label, key) =>
        btn(
            label,
            `changeDemo(()=>friendship(${i},'${key}'))`,
            key === "Accept" || key === "Send",
        );
    const buttons = {
        Friends:
            btn("Invite to group", `inviteFriend(${i})`) +
            btn("Remove friend", `removeFriend(${i})`),
        Sent: action("Cancel request", "Cancel"),
        Received: action("Accept", "Accept") + action("Decline", "Decline"),
        "Not connected": action("Add friend", "Send"),
    };
    return `<section>${avatar(i)} <span class="badge">${status}</span><h2>${name(i)}</h2><small>@${esc(data.accounts[i].username)}</small><p>${mutual.length} mutual friends · ${shared.length} shared groups</p><div class="socialRow">${btn("View profile", `publicProfile(${i})`)}${buttons[status]}</div></section>`;
}
function showFriends() {
    const ids = data.accounts
        .map((a, i) => i)
        .filter(
            (i) =>
                i !== u &&
                matches(data.users[i] + " " + data.accounts[i].username) &&
                [
                    isFriend(i),
                    data.accounts[i].active,
                    friendPending(i)?.to === userId(u),
                    friendPending(i)?.from === userId(u),
                ][social.tab],
        );
    const history = data.events
        .filter((e) => !e.group && [e.actor, e.other].includes(userId(u)))
        .slice(0, 6);
    screen(
        "Friends",
        tabs([
            "All Friends",
            "Find Friends",
            "Received Requests",
            "Sent Requests",
        ]) +
            searchBox("Search name or username") +
            collection(
                ids,
                friendCard,
                social.query
                    ? "No search results"
                    : [
                          "No friends yet. Find friends to send a request.",
                          "No users found.",
                          "No incoming requests.",
                          "No sent requests.",
                      ][social.tab],
            ) +
            (history.length
                ? `<section><h2>Private activity</h2>${history.map((e) => `<p>${name(userIndex(e.actor))} · ${esc(e.description)} · ${name(userIndex(e.other))}<small>${pht(e.time)} PHT</small></p>`).join("")}</section>`
                : ""),
    );
}
