// Run with Playwright Core on NODE_PATH and Edge installed. Uses a disposable context.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const url = require("node:url").pathToFileURL(
    __dirname + "/Poolside.html",
).href;
(async () => {
    const browser = await chromium.launch({ channel: "msedge" });
    const p = await browser.newPage();
    p.setDefaultTimeout(2500);
    const errors = [];
    p.on("pageerror", (e) => {
        errors.push(e.message);
        if (!e.message.includes("Cannot read demo data"))
            console.error(e.message);
    });
    const js = (s) => p.evaluate(s),
        click = (s) => p.click(s),
        fill = (s, v) => p.fill(s, v),
        check = async (s) => assert.ok(await js(s), s);
    const submit = async () => {
        await click("form:visible [type=submit]");
        await p.waitForTimeout(300);
    };
    const demo = async (id) => {
        await p.selectOption("#demo", String(id));
        await click(".demo button");
    };
    const out = async () => {
        await click("#profile");
        await click('[onclick="logout()"]');
        await click("#accept");
        await p.waitForSelector("#login");
    };
    const confirm = async () => {
        await click("#accept");
        await p.waitForTimeout(80);
    };
    const width = async (w) => {
        await p.setViewportSize({ width: w, height: 800 });
        await p.waitForTimeout(80);
        await check("document.documentElement.scrollWidth<=innerWidth");
    };
    const action = async (k, n, note) => {
        await js("edit(" + k + ")");
        await fill("[name=n]", String(n));
        if (note) await fill("[name=note]", note);
        await click("#submitBtn");
        if (k === 1) await confirm();
    };
    try {
        await p.goto(url);
        await check('!signedIn()&&!$("content").textContent');
        await width(320);
        await width(1280);
        await check(
            'getComputedStyle(document.querySelector(".scene .art")).zIndex==="0"',
        );
        await js(
            'localStorage.poolside1=JSON.stringify({...seed,users:[...seed.users,"Legacy Friend"]})',
        );
        await p.reload();
        await check(
            'data.users[4]==="Legacy Friend" && data.groups[0].tx.length===seed.groups[0].tx.length && data.memberships.length===4',
        );
        await js("localStorage.clear()");
        await p.reload();
        await submit();
        await check(
            'document.querySelectorAll("[aria-invalid=true]").length===2',
        );
        await fill("#a-email", "mika@example.com");
        await click(".control button");
        await check('$("a-password").type==="text"');
        await click(".control button");
        await check('$("a-password").type==="password"');
        await fill("#a-password", "bad");
        await submit();
        await check('!!$("err-password").textContent');
        await demo(5);
        await check("!signedIn()");
        await fill("#a-password", "demo");
        await click("[name=remember]");
        await submit();
        await check("u===1 && balance(u)===8500");
        await p.reload();
        await check("u===1 && page===0");
        await js("go(6);edit(4);applyDecision(0,true)");
        await check(
            'page===0 && !g.members.includes(4)&& g.loans[0].status==="Pending"',
        );
        await width(390);
        await click("#menu");
        await click('nav [title="Analysis"]');
        await check('page===1 && !body.classList.contains("drawer")');
        await width(1280);
        await click('nav [title="Dashboard"]');
        await js("edit(0)");
        await fill("[name=n]", "100");
        await click("[name=confirmed]");
        await click("#submitBtn");
        await p.waitForSelector("#modal", { state: "hidden" });
        await check(
            "balance(1)===8500 && data.contributions[0].status==='Pending'",
        );
        await js(
            'beginSession(0);changeDemo(()=>reviewContribution(data.contributions[0].id,"Verified"));beginSession(1)',
        );
        await action(1, 20, "Snack");
        await check("balance(1)===8580");
        await action(2, 200, "Books");
        await check("g.loans[0].n===200 && g.loans[0].l===0");
        await js("go(2)");
        await check('!!document.querySelector("table")');
        await js("go(7)");
        await check(
            "g.log.length===2 && data.events.some(e=>e.type==='Verified')",
        );
        await out();
        await check(
            '$("a-email").value==="mika@example.com" && !sessionStorage.getItem("poolside.user")',
        );
        await demo(0);
        await js("decide(0,true)");
        await confirm();
        await check(
            "debt(g.loans[0])===200 && balance(0)===3600 && debt({...g.loans[0],due:day(-2)})===1200",
        );
        await js("inviteUsers(g,[6,4])");
        await check("g.members.length===4 && pendingInvites(g).length===2");
        await out();
        await demo(1);
        await js("edit(6,0)");
        await fill("[name=n]", "200");
        await click("#submitBtn");
        await confirm();
        await check("balance(0)===3800 && debt(g.loans[0])===0");
        await js("edit(3)");
        await fill("[name=note]", "Club");
        await click("#submitBtn");
        await p.waitForSelector("#modal", { state: "hidden" });
        await check("ownsGroup()");
        await js(
            "changeDemo(()=>inviteUsers(g,[0]));beginSession(0);changeDemo(()=>replyInvite(inbox()[0].id,'Accepted'));beginSession(1);changeDemo(()=>manage(g,'transfer',0));switchGroup(0)",
        );
        await check("!ownsGroup() && u===1");
        console.log(
            "PASS migration, login, session, permissions, ledger, loan, penalty, repayment, groups",
        );
        await out();
        await click('[onclick*="register"]');
        await width(320);
        await fill("#a-full", " Test Member ");
        await fill("#a-email", "mika@example.com");
        await fill("#a-username", "MIKA");
        await fill("#a-password", "fictional123");
        await fill("#a-repeat", "mismatch");
        await click("[name=terms]");
        await submit();
        await check(
            '["email","username","repeat"].every(k=>$("err-"+k).textContent)',
        );
        await fill("#a-username", "tester");
        await fill("#a-email", "tester@example.com");
        await fill("#a-repeat", "fictional123");
        await submit();
        await check(
            'u===7 && gi===-1 && !isAdmin() && !JSON.stringify(localStorage).includes("fictional123")',
        );
        await width(320);
        await js("go(8)");
        await width(390);
        await width(1280);
        await js("editAccount(u)");
        await fill("#a-full", "Discard");
        await click("#discard");
        await confirm();
        await check('data.users[u]==="Test Member"');
        await js("editAccount(u)");
        await fill("#a-full", "New Alias");
        const upload = (mimeType, buffer) =>
            p.setInputFiles("[name=picture]", {
                name: "photo",
                mimeType,
                buffer,
            });
        await upload("image/png", Buffer.alloc(2097153));
        await check('!!$("err-picture").textContent');
        await upload("text/plain", Buffer.from("bad"));
        await check('!!$("err-picture").textContent');
        const png = await p.screenshot();
        await upload("image/png", png);
        await p.waitForSelector("#preview img");
        await submit();
        await check(
            '!!document.querySelector("#profile img") && data.users[u]==="New Alias"',
        );
        await click("#appearance button");
        await check('body.classList.contains("dark")');
        await js("changePassword()");
        await fill("#a-current", "demo");
        await fill("#a-password", "testing123");
        await fill("#a-repeat", "testing123");
        await submit();
        await confirm();
        await out();
        await demo(7);
        await check("gi===-1");
        await out();
        console.log(
            "PASS registration, duplicates, password mismatch, edit, cancel, avatar, appearance, change password, switch",
        );
        await demo(4);
        await check("page===6 && isAdmin()");
        await width(320);
        await width(1280);
        await click('[aria-label="Next page"]');
        await check("pageNumber===2");
        await p.selectOption("[name=status]", "Inactive");
        await check(
            'document.querySelectorAll("#results tbody tr").length===1',
        );
        await p.selectOption("[name=status]", "");
        await p.selectOption("[name=role]", "Administrator");
        await check(
            'document.querySelectorAll("#results tbody tr").length===1',
        );
        await p.selectOption("[name=role]", "");
        await p.selectOption("[name=order]", "Name A–Z");
        await check(
            'document.querySelector("#results tbody").innerText.startsWith("7")',
        );
        await fill("[name=query]", "zzz");
        await check('!!document.querySelector("#results .empty")');
        await fill("[name=query]", "Mika");
        await check(
            'document.querySelectorAll("#results tbody tr").length===1',
        );
        await js("changeStatus(4);applyDecision(1,true)");
        await check(
            '!$("confirmBox").open && gi===-1 && data.groups[0].loans[1].status==="Pending"',
        );
        await click('#results button:text("View")');
        await click("#form button");
        await click('#results button:text("Edit")');
        await fill("#a-full", "Mika Example");
        await submit();
        await check('data.users[1]==="Mika Example"');
        await fill("[name=query]", "Mika");
        await click('#results button:text("Deactivate")');
        await confirm();
        await check("!data.accounts[1].active && data.groups[0].tx.length>10");
        await js("go(7)");
        await check('$("content").innerText.includes("Deactivated")');
        await out();
        await demo(1);
        await check("!signedIn()");
        await click('[onclick*="forgot"]');
        await fill("#a-email", "unknown@example.com");
        await submit();
        await fill("#a-password", "example123");
        await fill("#a-repeat", "example123");
        await submit();
        await check('!!$("login")');
        await demo(4);
        await js("changeStatus(1)");
        await confirm();
        await check("data.accounts[1].active");
        await js("registrationSetting()");
        await confirm();
        await out();
        await check("!data.registration");
        await demo(4);
        await js("resetDemo()");
        await confirm();
        await p.waitForSelector("#login");
        await check(
            "data.users.length===7 && data.registration && data.groups[0].tx.length===10",
        );
        assert.deepEqual(errors, []);
        await js('localStorage.poolside1="broken"');
        await p.reload();
        await check(
            'localStorage.poolside1==="broken" && $("access").innerText.includes("could not start")',
        );
        assert.deepEqual(errors, [
            "Cannot read demo data. Original storage preserved.",
        ]);
        console.log(
            "PASS administration, pagination, search, deactivate/reactivate, audit, recovery, registration setting",
        );
    } finally {
        await browser.close();
    }
})().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
