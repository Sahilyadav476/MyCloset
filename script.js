
// ========================================
// MYCLOSET - DIGITAL WARDROBE
// ========================================

const uploadBtn = document.getElementById("uploadBtn");
const photoInput = document.getElementById("photoInput");

const clothingGrid = document.getElementById("clothingGrid");
const accessoryGrid = document.getElementById("accessoryGrid");
const shoeGrid = document.getElementById("shoeGrid");

const clothingCount = document.getElementById("clothingCount");
const accessoryCount = document.getElementById("accessoryCount");
const shoeCount = document.getElementById("shoeCount");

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
// CATEGORY DETECTION
// ========================================

function detectCategory(filename) {

    const name = filename.toLowerCase();

    const shoeWords = [
        "shoe", "shoes", "sneaker", "sneakers",
        "boot", "boots", "sandal", "sandals",
        "heel", "heels", "slipper", "slippers"
    ];

    const accessoryWords = [
        "accessory", "accessories", "watch",
        "belt", "bag", "bags", "cap", "hat",
        "sunglass", "sunglasses", "jewellery",
        "jewelry", "bracelet", "necklace",
        "ring", "wallet", "scarf", "chain"
    ];

    if (shoeWords.some(word => name.includes(word))) {
        return "shoes";
    }

    if (accessoryWords.some(word => name.includes(word))) {
        return "accessories";
    }

    return "clothing";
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
        uploadBtn.textContent = "Uploading...";

        for (const file of imageFiles) {

            const category = detectCategory(file.name);

            await saveItem({
                name: file.name,
                image: file,
                category: category,
                createdAt: Date.now()
            });
        }

        await renderWardrobe();

        alert(`${imageFiles.length} image(s) uploaded successfully!`);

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

    // Clear previous content
    clothingGrid.innerHTML = "";
    accessoryGrid.innerHTML = "";
    shoeGrid.innerHTML = "";

    let clothingTotal = 0;
    let accessoryTotal = 0;
    let shoeTotal = 0;

    items.forEach(item => {

        if (item.category === "clothing") {
            clothingTotal++;
            createItemCard(item, clothingGrid);
        }

        else if (item.category === "accessories") {
            accessoryTotal++;
            createItemCard(item, accessoryGrid);
        }

        else if (item.category === "shoes") {
            shoeTotal++;
            createItemCard(item, shoeGrid);
        }

    });

    // Update dashboard counts
    clothingCount.textContent = clothingTotal;
    accessoryCount.textContent = accessoryTotal;
    shoeCount.textContent = shoeTotal;

    // Show empty messages
    if (clothingTotal === 0) {
        showEmptyMessage(clothingGrid, "No clothing uploaded yet.");
    }

    if (accessoryTotal === 0) {
        showEmptyMessage(accessoryGrid, "No accessories uploaded yet.");
    }

    if (shoeTotal === 0) {
        showEmptyMessage(shoeGrid, "No shoes uploaded yet.");
    }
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

    select.innerHTML = `
        <option value="clothing">Clothing</option>
        <option value="accessories">Accessories</option>
        <option value="shoes">Shoes</option>
    `;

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
