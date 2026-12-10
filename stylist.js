// ========================================
// ASK MYCLOSET AI - PERSONAL STYLIST
// (script.js ke functions yahan use hote hain)
// ========================================

const stylistInput = document.getElementById("stylistInput");
const stylistBtn = document.getElementById("stylistBtn");
const stylistResults = document.getElementById("stylistResults");

const savedOutfitsBox = document.getElementById("savedOutfits");
const outfitCountEl = document.getElementById("outfitCount");

const SAVED_KEY = "mycloset_saved_outfits";

// Saved outfits ki list grid ki tarah dikhane ke liye
savedOutfitsBox.style.display = "grid";
savedOutfitsBox.style.gap = "20px";
savedOutfitsBox.style.marginTop = "25px";

// ========================================
// SAVED OUTFITS: STORAGE
// ========================================

function readSavedOutfits() {
    try {
        const raw = localStorage.getItem(SAVED_KEY);
        const list = raw ? JSON.parse(raw) : [];
        return Array.isArray(list) ? list : [];
    } catch (error) {
        return [];
    }
}

function writeSavedOutfits(list) {
    try {
        localStorage.setItem(SAVED_KEY, JSON.stringify(list));
        return true;
    } catch (error) {
        console.error("Could not save outfits:", error);
        return false;
    }
}

// Database ready hone ka intezaar
function waitForDb() {
    return new Promise(resolve => {
        const timer = setInterval(() => {
            if (typeof db !== "undefined" && db) {
                clearInterval(timer);
                resolve();
            }
        }, 100);
    });
}

// ========================================
// HELPERS
// ========================================

function showStylistNote(message) {

    stylistResults.innerHTML = "";

    const note = document.createElement("p");
    note.className = "stylist-note";
    note.textContent = message;

    stylistResults.appendChild(note);
}

function getCategoryLabel(id) {
    const found = CATEGORIES.find(cat => cat.id === id);
    return found ? found.label : "Item";
}

// Ek outfit ka card banana (AI results aur saved list dono ke liye)
function buildOutfitCard(title, why, chosen, buttonLabel, onButtonClick) {

    const card = document.createElement("div");
    card.className = "outfit-card";

    const heading = document.createElement("h3");
    heading.textContent = title;
    card.appendChild(heading);

    const grid = document.createElement("div");
    grid.className = "outfit-items";

    chosen.forEach(item => {

        const box = document.createElement("div");
        box.className = "outfit-item";

        const img = document.createElement("img");
        img.src = URL.createObjectURL(item.image);
        img.alt = item.name;

        const label = document.createElement("span");
        label.className = "outfit-item-label";
        label.textContent = getCategoryLabel(normalizeCategory(item.category));

        const name = document.createElement("span");
        name.className = "outfit-item-name";
        name.textContent = item.name;

        box.appendChild(img);
        box.appendChild(label);
        box.appendChild(name);
        grid.appendChild(box);
    });

    card.appendChild(grid);

    const text = document.createElement("p");
    text.className = "outfit-why";
    text.textContent = why || "";
    card.appendChild(text);

    const button = document.createElement("button");
    button.className = "chip";
    button.style.marginTop = "14px";
    button.textContent = buttonLabel;

    button.addEventListener("click", function () {
        onButtonClick(button);
    });

    card.appendChild(button);

    return card;
}

// ========================================
// SAVE / SHOW SAVED OUTFITS
// ========================================

function saveOutfit(title, why, chosen) {

    const list = readSavedOutfits();

    const ids = chosen.map(item => item.id);
    const key = ids.slice().sort().join(",");

    const alreadySaved = list.some(outfit =>
        (outfit.itemIds || []).slice().sort().join(",") === key
    );

    if (alreadySaved) {
        alert("Ye outfit pehle se saved hai.");
        return false;
    }

    list.unshift({
        id: Date.now(),
        title: title,
        why: why,
        itemIds: ids
    });

    const ok = writeSavedOutfits(list.slice(0, 30));

    if (!ok) {
        alert("Outfit save nahi ho paaya.");
        return false;
    }

    renderSavedOutfits();
    return true;
}

async function renderSavedOutfits() {

    const items = await getAllItems();

    const list = readSavedOutfits();

    // Wo outfits hata do jinke saare kapde delete ho chuke hain
    const valid = list.filter(outfit =>
        (outfit.itemIds || []).some(id =>
            items.some(item => item.id === Number(id))
        )
    );

    if (valid.length !== list.length) {
        writeSavedOutfits(valid);
    }

    savedOutfitsBox.innerHTML = "";
    outfitCountEl.textContent = valid.length;

    if (valid.length === 0) {
        const note = document.createElement("p");
        note.className = "stylist-note";
        note.textContent =
            "Abhi koi outfit saved nahi hai. Ask MyCloset AI se outfit banwao " +
            "aur pasand aaye to Save Outfit dabao.";
        savedOutfitsBox.appendChild(note);
        return;
    }

    valid.forEach(outfit => {

        const chosen = (outfit.itemIds || [])
            .map(id => items.find(item => item.id === Number(id)))
            .filter(Boolean);

        const card = buildOutfitCard(
            outfit.title || "Saved Outfit",
            outfit.why,
            chosen,
            "Remove",
            function () {

                if (!confirm("Remove this saved outfit?")) return;

                const remaining = readSavedOutfits()
                    .filter(o => o.id !== outfit.id);

                writeSavedOutfits(remaining);
                renderSavedOutfits();
            }
        );

        savedOutfitsBox.appendChild(card);
    });
}

