// ========================================
// MYCLOSET - AI DIGITAL WARDROBE
// ========================================

// 👇 YAHAN APNA CLOUDFLARE WORKER LINK DAALO (quotes ke andar)
const AI_URL = "https://sahilyadav476.github.io/MyCloset/?utm_source=chatgpt.com";

const uploadBtn = document.getElementById("uploadBtn");
const photoInput = document.getElementById("photoInput");
const wardrobeSections = document.getElementById("wardrobe");

const clothingCount = document.getElementById("clothingCount");
const accessoryCount = document.getElementById("accessoryCount");
const shoeCount = document.getElementById("shoeCount");

// ========================================
// CATEGORIES
// ========================================

const CATEGORIES = [
    { id: "shirts", label: "Shirts" },
    { id: "tshirts", label: "T-Shirts" },
    { id: "jeans", label: "Jeans" },
    { id: "trousers", label: "Trousers" },
    { id: "jackets", label: "Jackets" },
    { id: "shoes", label: "Shoes" },
    { id: "watches", label: "Watches" },
    { id: "sunglasses", label: "Sunglasses" },
    { id: "belts", label: "Belts" },
    { id: "accessories", label: "Accessories" }
];

const CLOTHING_IDS = ["shirts", "tshirts", "jeans", "trousers", "jackets"];
const ACCESSORY_IDS = ["watches", "sunglasses", "belts", "accessories"];

function isValidCategory(id) {
    return CATEGORIES.some(cat => cat.id === id);
}

// Purani categories ko naye system mein badalna
function normalizeCategory(category) {
    if (isValidCategory(category)) return category;
    if (category === "clothing") return "shirts";
    return "accessories";
}

// ========================================
// INDEXEDDB SETUP
// ========================================

const DB_NAME = "MyClosetDB";
const STORE_NAME = "wardrobe";

let db;

function openDatabase() {
    return new Promise((resolve, reject) => {

        const request = indexedDB.open(DB_NAME, 1);

        request.onupgradeneeded = function (event) {
            const database = event.target.result;

            if (!database.objectStoreNames.contains(STORE_NAME)) {
                database.createObjectStore(STORE_NAME, {
                    keyPath: "id",
                    autoIncrement: true
                });
            }
        };

        request.onsuccess = function (event) {
            db = event.target.result;
            resolve(db);
        };

        request.onerror = function () {
            reject(request.error);
        };
    });
}

// ========================================
// BACKUP CATEGORY DETECTION (filename se)
// ========================================

function detectCategory(filename) {

    const name = filename.toLowerCase();

    const rules = [
        { id: "shoes", words: ["shoe", "sneaker", "boot", "sandal", "heel", "slipper", "loafer"] },
        { id: "watches", words: ["watch"] },
        { id: "sunglasses", words: ["sunglass", "goggle"] },
        { id: "belts", words: ["belt"] },
        { id: "jeans", words: ["jeans", "denim"] },
        { id: "trousers", words: ["trouser", "pant", "chino"] },
        { id: "jackets", words: ["jacket", "hoodie", "coat", "blazer", "sweater"] },
        { id: "tshirts", words: ["tshirt", "t-shirt", "tee"] },
        { id: "accessories", words: [
            "accessory", "accessories", "bag", "cap", "hat", "jewellery",
            "jewelry", "bracelet", "necklace", "ring", "wallet", "scarf", "chain"
        ] }
    ];

    for (const rule of rules) {
        if (rule.words.some(word => name.includes(word))) {
            return rule.id;
        }
    }

    return "shirts";
}

// ========================================
// SAVE IMAGE TO INDEXEDDB
// ========================================

function saveItem(item) {

    return new Promise((resolve, reject) => {

        const transaction = db.transaction(
            [STORE_NAME],
            "readwrite"
        );

        const store = transaction.objectStore(STORE_NAME);

        const request = store.add(item);

        request.onsuccess = function () {
            resolve(request.result);
        };

        request.onerror = function () {
            reject(request.error);
        };
    });
}

// ========================================
// GET ALL SAVED ITEMS
// ========================================

function getAllItems() {

    return new Promise((resolve, reject) => {

        const transaction = db.transaction(
            [STORE_NAME],
            "readonly"
        );

        const store = transaction.objectStore(STORE_NAME);

        const request = store.getAll();

        request.onsuccess = function () {
            resolve(request.result);
        };

        request.onerror = function () {
            reject(request.error);
        };
    });
}

// ========================================
// UPDATE CATEGORY
// ========================================

