const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const url = require("node:url").pathToFileURL(
    __dirname + "/Poolside.html",
).href;
(async () => {
    const browser = await chromium.launch({ channel: "msedge" });
    try {
        const p = await browser.newPage();
        p.setDefaultTimeout(3000);
        const errors = [];
        p.on("pageerror", (e) => errors.push(e.message));
        const run = (s) => p.evaluate(s);
        const check = async (s) => assert.ok(await run(s), s);
        await p.goto(url);
        await check("data.schema===3 && data.memberships.length===4");
        await run("beginSession(0);go(4)");
        await check("ownsGroup() && balance(0)===3800 && cash()===26800");

        const click = (label) =>
            p.getByRole("button", { name: label, exact: true }).first().click();
        const blocked = async (expr) =>
            check(`(()=>{try{${expr};return false}catch(e){return true}})()`);
        const as = async (i) => run(`beginSession(${i})`);
        const mutate = async (expr) => check(`changeDemo(()=>${expr})`);
        const width = async (w) => {
            await p.setViewportSize({ width: w, height: 740 });
            await check("document.documentElement.scrollWidth<=innerWidth");
        };
        const ledger = await run(
            "JSON.stringify([g.tx,g.loans,cash(),balance(0)])",
        );
        await click("Create group");
        await check('!$("form").checkValidity()');
        await p.fill("[name=note]", "Island trip");
        await p.fill("[name=description]", "Weekend savings");
        await p.check("[name=codes]");
        await p.fill("[name=goal]", "10000");
        await p.click("#submitBtn");
        await p.waitForSelector("#modal", { state: "hidden" });
        await check("ownsGroup()&&cash()===0&&g.code&&g.members.length===1");
        await run("window.trip=g.id;window.code=g.code;groupDetails(trip,4)");
        await click("Edit group");
        await p.fill("[name=note]", "Island fund");
        await p.click("#submitBtn");
        await p.waitForSelector("#modal", { state: "hidden" });
        await check('g.name==="Island fund"');
        await run("groupForm()");
        await p.fill("[name=note]", "Second");
        await p.click("#submitBtn");
        await p.waitForSelector("#modal", { state: "hidden" });
        await check("joinedGroups().length===3&&ownsGroup()");
        await run("switchGroup(1)");
        await p.reload();
        await check("gi===1&&balance(0)===0&&g.tx.length===0");
        await run("window.trip=g.id;window.code=g.code;groupDetails(trip,4)");
        await click("Invite members");
        await p.check('[name=who][value="1"]');
        await p.check('[name=who][value="2"]');
        await p.click("#submitBtn");
        await p.waitForSelector("#modal", { state: "hidden" });
        await check("pendingInvites(g).length===2");
        for (const i of [0, 1, 5]) await blocked(`inviteUsers(g,[${i}])`);
        await mutate(
            `replyInvite(pendingInvites(g).find(a=>a.to===userId(2)).id,"Cancelled")`,
        );
        await as(1);
        await run("go(4);tabTo(1)");
        await click("Decline");
        await check("!inbox().length");
        await as(0);
        await mutate("inviteUsers(g,[1])");
        await as(1);
        await run("go(4);tabTo(1)");
        await click("Accept");
        await check("gi===1&&groupRole(g)==='Member'");
        await blocked("manage(g,'role',1)");
        await blocked("manage(g,'remove',0)");
        await blocked("checkCode(code)");
        await blocked("inviteUsers(g,[3])");
        await as(0);
        await mutate("manage(g,'role',1)");
        await as(1);
        await check(
            'allowed(g,"invite")&&!allowed(g,"manage")&&groupRole(data.groups[0])==="Member"',
        );
        await blocked("manage(g,'transfer',0)");
        await blocked("manage(g,'role',0)");
        await mutate("inviteUsers(g,[3])");
        await as(2);
        await blocked("join(groupById(trip))");
        await blocked('checkCode("wrong")');
        await run('window.x=groupById(trip);x.expires="2000-01-01"');
        await blocked("checkCode(code)");
        await run('x.expires="";x.code=""');
        await blocked("checkCode(code)");
        await run('x.code=code;x.privacy="Invite Only"');
        await blocked("checkCode(code)");
        await run('x.privacy="Private";x.limit=2');
        await blocked("checkCode(code)");
        await as(3);
        await blocked(`replyInvite(inbox()[0].id,"Accepted")`);
        await run("x.limit=30");
        await as(2);
        await run("joinDialog()");
        await p.fill("#joinCode", await run("code"));
        await click("Validate code");
        await click("Confirm join");
        await p.waitForSelector("#modal", { state: "hidden" });
        await check("gi===1&&g.members.length===3");
        await as(0);
        await blocked('manage(g,"transfer",0)');
        await blocked('manage(g,"transfer",5)');
        await run("askManage(trip,'transfer',1)");
        await p.click("#accept");
        await p.waitForFunction("groupRole(g)==='Member'");
        await check(`g.members.filter(i=>groupRole(g,i)==="Owner").length===1`);
        await as(1);
        await mutate("manage(g,'remove',2)");
        await as(0);
        await mutate("manage(g,'leave')");
        await check(
            "gi!==1&&!allowed(groupById(trip))&&historyView(null,groupById(trip))===''",
        );
        await as(1);
        await mutate("manage(g,'archive')");
        await check("gi!==1&&groupById(trip).archived");
        await blocked("inviteUsers(groupById(trip),[2])");
        await as(2);
        await blocked("checkCode(code)");
        await as(1);
        await mutate("manage(groupById(trip),'restore')");
        await run("switchGroup(0)");
        await blocked("manage(g,'leave')");
        await as(0);
        await run("switchGroup(0)");
        await blocked("manage(g,'archive')");
        await blocked("manage(g,'remove',1)");
        assert.equal(
            await run("JSON.stringify([g.tx,g.loans,cash(),balance(0)])"),
            ledger,
        );
        console.log(
            "PASS creation, validation, editing, switching, invitations, code checks, capacity, roles, transfer, settlement, archive, restore, ledger preservation",
        );
        await blocked('friendship(0,"Send")');
        await blocked('friendship(5,"Send")');
        await mutate('friendship(1,"Send")');
        await blocked('friendship(1,"Send")');
        await as(1);
        await blocked('friendship(0,"Send")');
        await mutate('friendship(0,"Decline")');
        await as(0);
        await mutate('friendship(1,"Send")');
        await mutate('friendship(1,"Cancel")');
        await run("go(5);tabTo(1)");
        await p.fill("#socialSearch", "mika");
        await click("Add friend");
        await as(1);
        await run("go(5);tabTo(2)");
        await click("Accept");
        await check("isFriend(0)");
        await as(0);
        await check("isFriend(1)");
        await blocked('friendship(1,"Send")');
        await run("go(5)");
        await click("View profile");
        await check('!$("form").innerText.includes("@example.com")');
        await click("Close");
        await click("Remove friend");
        await p.click("#accept");
        await p.waitForFunction("!isFriend(1)");
        assert.equal(
            await run("JSON.stringify([g.tx,g.loans,cash(),balance(0)])"),
            ledger,
        );
        await as(1);
        await check("!isFriend(0)&&memberOf(data.groups[0],1)");
        await run("switchGroup(0);go(2)");
        await check('!$("content").innerText.includes("Study materials")');
        await run("toggleTheme();go(4)");
        for (const w of [320, 390, 1280]) {
            await width(w);
            for (const path of [
                "go(5)",
                "go(4)",
                "groupDetails(g.id,1)",
                "tabTo(4)",
                "go(0)",
            ]) {
                await run(path);
                await width(w);
            }
        }

        await as(0);
        await run("switchGroup(0);go(4)");
        await p.fill("#socialSearch", "no match");
        await check('!!document.querySelector("#content .empty")');
        await p.fill("#socialSearch", "Campus");
        await click("List view");
        await check("!!document.querySelector('.asList')");
        await click("Grid view");
        await click("View group");
        await click("Settings");
        await click("Edit group");
        await p.setInputFiles("#picture", {
            name: "bad.txt",
            mimeType: "text/plain",
            buffer: Buffer.from("bad"),
        });
        await check('!$("picture").checkValidity()');
        const png = await p.locator("#profile").screenshot();
        await p.setInputFiles("#picture", {
            name: "picture.png",
            mimeType: "image/png",
            buffer: png,
        });
        await p.waitForSelector("#preview img");
        await click("Save changes");
        await p.waitForSelector("#modal", { state: "hidden" });
        await check('g.picture.startsWith("data:image/png")');
        await click("Switch group");
        await p
            .locator(".group .dropdown-item")
            .filter({ hasText: "Second" })
            .first()
            .click();
        await check('g.name==="Second"&&cash()===0&&page===0');
        await run("groupDetails(g.id,4)");
        await click("Enable");
        await p.click("#accept");
        await p.waitForFunction("!!g.code");
        await run("window.oldCode=g.code");
        await click("Regenerate");
        await p.click("#accept");
        await p.waitForFunction("g.code!==oldCode");
        await click("Disable");
        await p.click("#accept");
        await p.waitForFunction("!g.code");
        await run(
            "inviteUsers(g,[2]);data.invitations[0].until='2000-01-01';render()",
        );
        await check(`data.invitations[0].status==="Expired"`);
        await run('g.tx.push({u:0,n:0,status:"Pending"})');
        await blocked("manage(g,'archive')");
        await run(
            'g.tx=[];g.loans.push({u:0,l:2,due:day(),n:100,paid:0,status:"Active"})',
        );
        await blocked("manage(g,'archive')");
        await check(
            `settlement(g,0).includes("Outstanding debt")&&settlement(g,2).includes("Unrecovered")`,
        );
        await run("g.loans=[]");
        console.log(
            "PASS search, list, image validation and preview, switcher, code rotation, expiration, pending transaction and active loan blocks",
        );
        assert.deepEqual(errors, []);
        console.log(
            "PASS mutual friendships, request lifecycle, privacy, dark mode and page fit at 320/390/1280",
        );
        await run(
            `localStorage.poolside1=JSON.stringify(seed);sessionStorage.clear()`,
        );
        await p.reload();
        await check(
            `Object.keys(localStorage).some(k=>k.startsWith("poolside.backup.")&&localStorage[k]===JSON.stringify(seed))`,
        );
        await run(
            `const legacy=structuredClone(seed);legacy.accounts=data.accounts.map(({id,...a})=>a);legacy.users=data.users;legacy.audit=[[day(),0,"Sample"]];legacy.registration=true;legacy.groups[0].log=[[day(),1,"Legacy activity"]];legacy.groups[0].loans[0].paid=100;localStorage.poolside1=JSON.stringify(legacy);sessionStorage.setItem("poolside.user","1")`,
        );
        await p.reload();
        await check(
            "signedIn()&&u===1&&g.log[0][1]===1&&g.loans[0].paid===100&&data.audit[0][1]===0&&balance(1)===8500",
        );
        const stable = await run("JSON.stringify(data)");
        await p.reload();
        assert.equal(await run("JSON.stringify(data)"), stable);
        await run(
            "beginSession(0);const saved=JSON.parse(localStorage.poolside1);saved.accounts.reverse();localStorage.poolside1=JSON.stringify(saved)",
        );
        await p.reload();
        await check(
            'u===6&&data.accounts[u].username==="jerraidee"&&ownsGroup()&&balance(u)===3800&&g.loans[0].l===u',
        );
        console.log(
            "PASS reordered accounts kept balances, ownership, session and lender",
        );
        console.log("PASS recoverable backup and idempotent migration");
    } finally {
        await browser.close();
    }
})();
