// Resolve only after the IndexedDB transaction commits, including quota checks.
function receiptStore(operation) {
    return new Promise((resolve, reject) => {
        if (!window.indexedDB)
            return reject(
                Error(
                    "Receipt storage unavailable. Enable IndexedDB or use an optional method without an image.",
                ),
            );
        const request = indexedDB.open("poolside.samples", 1);
        const fail = () =>
            reject(
                Error(
                    "Receipt storage unavailable. Try a smaller sample or enable browser storage.",
                ),
            );
        request.onerror = request.onblocked = fail;
        request.onupgradeneeded = () =>
            request.result.createObjectStore("images");
        request.onsuccess = () => {
            const db = request.result;
            try {
                const tx = db.transaction("images", "readwrite");
                const result = operation(tx.objectStore("images"));
                tx.oncomplete = () => resolve(result.result);
                tx.onabort = tx.onerror = fail;
            } catch {
                fail();
            } finally {
                db.close();
            }
        };
    });
}
const storedSamples = new WeakSet();
async function storeSample(receipt, file) {
    await checkImage(file);
    await receiptStore((store) => store.add(file, receipt.id));
    storedSamples.add(receipt);
}
async function checkImage(file) {
    const types = {
        jpg: "image/jpeg",
        jpeg: "image/jpeg",
        png: "image/png",
        webp: "image/webp",
    };
    const ext = file.name.split(".").pop().toLowerCase();
    requireDemo(
        file.size > 0 && file.size <= 2097152 && types[ext] === file.type,
        "Use a JPG, PNG or WEBP sample up to 2 MB.",
    );
    const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    const sig = String.fromCharCode(...bytes);
    requireDemo(
        file.type === "image/png"
            ? sig.startsWith("\x89PNG\r\n\x1a\n")
            : file.type === "image/webp"
              ? sig.startsWith("RIFF") && sig.slice(8) === "WEBP"
              : sig.startsWith("\xff\xd8\xff"),
        "Image format does not match.",
    );
    try {
        (await createImageBitmap(file)).close();
    } catch {
        throw Error("This image cannot be displayed.");
    }
}
function previewFile(target, file) {
    const image = new Image();
    image.alt = "Sample receipt";
    const url = URL.createObjectURL(file);
    image.onload = image.onerror = () => URL.revokeObjectURL(url);
    image.src = url;
    target.replaceChildren(
        image,
        document.createTextNode(
            file.name + " · " + file.size.toLocaleString() + " bytes",
        ),
    );
}
async function showReceipt(id, target) {
    const c = data.contributions.find((row) => row.id === id);
    requireDemo(canReadContribution(c) && c.receipt_reference);
    try {
        const file = await receiptStore((store) =>
            store.get(c.receipt_reference),
        );
        if (target.isConnected && canReadContribution(c) && file)
            previewFile(target, file);
        else target.textContent = "Sample unavailable.";
    } catch {
        target.textContent = "Receipt storage unavailable.";
    }
}
function attachReceipt() {
    const picker = $("sampleFile"),
        drop = $("receiptDrop"),
        preview = $("samplePreview");
    let file = null,
        sequence = 0,
        loading = false;
    async function choose(next) {
        const token = ++sequence;
        file = null;
        loading = !!next;
        preview.replaceChildren();
        picker.value = "";
        $("socialError").textContent = "";
        if (!next) return;
        try {
            await checkImage(next);
            if (token === sequence) {
                file = next;
                previewFile(preview, file);
            }
        } catch (e) {
            if (token === sequence && preview.isConnected)
                $("socialError").textContent = e.message;
        } finally {
            if (token === sequence) loading = false;
        }
    }
    picker.onchange = () => choose(picker.files[0]);
    drop.ondragover = (e) => e.preventDefault();
    drop.ondrop = (e) => {
        e.preventDefault();
        choose(e.dataTransfer.files[0]);
    };
    $("removeFile").onclick = () => choose(null);
    $("replaceFile").onclick = () => picker.click();
    return () => {
        requireDemo(!loading, "Wait for the image preview.");
        return file;
    };
}