function updateItemCategory(id, category) {

    return new Promise((resolve, reject) => {

        const transaction = db.transaction(
            [STORE_NAME],
            "readwrite"
        );

        const store = transaction.objectStore(STORE_NAME);

        const request = store.get(Number(id));

        request.onsuccess = function () {

            const item = request.result;

            if (!item) {
                reject(new Error("Item not found"));
                return;
            }

            item.category = category;

            const updateRequest = store.put(item);

            updateRequest.onsuccess = () => resolve();
            updateRequest.onerror = () => reject(updateRequest.error);
        };

        request.onerror = () => reject(request.error);
    });
}

// ========================================
// UPDATE ITEM NAME
// ========================================

function updateItemName(id, newName) {

    return new Promise((resolve, reject) => {

        const transaction = db.transaction(
            [STORE_NAME],
            "readwrite"
        );

        const store = transaction.objectStore(STORE_NAME);

        const request = store.get(Number(id));

        request.onsuccess = function () {

            const item = request.result;

            if (!item) {
                reject(new Error("Item not found"));
                return;
            }

            item.name = newName;

            const updateRequest = store.put(item);

            updateRequest.onsuccess = () => resolve();
            updateRequest.onerror = () => reject(updateRequest.error);
        };

        request.onerror = () => reject(request.error);
    });
}

// ========================================
// DELETE ITEM
// ========================================

function deleteItem(id) {

    return new Promise((resolve, reject) => {

        const transaction = db.transaction(
            [STORE_NAME],
            "readwrite"
        );

        const store = transaction.objectStore(STORE_NAME);

        const request = store.delete(Number(id));

        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
    });
}

// ========================================
// PURANI CATEGORIES KO NAYE MEIN BADALNA
// ========================================

async function migrateOldCategories() {

    const items = await getAllItems();

    for (const item of items) {
        if (!isValidCategory(item.category)) {
            await updateItemCategory(item.id, normalizeCategory(item.category));
        }
    }
}

// ========================================
// AI: IMAGE HELPERS
// ========================================

function loadImage(url) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("Image load failed"));
        img.src = url;
    });
}

function imageToBase64(img, maxSize) {

    const scale = Math.min(
        1,
        maxSize / Math.max(img.naturalWidth, img.naturalHeight)
    );

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);

    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);

    return canvas.toDataURL("image/jpeg", 0.85).split(",")[1];
}

// Box (0-1000 scale) ke hisaab se image crop karna
function cropItem(img, box) {

    return new Promise(resolve => {

        if (!Array.isArray(box) || box.length !== 4) {
            resolve(null);
            return;
        }

        let [ymin, xmin, ymax, xmax] = box.map(Number);

        if ([ymin, xmin, ymax, xmax].some(n => Number.isNaN(n))) {
            resolve(null);
            return;
        }

        const pad = 20;
        ymin = Math.max(0, ymin - pad);
        xmin = Math.max(0, xmin - pad);
        ymax = Math.min(1000, ymax + pad);
        xmax = Math.min(1000, xmax + pad);

        const sx = Math.round((xmin / 1000) * img.naturalWidth);
        const sy = Math.round((ymin / 1000) * img.naturalHeight);
        const sw = Math.round(((xmax - xmin) / 1000) * img.naturalWidth);
        const sh = Math.round(((ymax - ymin) / 1000) * img.naturalHeight);

        if (sw < 40 || sh < 40) {
            resolve(null);
            return;
        }

        const canvas = document.createElement("canvas");
        canvas.width = sw;
        canvas.height = sh;

        canvas.getContext("2d").drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

        canvas.toBlob(blob => resolve(blob), "image/jpeg", 0.92);
    });
}

// ========================================
// AI: GEMINI SE KAPDE PEHCHANNA
// ========================================

const AI_PROMPT = `You are a fashion wardrobe assistant. Look at this photo and find every separate clothing item or accessory in it. If a person is wearing the clothes, detect the worn items too.

Return ONLY a JSON array. Each element must have exactly these keys:
- "name": short descriptive name including the color, for example "Navy Blue Slim Fit Jeans"
- "category": one of exactly these values: "shirts", "tshirts", "jeans", "trousers", "jackets", "shoes", "watches", "sunglasses", "belts", "accessories"
- "color": main color in one or two words
- "box_2d": [ymin, xmin, ymax, xmax] bounding box of that item, with each number between 0 and 1000

Category rules: hoodies, sweaters, coats and blazers go in "jackets". Formal pants and chinos go in "trousers". Bags, caps, hats, scarves, wallets and jewellery go in "accessories".
If the photo has no clothing or accessories, return [].`;