// ========================================
// ASK AI FOR OUTFITS
// ========================================

async function askStylist(request) {

    request = request.trim();

    if (!request) {
        alert("Please type an occasion first, jaise: Suggest an outfit for college.");
        return;
    }

    if (!AI_URL || AI_URL.includes("PASTE_YOUR")) {
        alert("AI link set nahi hai. script.js mein AI_URL check karo.");
        return;
    }

    stylistBtn.disabled = true;
    stylistBtn.textContent = "Styling...";
    showStylistNote("MyCloset AI is styling your outfit...");

    try {

        const items = await getAllItems();

        if (items.length < 2) {
            showStylistNote(
                "Pehle apni wardrobe mein kuch kapde upload karo, " +
                "phir main outfit bana paunga."
            );
            return;
        }

        // AI ko sirf text list bhejenge (photos nahi), taaki jaldi jawab aaye
        const wardrobeList = items.map(item => ({
            id: item.id,
            category: normalizeCategory(item.category),
            name: item.name,
            color: item.color || ""
        }));

        const prompt = `You are MyCloset AI, a friendly personal fashion stylist.

The person asks: "${request}"

Here is their wardrobe (JSON list):
${JSON.stringify(wardrobeList)}

Rules:
- Use ONLY items from this list, referring to them by their "id". Never invent items.
- Create 2 different complete outfit options.
- A complete outfit has: a top (shirts or tshirts, with jackets as an optional layer), a bottom (jeans or trousers), shoes, and matching accessories (watches, sunglasses, belts, accessories) when available.
- Consider color coordination, clothing type and the occasion.
- If something important is missing (for example no shoes), still make the best possible outfit and mention what is missing in "note".
- Keep each "why" to 2 short, simple sentences.

Return ONLY JSON in exactly this format:
{"note": "", "outfits": [{"title": "", "item_ids": [1, 2, 3], "why": ""}]}`;

        const response = await fetch(AI_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                contents: [{ parts: [{ text: prompt }] }],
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
        const result = JSON.parse(clean);

        renderOutfits(result, items);

    } catch (error) {

        console.error("Stylist error:", error);

        showStylistNote(
            "Kuch gadbad ho gayi. Thodi der baad dobara try karo."
        );

    } finally {

        stylistBtn.disabled = false;
        stylistBtn.textContent = "Ask AI";
    }
}

function renderOutfits(result, items) {

    stylistResults.innerHTML = "";

    if (result.note) {
        const note = document.createElement("p");
        note.className = "stylist-note";
        note.textContent = result.note;
        stylistResults.appendChild(note);
    }

    const outfits = Array.isArray(result.outfits) ? result.outfits : [];
    let shown = 0;

    outfits.forEach((outfit, index) => {

        // Sirf wahi items lena jo sach mein wardrobe mein hain
        const chosen = (outfit.item_ids || [])
            .map(id => items.find(item => item.id === Number(id)))
            .filter(Boolean);

        if (chosen.length === 0) return;

        const title = outfit.title || "Outfit " + (index + 1);

        const card = buildOutfitCard(
            title,
            outfit.why,
            chosen,
            "♡ Save Outfit",
            function (button) {

                const saved = saveOutfit(title, outfit.why || "", chosen);

                if (saved) {
                    button.textContent = "Saved ✓";
                    button.disabled = true;
                    button.style.opacity = "0.6";
                }
            }
        );

        stylistResults.appendChild(card);
        shown++;
    });

    if (shown === 0) {
        showStylistNote(
            "Is occasion ke liye abhi wardrobe se outfit nahi ban paaya. " +
            "Aur kapde upload karke try karo."
        );
    }
}

// ========================================
// BUTTONS AND START
// ========================================

// Occasion wale buttons
document.querySelectorAll(".stylist-chips .chip").forEach(chip => {
    chip.addEventListener("click", function () {
        stylistInput.value = chip.dataset.prompt;
        askStylist(chip.dataset.prompt);
    });
});

// "Ask AI" button
stylistBtn.addEventListener("click", function () {
    askStylist(stylistInput.value);
});

// Enter dabane par bhi chale
stylistInput.addEventListener("keydown", function (event) {
    if (event.key === "Enter") {
        askStylist(stylistInput.value);
    }
});

// Page khulte hi saved outfits dikhana
waitForDb().then(renderSavedOutfits);
