const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const url = require("node:url").pathToFileURL(
    __dirname + "/Poolside.html",
).href;
(async () => {
    const browser = await chromium.launch({ channel: "msedge" });
    try {
        const p = await browser.newPage();
        p.setDefaultTimeout(12000);
        const errors = [];
        p.on("pageerror", (e) => {
            errors.push(e.message);
            if (!e.message.includes("decimal places")) console.error(e.message);
        });
        const run = (s) => p.evaluate(s),
            check = async (s) => assert.ok(await run(s), s),
            blocked = (s) =>
                check(`(()=>{try{${s};return false}catch{return true}})()`);
        await p.goto(url);
        await run("beginSession(0)");
        await check(
            "cash()===26800 && balance(0)===3800 && data.contributions.length===8",
        );
        const stable = await run("localStorage.poolside1");
        await p.reload();
        assert.equal(await run("localStorage.poolside1"), stable);
        await check('money(-0)==="₱0.00"');
        await check("toCents('100.10')+toCents('200.20')===30030");
        for (const n of [
            "0",
            "-1",
            "NaN",
            "Infinity",
            "2.009",
            "1e3",
            "100000001",
            "",
        ])
            await blocked("toCents(" + JSON.stringify(n) + ")");
        await run(
            `window.sample={n:"1000",method:"Cash",date:manilaDay(),confirmed:"on"}; window.sendCash=()=>submitContribution(g,sample,uniqueId());window.commit=fn=>{if(!changeDemo(fn))throw Error($("toast").innerText)};commit(sendCash)`,
        );
        await check(
            "balance(0)===3800 && !independentReviewers(g,userId(0)).length",
        );
        await run("window.cid=data.contributions[0].id");
        await blocked('reviewContribution(cid,"Verified")');
        await run('commit(()=>manage(g,"role",2));beginSession(1)');
        await blocked('reviewContribution(cid,"Verified")');
        await run(
            'beginSession(2);commit(()=>reviewContribution(cid,"Verified"))',
        );
        await check("balance(0)===4800 && cash()===27800");
        await blocked('reviewContribution(cid,"Verified")');
        await run(
            'commit(()=>reviewContribution(cid,"Reversed","Sample error"))',
        );
        await check("balance(0)===3800 && cash()===26800");
        await blocked('reviewContribution(cid,"Reversed","Again")');
        console.log(
            "PASS migration, validation, independent review, duplicate and reversal",
        );
        const click = (label) =>
            p.getByRole("button", { name: label, exact: true }).first().click();
        const closed = () => p.waitForSelector("#modal", { state: "hidden" });
        const accept = async () => {
            await p.click("#accept");
            await p.waitForSelector("#confirmBox", { state: "hidden" });
            await p.waitForTimeout(100);
        };
        await run("beginSession(0);go(9)");
        await click("Create fictional sample group");
        await accept();
        await check(
            "cash()===12000&&balance(u)===5000&&data.groups.length===2",
        );
        await run(
            "window.sampleGroup=g.id;window.mika=g.members[2];window.zid=g.members[1];window.pendingId=data.contributions[0].id",
        );
        await click("Verification Requests");
        await click("Approve");
        await accept();
        await check("cash()===13500&&balance(mika)===5500");
        await blocked('reviewContribution(pendingId,"Verified")');
        await run("beginSession(mika);go(9)");
        await check(
            '!$("content").innerText.includes("Verification Requests")',
        );
        await click("Add Contribution");
        await p.fill("[name=n]", "100.10");
        await p.selectOption("[name=method]", "GCash");
        await p.fill("[name=reference]", "DEMO-42");
        await p.check("[name=confirmed]");
        await p.click("#submitBtn");
        await check('$("socialError").innerText.includes("receipt")');
        const png = Buffer.from(
            await run(
                'document.createElement("canvas").toDataURL().split(",")[1]',
            ),
            "base64",
        );
        const attach = (buffer) =>
            p.setInputFiles("#sampleFile", {
                name: "demo.png",
                mimeType: "image/png",
                buffer,
            });
        await attach(Buffer.alloc(2097153));
        await p.waitForSelector("#socialError:not(:empty)");
        await check('$("socialError").textContent.includes("2 MB")');
        await attach(png.subarray(0, 12));
        await p.waitForFunction(
            '$("socialError").textContent.includes("displayed")',
        );
        await attach(png);
        await p.waitForSelector("#samplePreview img");
        await click("Remove");
        await check('!document.querySelector("#samplePreview img")');
        await attach(png);
        await p.waitForSelector("#samplePreview img");
        await p.dblclick("#submitBtn");
        await closed();
        await check(
            'cash()===13500&&data.contributions.filter(c=>c.reference_number==="DEMO-42").length===1',
        );
        await p.reload();
        await run(
            "window.mika=u;window.zid=g.members[1];window.cid=data.contributions[0].id;go(9);tabTo(1);contributionDetails(cid)",
        );
        await p.waitForSelector("#storedSample img");
        await click("Close");
        await run("beginSession(0);go(9);tabTo(4)");
        await click("Preview receipt");
        await p.waitForSelector("#storedSample img");
        await p
            .locator("#modal")
            .getByRole("button", { name: "Reject" })
            .click();
        await p.fill("[name=reason]", "Incorrect reference");
        await click("Continue");
        await accept();
        await check(
            'cash()===13500&&data.contributions[0].status==="Rejected"',
        );
        await blocked('reviewContribution(cid,"Verified")');
        await run("beginSession(mika);go(9);tabTo(1);contributionDetails(cid)");
        await click("Correct and resubmit");
        await p.selectOption("[name=method]", "Cash");
        await p.check("[name=confirmed]");
        await p.click("#submitBtn");
        await closed();
        await check(
            "data.contributions[0].replaces===cid&&!data.contributions[0].reference_number",
        );
        await run(
            "window.replacement=data.contributions[0].id;contributionDetails(replacement)",
        );
        await click("Cancel contribution");
        await accept();
        await blocked('reviewContribution(replacement,"Verified")');
        await check(
            'data.contributions[0].status==="Cancelled"&&cash()===13500',
        );
        await run(
            'beginSession(0);changeDemo(()=>manage(g,"role",zid));beginSession(zid)',
        );
        await check(
            "!canReadContribution(data.contributions.find(c=>c.id===cid))",
        );
        await assert.rejects(
            run('showReceipt(cid,document.createElement("div"))'),
        );
        await run("beginSession(0);go(9);tabTo(2)");
        await click("Create goal");
        await p.fill("[name=title]", "Trip");
        await p.fill("[name=target]", "5000");
        await click("Save goal");
        await closed();
        await check(
            'currentGoal(g,userId(u)).status==="Achieved"&&data.events.filter(e=>e.type==="Achieved").length===1',
        );
        await p.reload();
        await check('data.events.filter(e=>e.type==="Achieved").length===1');
        await run("go(9);tabTo(2)");
        await click("Edit goal");
        await p.fill("[name=target]", "10000");
        await click("Save goal");
        await closed();
        await check("goalProgress(currentGoal(g,userId(u))).percent===50");
        await click("Archive");
        await accept();
        await check("!currentGoal(g,userId(u))");
        await click("Contribution History");
        await p.selectOption("[name=status]", "Rejected");
        await click("Apply filters");
        await check(
            'document.querySelectorAll("#content tbody tr").length===2',
        );
        await p.fill("[name=query]", "DEMO-42");
        await click("Apply filters");
        await check(
            'document.querySelectorAll("#content tbody tr").length===1',
        );
        for (const width of [320, 390, 1280]) {
            await p.setViewportSize({ width, height: 800 });
            for (const tab of [0, 1, 2, 3, 4]) {
                await run("tabTo(" + tab + ")");
                await check("document.documentElement.scrollWidth<=innerWidth");
            }
            await run("toggleTheme();edit(0)");
            await check('$("modal").scrollWidth<=$("modal").clientWidth');
            await run('$("modal").close()');
        }
        console.log(
            "PASS sample, receipts, replacement, cancellation, privacy, goals, history, mobile and dark mode",
        );
        await run(`beginSession(0);switchGroup(0);
window.sample={n:"1000",method:"Cash",date:manilaDay(),confirmed:"on"};
window.commit=fn=>{if(!changeDemo(fn))throw Error($("toast").textContent)};
window.testGroup={note:"Isolated",description:"",category:"School",privacy:"Private",limit:"3",goal:"10000"};
commit(()=>saveGroup(null,testGroup));
window.isolated=g.id;
g.members.push(1,2);data.memberships.push(membership(g,1,"Treasurer"),membership(g,2));
commit(()=>submitContribution(g,{...sample,n:"5000"},uniqueId()));
window.actAs=i=>{beginSession(i);switchGroup(data.groups.findIndex(x=>x.id===isolated))};
actAs(1);commit(()=>reviewContribution(data.contributions[0].id,"Verified"));
window.firstId=data.contributions[0].id;actAs(0)`);
        await check(
            "balance(0)===5000 && cash()===5000 && cash(data.groups[0])===26800",
        );
        await run('tx(0,-2000,"Expense","Case 2")');
        await check("balance(0)===3000");
        await p.reload();
        await run(`window.isolated=g.id;window.actAs=i=>{beginSession(i);switchGroup(data.groups.findIndex(x=>x.id===isolated))};
window.sample={n:"1000",method:"Cash",date:manilaDay(),confirmed:"on"};
window.firstId=data.contributions[0].id;
window.testId=uniqueId();submitContribution(g,sample,testId)`);
        await check("balance(0)===5000&&savingsSummary(g,0).pending===100000");
        await blocked("submitContribution(g,sample,testId)");
        await run(
            'tx(0,-1000,"Expense","Case 4");tx(0,-500,"Loan out","Case 4");g.loans.push({id:uniqueId(),u:2,l:0,n:500,paid:0,own:0,due:day(1),status:"Active"});actAs(1)',
        );
        await check(
            "balance(0)===3500&&savingsSummary(g,0).lent===50000&&balance(2)===0",
        );
        await blocked('reviewContribution(firstId,"Reversed","Spent")');
        await run(
            'tx(0,500,"Repayment","Case 5");g.loans[0].paid=500;g.loans[0].status="Paid"',
        );
        await check(
            "balance(0)===4000&&savingsSummary(g,0).repaid===50000&&savingsSummary(g,0).lent===0",
        );
        await run(
            'reviewContribution(testId,"Verified");ledgerEntry(g,1,300000,"Deposit","Case 6");ledgerEntry(g,2,400000,"Deposit","Case 6")',
        );
        await check(
            "cash()===12000&&balance(0)===5000&&balance(1)===3000&&balance(2)===4000",
        );
        await p.reload();
        await run(`window.sample={n:"1000",method:"Cash",date:manilaDay(),confirmed:"on"};
window.isolated=g.id;window.actAs=i=>{beginSession(i);switchGroup(data.groups.findIndex(x=>x.id===isolated))};
window.post=n=>{actAs(2);const id=uniqueId();submitContribution(g,{...sample,n},id);actAs(1);reviewContribution(id,"Verified");return id};
window.posted=post("1000");`);
        await blocked('reviewContribution(posted,"Verified")');
        await check("balance(2)===1000");
        await run('reviewContribution(posted,"Reversed","Test")');
        await check("balance(2)===0");
        await run('post("100.10");post("200.20")');
        await check(
            'ledgerTotal(g,2)===30030 && money(balance(2))==="₱300.30"',
        );
        await run(
            'actAs(0);saveGoal(g,true,{title:"Trip",target:"10000"});ledgerEntry(g,0,250000,"Deposit","Goal")',
        );
        await check("goalProgress(currentGoal(g,userId(0))).percent===75");
        await run("actAs(2)");
        await blocked(
            'saveGoal(g,false,{title:"No",target:"1"},currentGoal(g,null).id)',
        );
        await blocked("submitContribution(data.groups[0],sample,uniqueId())");
        await run("g.archived=true");
        await blocked("submitContribution(g,sample,uniqueId())");
        await run("g.archived=false;data.accounts[u].active=false");
        await blocked("submitContribution(g,sample,uniqueId())");
        await run(
            'data.accounts[u].active=true;window.m=memberOf(g);m.status="Removed"',
        );
        await blocked("submitContribution(g,sample,uniqueId())");
        await check("!canReadContribution(data.contributions[0])");
        await run(
            'm.status="Active";actAs(0);window.attempt=uniqueId();submitContribution(g,sample,attempt);beginSession(data.groups[1].members[1])',
        );
        await blocked('reviewContribution(attempt,"Verified")');
        await run("actAs(0)");
        for (const v of [
            { method: "Other" },
            { method: "Maya" },
            { method: "Bank Transfer", reference: "ABC" },
            { method: "Fake" },
            { date: "2026-02-30" },
            { confirmed: "" },
        ])
            await blocked(
                "validateContribution({...sample,..." +
                    JSON.stringify(v) +
                    '}, {id:"sample",owner:userId(u)})',
            );
        await p.reload();
        await run(
            'window.beforeCount=data.contributions.length;window.originalStorage=localStorage;Object.defineProperty(window,"localStorage",{configurable:true,value:new Proxy(originalStorage,{set(){throw Error("Quota exceeded")}})})',
        );
        await check(
            '!changeDemo(()=>submitContribution(g,{n:"1",method:"Cash",date:manilaDay(),confirmed:"on"},uniqueId())) && data.contributions.length===beforeCount && $("toast").textContent.includes("Quota")',
        );
        await p.reload();
        console.log(
            "PASS all ten financial cases, invalid payments, permissions, insufficient funds, quota rollback",
        );
        await run(`const old=JSON.parse(localStorage.poolside1);old.groups=old.groups.slice(0,1);old.groups[0].goal=50000;old.groups[0].loans=structuredClone(seed.groups[0].loans);old.groups[0].loans[0].id=uniqueId();old.groups[0].loans[0].u=userId(1);old.groups[0].loans[0].l=userId(0);old.groups[0].tx=old.groups[0].tx.slice(0,10);
for(const t of old.groups[0].tx){t.n=t.amount_centavos/100;delete t.amount_centavos;delete t.related_record_id}
for(const key of ["savingsVersion","contributions","goals","reversals"])delete old[key];
sessionStorage.setItem("legacyCopy",JSON.stringify(old));localStorage.poolside1=JSON.stringify(old);`);
        await p.reload();
        await check(
            'cash(data.groups[0])===26800&&balance(0,data.groups[0])===3800&&data.goals.length===1&&data.contributions.length===8&&Object.keys(localStorage).some(k=>k.startsWith("poolside.backup.")&&localStorage[k]===sessionStorage.getItem("legacyCopy"))',
        );
        const upgraded = await run("localStorage.poolside1");
        await p.reload();
        assert.equal(await run("localStorage.poolside1"), upgraded);
        console.log(
            "PASS schema 3 copy, backup, preserved deposits and one-time goal import",
        );
        await run("beginSession(0);go(9);tabTo(3)");
        await click("Next page");
        await check("pageNumber===2");
        await p.selectOption("[name=sort]", "Highest amount");
        await p.fill("[name=min]", "4500");
        await p.fill("[name=max]", "6000");
        await p.selectOption("[name=method]", "Legacy");
        await p.fill("[name=from]", await run("day(-40)"));
        await p.fill("[name=until]", await run("manilaDay()"));
        await click("Apply filters");
        await check(
            'document.querySelectorAll("#content tbody tr").length===3&&document.querySelector("#content tbody tr").innerText.includes("6,000.00")',
        );
        await run("go(4);groupDetails(g.id)");
        await click("Add Contribution");
        await p.selectOption("[name=method]", "Bank Transfer");
        await p.fill("[name=bank]", "Sample Bank");
        await p.fill("[name=reference]", "BankDemo");
        await p.fill("[name=n]", "0.01");
        await p.check("[name=confirmed]");
        await attach(png);
        await p.waitForSelector("#samplePreview img");
        await p.click("#submitBtn");
        await closed();
        await check(
            'data.contributions[0].bank==="Sample Bank"&&cash()===26800',
        );
        await run("go(9);edit(0)");
        await p.selectOption("[name=method]", "Maya");
        await p.fill("[name=reference]", "MayaDemo");
        await p.fill("[name=n]", "500");
        await p.check("[name=confirmed]");
        await attach(png);
        await p.waitForSelector("#samplePreview img");
        await p.click("#submitBtn");
        await closed();
        await run("edit(0)");
        await p.selectOption("[name=method]", "Other");
        await p.fill("[name=other]", "Sample voucher");
        await p.fill("[name=n]", "20");
        await p.check("[name=confirmed]");
        await p.click("#submitBtn");
        await closed();
        await check(
            'data.contributions[0].other==="Sample voucher"&&data.contributions[1].payment_method==="Maya"&&cash()===26800',
        );
        await run(
            'window.goalId=currentGoal(g,null).id;changeDemo(()=>saveGoal(g,false,{title:"Goal",target:"10000",date:day(-1)},goalId))',
        );
        await check(
            'data.goals.length===1&&g.goal===10000&&currentGoal(g,null).status==="Achieved"',
        );
        await run(
            'changeDemo(()=>saveGoal(g,false,{title:"Goal",target:"40000",date:day(-1)},goalId))',
        );
        await check('currentGoal(g,null).status==="Overdue"');
        await run("changeDemo(()=>saveGoal(g,false,null,goalId))");
        await check("!g.goal&&!currentGoal(g,null)");
        await run(
            "window.original=g.tx[0].amount_centavos;g.tx[0].amount_centavos++",
        );
        await check("postingMismatch(g)");
        await run("g.tx[0].amount_centavos=original");
        await check("!postingMismatch(g)");
        await run(
            'g.loans[0].status="Active";g.loans[0].due=day(-1);tx(0,-1500,"Loan out","Demo");g.loans[0].paid=1600;tx(0,1600,"Repayment","Demo")',
        );
        await check(
            "debt(g.loans[0])===400&&savingsSummary(g,0).fees===10000&&balance(0)===3900",
        );
        console.log(
            "PASS pagination, filters, remaining methods, group goal lifecycle, discrepancy and received fees",
        );
        assert.deepEqual(errors, []);
        await p.reload();
        await run(
            'beginSession(0);switchGroup(0);edit(0);Object.defineProperty(window,"indexedDB",{value:undefined,configurable:true});window.beforeFailure=data.contributions.length',
        );
        await p.selectOption("[name=method]", "GCash");
        await p.fill("[name=reference]", "StorageTest");
        await p.fill("[name=n]", "100");
        await p.check("[name=confirmed]");
        await attach(png);
        await p.waitForSelector("#samplePreview img");
        await p.click("#submitBtn");
        await p.waitForSelector("#socialError:not(:empty)");
        await check(
            'data.contributions.length===beforeFailure&&$("modal").open',
        );
        await p.reload();
        await run(
            'beginSession(0);switchGroup(0);window.pending=data.contributions[0];manage(g,"role",1);beginSession(1);switchGroup(0);pending.amount_centavos=-1',
        );
        await blocked('reviewContribution(pending.id,"Verified")');
        await run(
            "pending.amount_centavos=1000;pending.transaction_id=uniqueId()",
        );
        await blocked('reviewContribution(pending.id,"Verified")');
        await run(
            'delete pending.transaction_id;window.postingCount=g.tx.length;reviewContribution(pending.id,"Verified")',
        );
        await check("g.tx.length===postingCount+1");
        await run('requestReview(pending.id,"Reversed")');
        await p.fill("[name=reason]", "Incorrect sample");
        await click("Continue");
        await accept();
        await check(
            'pending.status==="Reversed"&&g.tx.length===postingCount+2&&cash()===26800',
        );
        await run(
            'const invalid=JSON.parse(sessionStorage.getItem("legacyCopy"));invalid.groups[0].tx[0].n=5.001;localStorage.poolside1=JSON.stringify(invalid);sessionStorage.setItem("invalid",localStorage.poolside1)',
        );
        await p.reload();
        await check(
            'localStorage.poolside1===sessionStorage.getItem("invalid")&&document.body.innerText.includes("Original records preserved")',
        );
        assert.equal(errors.length, 1);
        assert.match(errors[0], /decimal places/);
        await run(
            'localStorage.poolside1=sessionStorage.getItem("legacyCopy")',
        );
        await p.reload();
        await check(
            "cash(data.groups[0])===26800&&data.contributions.length===8",
        );
        console.log(
            "PASS unavailable image storage, approval guards, reversal dialog, invalid migration preservation and recovery",
        );
    } finally {
        await browser.close();
    }
})();