async function analyzeWithAI(img) {

    const base64 = imageToBase64(img, 1024);

    const response = await fetch(AI_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            contents: [{
                parts: [
                    { text: AI_PROMPT },
                    { inlineData: { mimeType: "image/jpeg", data: base64 } }
                ]
            }],
            generationConfig: { responseMimeType: "application/json" }
        })
    });

    if (!response.ok) {
        throw new Error("AI request failed: " + response.status);
    }

    const data = await response.json();

    const text = (data.candidates?.[0]?.content?.parts || [])
        .map(part => part.text || "")
        .join("");

    const clean = text.replace(/```json|```/g, "").trim();
    const items = JSON.parse(clean || "[]");

    return Array.isArray(items) ? items : [];
}

// ========================================
// EK PHOTO PROCESS KARNA
// Return: { added: number, usedBackup: boolean }
// ========================================

async function processFile(file) {

    const url = URL.createObjectURL(file);

    try {

        let detected = [];
        let img = null;

        const aiReady = AI_URL && !AI_URL.includes("PASTE_YOUR");

        if (aiReady) {
            try {
                img = await loadImage(url);
                detected = await analyzeWithAI(img);
            } catch (error) {
                console.error("AI detection failed:", error);
                detected = [];
            }
        } else {
            console.warn("AI_URL set nahi hai, backup tareeka use ho raha hai.");
        }

        // AI ko kuch nahi mila ya fail hua: purana tareeka
        if (detected.length === 0) {

            await saveItem({
                name: file.name,
                image: file,
                category: detectCategory(file.name),
                color: "",
                createdAt: Date.now()
            });

            return { added: 1, usedBackup: true };
        }

        // Sirf ek item mila: poori photo save karo
        if (detected.length === 1) {

            const one = detected[0];

            await saveItem({
                name: one.name || file.name,
                image: file,
                category: normalizeCategory(one.category),
                color: one.color || "",
                createdAt: Date.now()
            });

            return { added: 1, usedBackup: false };
        }

        // Kai items mile: har ek ko alag crop karke save karo
        let added = 0;

        for (const item of detected) {

            const cropped = await cropItem(img, item.box_2d);

            await saveItem({
                name: item.name || "Clothing item",
                image: cropped || file,
                category: normalizeCategory(item.category),
                color: item.color || "",
                createdAt: Date.now()
            });

            added++;
        }

        return { added: added, usedBackup: false };

    } finally {
        URL.revokeObjectURL(url);
    }
}

// ========================================
// IMAGE UPLOAD BUTTON
// ========================================

uploadBtn.addEventListener("click", function () {
    photoInput.click();
});

// ========================================
// HANDLE MULTIPLE IMAGE UPLOADS
// ========================================

photoInput.addEventListener("change", async function (event) {

    const files = Array.from(event.target.files);

    if (files.length === 0) return;

    const imageFiles = files.filter(file =>
        file.type.startsWith("image/")
    );

    if (imageFiles.length === 0) {
        alert("Please select valid image files.");
        photoInput.value = "";
        return;
    }

    try {

        uploadBtn.disabled = true;

        let totalAdded = 0;
        let backupCount = 0;

        for (let i = 0; i < imageFiles.length; i++) {

            uploadBtn.textContent =
                `AI analyzing ${i + 1}/${imageFiles.length}...`;

            const result = await processFile(imageFiles[i]);

            totalAdded += result.added;

            if (result.usedBackup) backupCount++;
        }

        await renderWardrobe();

        let message = `${totalAdded} item(s) added to your wardrobe!`;

        if (backupCount > 0) {
            message += `\n\n${backupCount} photo(s) AI se detect nahi ho paayi, ` +
                `isliye category file ke naam se set ki gayi hai. ` +
                `Aap category manually badal sakte hain.`;
        }

        alert(message);

    } catch (error) {

        console.error("Upload error:", error);
        alert("Something went wrong while uploading images.");

    } finally {

        uploadBtn.disabled = false;
        uploadBtn.textContent = "+ Upload Clothes";
        photoInput.value = "";
    }
});

// ========================================
// RENDER WARDROBE
// ========================================

async function renderWardrobe() {

    const items = await getAllItems();

    wardrobeSections.innerHTML = "";

    // Category ke hisaab se items group karna
    const grouped = {};

    CATEGORIES.forEach(cat => {
        grouped[cat.id] = [];
    });

    items.forEach(item => {
        const category = normalizeCategory(item.category);
        grouped[category].push(Object.assign({}, item, { category: category }));
    });

    // Sirf wahi sections dikhana jinme items hain
    CATEGORIES.forEach(cat => {

        if (grouped[cat.id].length === 0) return;

        const section = document.createElement("section");
        section.className = "wardrobe-section";
        section.id = "section-" + cat.id;

        section.innerHTML = `
            <p class="small-heading">YOUR COLLECTION</p>
            <h2>${cat.label}</h2>
            <div class="item-grid"></div>
        `;

        const grid = section.querySelector(".item-grid");

        grouped[cat.id].forEach(item => createItemCard(item, grid));

        wardrobeSections.appendChild(section);
    });

    // Agar wardrobe bilkul khaali hai
    if (items.length === 0) {

        const section = document.createElement("section");
        section.className = "wardrobe-section";

        section.innerHTML = `
            <p class="small-heading">YOUR COLLECTION</p>
            <h2>My Wardrobe</h2>
            <div class="item-grid"></div>
        `;

        showEmptyMessage(
            section.querySelector(".item-grid"),
            "No clothes uploaded yet. Tap Upload Clothes to begin."
        );

        wardrobeSections.appendChild(section);
    }

    // Dashboard counts
    const countOf = ids =>
        ids.reduce((sum, id) => sum + grouped[id].length, 0);

    clothingCount.textContent = countOf(CLOTHING_IDS);
    accessoryCount.textContent = countOf(ACCESSORY_IDS);
    shoeCount.textContent = grouped["shoes"].length;
}

// ========================================
// CREATE ITEM CARD
// ========================================

function createItemCard(item, grid) {

    const card = document.createElement("div");
    card.className = "item-card";

    const image = document.createElement("img");

    image.src = URL.createObjectURL(item.image);
    image.alt = item.name;

    const info = document.createElement("div");
    info.className = "item-info";

    const name = document.createElement("p");
    name.className = "item-name";
    name.textContent = item.name;

    const controls = document.createElement("div");
    controls.className = "item-controls";

    // Category dropdown
    const select = document.createElement("select");

    CATEGORIES.forEach(cat => {
        const option = document.createElement("option");
        option.value = cat.id;
        option.textContent = cat.label;
        select.appendChild(option);
    });

    select.value = item.category;

    select.addEventListener("change", async function () {

        try {
            await updateItemCategory(item.id, select.value);
            await renderWardrobe();
        } catch (error) {
            console.error("Category update error:", error);
            alert("Could not update category.");
        }

    });

    // Edit name button
    const editBtn = document.createElement("button");

    editBtn.className = "remove-btn";
    editBtn.textContent = "Edit Name";
    editBtn.style.color = "var(--dark)";
    editBtn.style.borderColor = "var(--border)";

    editBtn.addEventListener("click", async function () {

        const newName = prompt("Enter new name for this item:", item.name);

        // Cancel dabaya ya khaali chhoda
        if (newName === null) return;

        const cleaned = newName.trim();

        if (!cleaned) {
            alert("Name cannot be empty.");
            return;
        }

        try {
            await updateItemName(item.id, cleaned.slice(0, 80));
            await renderWardrobe();
        } catch (error) {
            console.error("Name update error:", error);
            alert("Could not update the name.");
        }

    });

    // Remove button
    const removeBtn = document.createElement("button");

    removeBtn.className = "remove-btn";
    removeBtn.textContent = "Remove";

    removeBtn.addEventListener("click", async function () {

        const confirmDelete = confirm(
            "Are you sure you want to remove this item?"
        );

        if (!confirmDelete) return;

        try {
            await deleteItem(item.id);
            await renderWardrobe();
        } catch (error) {
            console.error("Delete error:", error);
            alert("Could not remove this item.");
        }

    });

    controls.appendChild(select);
    controls.appendChild(editBtn);
    controls.appendChild(removeBtn);

    info.appendChild(name);
    info.appendChild(controls);

    card.appendChild(image);
    card.appendChild(info);

    grid.appendChild(card);
}

// ========================================
// EMPTY SECTION MESSAGE
// ========================================

function showEmptyMessage(grid, message) {

    const empty = document.createElement("p");

    empty.className = "empty-message";
    empty.textContent = message;

    grid.appendChild(empty);
}

// ========================================
// START WEBSITE
// ========================================

async function initMyCloset() {

    try {

        await openDatabase();

        await migrateOldCategories();

        await renderWardrobe();

        console.log("MyCloset is ready!");

    } catch (error) {

        console.error("Database error:", error);

        alert(
            "Could not open wardrobe storage. Please use a modern browser."
        );
    }
}

initMyCloset();
