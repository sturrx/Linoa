/* ==================================
   LINOA - Shalu Hair Salon Directory
   Frontend JSON Integration Script
================================== */

// ----------------------------------
// 0. Image Pool & Constants
// ----------------------------------

const SALON_IMAGES = [
    "https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1521590832167-7bcbfaa6381f?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1633681926022-84c23e8cb2d6?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1595476108010-b4d1f102b1b1?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1562322140-8baeececf3df?auto=format&fit=crop&w=800&q=80"
];

const DAY_LABELS = [
    ["monday", "週一"],
    ["tuesday", "週二"],
    ["wednesday", "週三"],
    ["thursday", "週四"],
    ["friday", "週五"],
    ["saturday", "週六"],
    ["sunday", "週日"]
];

const BOOKING_METHOD_LABELS = {
    phone: "電話預約",
    line_or_phone: "LINE 或電話預約"
};

// State
let allSalons = [];
let filteredSalons = [];
let currentTabMode = "all"; // "all" | "favorites" | ""
let showAllCards = false;
let currentDetailSalon = null;
let favoriteIds = new Set(JSON.parse(localStorage.getItem("linoaFavoriteSalons") || "[]"));
let selectedAreas = new Set();
let selectedServices = new Set();


// ----------------------------------
// 1. Custom Modal & Toast Helpers
// ----------------------------------

const customModal = document.getElementById("customModal");
const customModalText = document.getElementById("customModalText");
const customModalActions = document.getElementById("customModalActions");
const customToast = document.getElementById("customToast");

const areaMultiSelect = document.getElementById("areaMultiSelect");
const areaDropdownToggle = document.getElementById("areaDropdownToggle");
const areaDropdownPanel = document.getElementById("areaDropdownPanel");

const serviceMultiSelect = document.getElementById("serviceMultiSelect");
const serviceDropdownToggle = document.getElementById("serviceDropdownToggle");
const serviceDropdownPanel = document.getElementById("serviceDropdownPanel");

let toastTimer = null;

function showToast(message) {
    customToast.textContent = message;
    customToast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        customToast.classList.remove("show");
    }, 2400);
}

function showConfirmModal(message) {
    return new Promise((resolve) => {
        customModalText.textContent = message;
        customModalActions.innerHTML = `
            <button type="button" class="modal-btn modal-btn-cancel" id="modalCancelBtn">取消</button>
            <button type="button" class="modal-btn modal-btn-confirm" id="modalOkBtn">確定</button>
        `;
        customModal.classList.add("open");
        customModal.setAttribute("aria-hidden", "false");

        const cleanup = (result) => {
            customModal.classList.remove("open");
            customModal.setAttribute("aria-hidden", "true");
            resolve(result);
        };

        document.getElementById("modalOkBtn").addEventListener("click", () => cleanup(true), { once: true });
        document.getElementById("modalCancelBtn").addEventListener("click", () => cleanup(false), { once: true });
    });
}

function closeAllDropdowns() {
    areaDropdownPanel.hidden = true;
    areaDropdownToggle.setAttribute("aria-expanded", "false");
    serviceDropdownPanel.hidden = true;
    serviceDropdownToggle.setAttribute("aria-expanded", "false");
}


// ----------------------------------
// 2. Load salons.json
// ----------------------------------

async function loadSalonsData() {
    const grid = document.getElementById("salonGrid");
    try {
        const response = await fetch("salons.json");
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }
        const data = await response.json();

        allSalons = Array.isArray(data.salons) ? data.salons : [];
        renderMetaInfo(data.meta);
        populateFilterOptions(allSalons);
        applyFilters();
    } catch (error) {
        console.error("無法讀取 salons.json:", error);
        grid.innerHTML = `
            <div class="empty-state" style="grid-column: 1 / -1;">
                <p><strong>無法載入 salons.json</strong></p>
                <p>若您直接雙擊開啟 index.html，瀏覽器可能會封鎖本地 JSON 讀取。<br>
                請使用 VS Code Live Server、<code>python -m http.server</code> 或上傳至伺服器後瀏覽。</p>
            </div>
        `;
    }
}

function renderMetaInfo(meta) {
    if (!meta) return;
    const countEl = document.getElementById("heroSalonCount");
    if (countEl && meta.count) {
        countEl.textContent = meta.count;
    }

    const notesContainer = document.getElementById("metaNotesContainer");
    if (notesContainer && Array.isArray(meta.notes)) {
        const listItems = meta.notes.map((note) => `<li>${escapeHtml(note)}</li>`).join("");
        notesContainer.innerHTML = `
            <ul>${listItems}</ul>
            <div class="notes-meta-footer">
                資料標題：${escapeHtml(meta.title || "")} ｜ 地區：${escapeHtml(meta.area || "")} ｜ 收錄筆數：${meta.count || allSalons.length} 間 ｜ 更新日期：${escapeHtml(meta.updatedAt || "")}
            </div>
        `;
    }
}

function populateFilterOptions(salons) {
    const areaList = document.getElementById("areaCheckboxList");
    const serviceList = document.getElementById("serviceCheckboxList");

    const areas = [...new Set(salons.map((s) => s.area).filter(Boolean))];
    areaList.innerHTML = "";
    areas.forEach((area) => {
        const label = document.createElement("label");
        label.className = "multi-select-option";
        label.innerHTML = `
            <input type="checkbox" value="${escapeHtml(area)}">
            <span>${escapeHtml(area)}</span>
        `;
        areaList.appendChild(label);
    });

    const serviceSet = new Set();
    salons.forEach((s) => {
        if (Array.isArray(s.services)) {
            s.services.forEach((svc) => serviceSet.add(svc));
        }
    });

    serviceList.innerHTML = "";
    [...serviceSet].forEach((svc) => {
        const label = document.createElement("label");
        label.className = "multi-select-option";
        label.innerHTML = `
            <input type="checkbox" value="${escapeHtml(svc)}">
            <span>${escapeHtml(svc)}</span>
        `;
        serviceList.appendChild(label);
    });
}

function updateToggleText(elId, set, defaultLabel) {
    const textEl = document.getElementById(elId);
    if (set.size === 0) {
        textEl.textContent = defaultLabel;
        return;
    }
    const list = [...set];
    textEl.textContent = list.length <= 2 ? list.join("、") : `${list.slice(0, 2).join("、")} +${list.length - 2}`;
}

function updateAreaToggleText() {
    updateToggleText("areaSelectedText", selectedAreas, "全部地區");
}

function updateServiceToggleText() {
    updateToggleText("serviceSelectedText", selectedServices, "全部服務");
}

function syncAreaTabs() {
    document.querySelectorAll("#areaTabs .tab-button").forEach((btn) => {
        const area = btn.dataset.area;
        if (currentTabMode === "favorites") {
            btn.classList.toggle("active", area === "favorites");
        } else if (selectedAreas.size === 0) {
            btn.classList.toggle("active", area === "");
        } else if (selectedAreas.size === 1) {
            btn.classList.toggle("active", selectedAreas.has(area));
        } else {
            btn.classList.remove("active");
        }
    });
}

function syncAreaCheckboxes() {
    document.querySelectorAll('#areaCheckboxList input[type="checkbox"]').forEach((cb) => {
        cb.checked = selectedAreas.has(cb.value);
    });
}


// ----------------------------------
// 3. Helper Formatting Functions
// ----------------------------------

function escapeHtml(str) {
    if (str == null) return "";
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function getSalonImage(index) {
    return SALON_IMAGES[index % SALON_IMAGES.length];
}

function formatPriceText(salon) {
    if (Array.isArray(salon.menus) && salon.menus.length > 0) {
        const minPrice = Math.min(...salon.menus.map((m) => m.price));
        return {
            main: `NT$ ${minPrice.toLocaleString("zh-TW")} 起`,
            sub: "參考公開價目"
        };
    }
    if (salon.priceLevel) {
        return {
            main: "$".repeat(salon.priceLevel),
            sub: "價格等級參考"
        };
    }
    return {
        main: "價格洽詢",
        sub: "以店家公告為準"
    };
}

function formatRating(rating) {
    if (rating && typeof rating.score === "number") {
        const countText = rating.reviewCount ? ` (${rating.reviewCount})` : "";
        return { text: `★ ${rating.score.toFixed(1)}${countText}`, hasRating: true };
    }
    return { text: "尚無公開評分", hasRating: false };
}


// ----------------------------------
// 4. Filtering & Rendering Cards
// ----------------------------------

function applyFilters() {
    const areas = [...selectedAreas];
    const services = [...selectedServices];
    const keyword = document.getElementById("filterKeyword").value.trim().toLowerCase();
    const ratedOnly = document.getElementById("filterRatedOnly").checked;

    filteredSalons = allSalons.filter((salon) => {
        if (currentTabMode === "favorites") {
            if (!favoriteIds.has(salon.id)) return false;
        } else if (areas.length > 0 && !selectedAreas.has(salon.area)) {
            return false;
        }

        if (services.length > 0) {
            if (!Array.isArray(salon.services) || !services.every((svc) => salon.services.includes(svc))) {
                return false;
            }
        }

        if (ratedOnly && !(salon.rating && typeof salon.rating.score === "number")) {
            return false;
        }

        if (keyword) {
            const haystack = [
                salon.name,
                salon.area,
                salon.address,
                salon.description,
                ...(salon.services || []),
                ...(salon.tags || [])
            ].join(" ").toLowerCase();

            if (!haystack.includes(keyword)) return false;
        }

        return true;
    });

    renderSalonCards();
    updateStatusText(areas, services, keyword, ratedOnly);
}

function updateStatusText(areas, services, keyword, ratedOnly) {
    const statusParts = [];
    if (currentTabMode === "favorites") statusParts.push("我的收藏");
    else if (areas.length > 0) statusParts.push(`地區：${areas.join("、")}`);
    if (services.length > 0) statusParts.push(`服務：${services.join("、")}`);
    if (keyword) statusParts.push(`關鍵字：「${keyword}」`);
    if (ratedOnly) statusParts.push("僅顯示有評分");

    const text = statusParts.length > 0
        ? `篩選條件：${statusParts.join(" ／ ")}`
        : "顯示全部沙龍";

    document.getElementById("filterStatusText").textContent = text;
    document.getElementById("searchSummary").textContent = `符合條件的沙龍共有 ${filteredSalons.length} 間`;
}

function renderSalonCards() {
    const grid = document.getElementById("salonGrid");
    const emptyState = document.getElementById("emptyState");
    const countEl = document.getElementById("salonCount");
    const showMoreBtn = document.getElementById("showMoreButton");

    grid.innerHTML = "";
    countEl.textContent = `${filteredSalons.length} Salons`;

    if (filteredSalons.length === 0) {
        emptyState.style.display = "block";
        showMoreBtn.style.display = "none";
        return;
    }

    emptyState.style.display = "none";
    const visibleList = showAllCards ? filteredSalons : filteredSalons.slice(0, 8);

    visibleList.forEach((salon) => {
        const originalIndex = allSalons.findIndex((item) => item.id === salon.id);
        const imageUrl = getSalonImage(originalIndex >= 0 ? originalIndex : 0);
        const isFav = favoriteIds.has(salon.id);
        const ratingInfo = formatRating(salon.rating);
        const priceInfo = formatPriceText(salon);
        const tagsHtml = (salon.tags || []).slice(0, 3)
            .map((tag) => `<span class="card-tag-pill">#${escapeHtml(tag)}</span>`)
            .join("");

        const card = document.createElement("article");
        card.className = "hair-card";
        card.dataset.salonId = salon.id;

        card.innerHTML = `
            <div class="hair-card-title">
                <h3>${escapeHtml(salon.name)}</h3>
                <button type="button" class="favorite ${isFav ? "liked" : ""}" data-fav-id="${escapeHtml(salon.id)}" aria-label="加入收藏">
                    ${isFav ? "♥" : "♡"}
                </button>
            </div>

            <div class="card-meta-row">
                <span class="area-badge">${escapeHtml(salon.area)}</span>
                <span class="rating-badge ${ratingInfo.hasRating ? "" : "no-rating"}">${escapeHtml(ratingInfo.text)}</span>
            </div>

            <img src="${imageUrl}" alt="${escapeHtml(salon.name)}" data-open-detail="${escapeHtml(salon.id)}">

            <p class="card-desc">${escapeHtml(salon.description)}</p>

            <div class="card-tags">${tagsHtml}</div>

            <div class="hair-card-bottom">
                <div class="card-price-info">
                    <strong>${escapeHtml(priceInfo.main)}</strong>
                    <span>${escapeHtml(priceInfo.sub)}</span>
                </div>

                <button type="button" class="booking-button" data-open-detail="${escapeHtml(salon.id)}">
                    查看詳情
                </button>
            </div>
        `;

        grid.appendChild(card);
    });

    if (filteredSalons.length > 8) {
        showMoreBtn.style.display = "inline-block";
        showMoreBtn.textContent = showAllCards ? "收起部分店家" : `顯示更多沙龍（還有 ${filteredSalons.length - 8} 間）`;
    } else {
        showMoreBtn.style.display = "none";
    }
}

function resetAllFilters() {
    document.getElementById("filterKeyword").value = "";
    document.getElementById("filterRatedOnly").checked = false;
    currentTabMode = "all";
    showAllCards = false;

    selectedAreas.clear();
    selectedServices.clear();

    syncAreaCheckboxes();
    document.querySelectorAll('#serviceCheckboxList input[type="checkbox"]').forEach((cb) => {
        cb.checked = false;
    });

    updateAreaToggleText();
    updateServiceToggleText();
    syncAreaTabs();
    applyFilters();
}


// ----------------------------------
// 5. Salon Detail Modal
// ----------------------------------

const detailModal = document.getElementById("salonDetailModal");

function openDetailModal(salonId) {
    const salon = allSalons.find((s) => s.id === salonId);
    if (!salon) return;

    currentDetailSalon = salon;
    const originalIndex = allSalons.findIndex((s) => s.id === salonId);
    const isFav = favoriteIds.has(salon.id);
    const ratingInfo = formatRating(salon.rating);

    document.getElementById("detailImage").src = getSalonImage(originalIndex >= 0 ? originalIndex : 0);
    document.getElementById("detailImage").alt = salon.name;
    document.getElementById("detailArea").textContent = salon.area || "沙鹿區";
    document.getElementById("detailRating").textContent = ratingInfo.text;
    document.getElementById("detailName").textContent = salon.name;
    document.getElementById("detailDescription").textContent = salon.description || "";
    document.getElementById("detailAddress").textContent = salon.address || "未提供";
    document.getElementById("detailPhone").textContent = salon.phone || "未提供";
    document.getElementById("detailPriceLevel").textContent = salon.priceLevel ? "$".repeat(salon.priceLevel) : "未標示";

    const methodKey = salon.booking ? salon.booking.method : "";
    document.getElementById("detailBookingMethod").textContent = BOOKING_METHOD_LABELS[methodKey] || "請洽店家";

    // Favorite button
    const favBtn = document.getElementById("detailFavoriteBtn");
    favBtn.classList.toggle("liked", isFav);
    favBtn.textContent = isFav ? "♥" : "♡";

    // Tags
    document.getElementById("detailTags").innerHTML = (salon.tags || [])
        .map((t) => `<span class="card-tag-pill">#${escapeHtml(t)}</span>`)
        .join("");

    // Services
    document.getElementById("detailServices").innerHTML = (salon.services || [])
        .map((svc) => `<span class="service-pill">${escapeHtml(svc)}</span>`)
        .join("");

    // Menus
    const menusEl = document.getElementById("detailMenus");
    if (Array.isArray(salon.menus) && salon.menus.length > 0) {
        menusEl.innerHTML = salon.menus.map((m) => `
            <div class="menu-list-item">
                <div>
                    <strong>${escapeHtml(m.name)}</strong>
                    ${m.note ? `<small>${escapeHtml(m.note)}</small>` : ""}
                </div>
                <strong>NT$ ${m.price.toLocaleString("zh-TW")}</strong>
            </div>
        `).join("");
    } else {
        menusEl.innerHTML = `<p class="menu-empty-text">目前尚未公開確認價目，建議致電或透過官方連結洽詢。</p>`;
    }

    // Opening Hours
    const hoursNoteEl = document.getElementById("detailHoursNote");
    if (salon.hoursNote) {
        hoursNoteEl.textContent = salon.hoursNote;
        hoursNoteEl.style.display = "block";
    } else {
        hoursNoteEl.style.display = "none";
    }

    const closedDays = Array.isArray(salon.closedDays) ? salon.closedDays : [];
    const hoursObj = salon.openingHours || {};
    document.getElementById("detailHours").innerHTML = DAY_LABELS.map(([key, label]) => {
        const val = hoursObj[key];
        const isClosed = closedDays.includes(key);
        const text = val ? val : (isClosed ? "公休" : "未公開 / 洽詢");
        return `
            <div class="hours-row">
                <span class="hours-day">${label}</span>
                <span class="${!val ? "hours-closed" : ""}">${escapeHtml(text)}</span>
            </div>
        `;
    }).join("");

    // Links
    const linksArr = [];
    if (salon.booking && salon.booking.url) {
        linksArr.push(`<a href="${escapeHtml(salon.booking.url)}" target="_blank" rel="noopener noreferrer" class="detail-link-btn">LINE 預約連結</a>`);
    }
    if (salon.links) {
        if (salon.links.instagram) linksArr.push(`<a href="${escapeHtml(salon.links.instagram)}" target="_blank" rel="noopener noreferrer" class="detail-link-btn">Instagram</a>`);
        if (salon.links.facebook) linksArr.push(`<a href="${escapeHtml(salon.links.facebook)}" target="_blank" rel="noopener noreferrer" class="detail-link-btn">Facebook</a>`);
        if (salon.links.website) linksArr.push(`<a href="${escapeHtml(salon.links.website)}" target="_blank" rel="noopener noreferrer" class="detail-link-btn">官方網頁</a>`);
    }
    document.getElementById("detailLinks").innerHTML = linksArr.join("");

    detailModal.classList.add("open");
    detailModal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
}

function closeDetailModal() {
    detailModal.classList.remove("open");
    detailModal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
}

document.getElementById("closeDetailBtn").addEventListener("click", closeDetailModal);
detailModal.addEventListener("click", (e) => {
    if (e.target === detailModal) closeDetailModal();
});

document.getElementById("detailFavoriteBtn").addEventListener("click", () => {
    if (!currentDetailSalon) return;
    toggleFavorite(currentDetailSalon.id);
    const isFav = favoriteIds.has(currentDetailSalon.id);
    const favBtn = document.getElementById("detailFavoriteBtn");
    favBtn.classList.toggle("liked", isFav);
    favBtn.textContent = isFav ? "♥" : "♡";
});


// ----------------------------------
// 6. Booking Preview Modal (UI Only)
// ----------------------------------

const bookingPreviewModal = document.getElementById("bookingPreviewModal");

document.getElementById("openReservePreviewBtn").addEventListener("click", () => {
    if (!currentDetailSalon) return;

    document.getElementById("bookingSalonName").textContent = currentDetailSalon.name;
    const bookService = document.getElementById("bookService");
    const options = Array.isArray(currentDetailSalon.services) && currentDetailSalon.services.length > 0
        ? currentDetailSalon.services
        : ["美髮服務"];

    bookService.innerHTML = options.map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join("");

    // Default date = tomorrow
    const tomorrow = new Date(Date.now() + 86400000).toISOString().split("T")[0];
    document.getElementById("bookDate").value = tomorrow;

    bookingPreviewModal.classList.add("open");
    bookingPreviewModal.setAttribute("aria-hidden", "false");
});

document.getElementById("cancelBookingModalBtn").addEventListener("click", () => {
    bookingPreviewModal.classList.remove("open");
    bookingPreviewModal.setAttribute("aria-hidden", "true");
});

document.getElementById("bookingPreviewForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const date = document.getElementById("bookDate").value;
    const time = document.getElementById("bookTime").value;
    const svc = document.getElementById("bookService").value;

    bookingPreviewModal.classList.remove("open");
    bookingPreviewModal.setAttribute("aria-hidden", "true");

    // Update mock reservation card in My Page so user can see preview effect
    if (currentDetailSalon) {
        document.getElementById("mockResTitle").textContent = `${currentDetailSalon.name} — ${svc}`;
        document.getElementById("mockResDate").textContent = date.replace(/-/g, "/");
        document.getElementById("mockResTime").textContent = time;
        document.getElementById("mockResArea").textContent = currentDetailSalon.area || "沙鹿區";
    }

    showToast("已送出預約示意（前端展示用，不會實際預約）");
});


// ----------------------------------
// 7. Favorite Toggle
// ----------------------------------

function toggleFavorite(salonId) {
    if (favoriteIds.has(salonId)) {
        favoriteIds.delete(salonId);
        showToast("已取消收藏");
    } else {
        favoriteIds.add(salonId);
        showToast("已加入收藏");
    }
    localStorage.setItem("linoaFavoriteSalons", JSON.stringify([...favoriteIds]));
    applyFilters();
}


// ----------------------------------
// 8. Event Listeners (Search / Tabs / Grid)
// ----------------------------------

document.getElementById("searchButton").addEventListener("click", () => {
    showAllCards = false;
    closeAllDropdowns();
    applyFilters();
    document.getElementById("salons").scrollIntoView({ behavior: "smooth" });
});

document.getElementById("filterKeyword").addEventListener("input", () => {
    showAllCards = false;
    applyFilters();
});

document.getElementById("filterRatedOnly").addEventListener("change", () => {
    showAllCards = false;
    applyFilters();
});

document.getElementById("resetFilterButton").addEventListener("click", resetAllFilters);
document.getElementById("emptyResetButton").addEventListener("click", resetAllFilters);

document.getElementById("areaTabs").addEventListener("click", (e) => {
    const btn = e.target.closest(".tab-button");
    if (!btn) return;

    const area = btn.dataset.area;
    if (area === "favorites") {
        currentTabMode = "favorites";
        selectedAreas.clear();
    } else if (area === "") {
        currentTabMode = "all";
        selectedAreas.clear();
    } else {
        currentTabMode = "all";
        selectedAreas.clear();
        selectedAreas.add(area);
    }

    syncAreaCheckboxes();
    updateAreaToggleText();
    syncAreaTabs();
    showAllCards = false;
    applyFilters();
});

document.getElementById("showMoreButton").addEventListener("click", () => {
    showAllCards = !showAllCards;
    renderSalonCards();
});

document.getElementById("salonGrid").addEventListener("click", (e) => {
    const favBtn = e.target.closest("[data-fav-id]");
    if (favBtn) {
        toggleFavorite(favBtn.dataset.favId);
        return;
    }

    const detailTrigger = e.target.closest("[data-open-detail]");
    if (detailTrigger) {
        openDetailModal(detailTrigger.dataset.openDetail);
    }
});

// Area Multi-select
areaDropdownToggle.addEventListener("click", () => {
    const willOpen = areaDropdownPanel.hidden;
    closeAllDropdowns();
    areaDropdownPanel.hidden = !willOpen;
    areaDropdownToggle.setAttribute("aria-expanded", String(willOpen));
});

document.getElementById("areaCheckboxList").addEventListener("change", (e) => {
    const cb = e.target;
    if (cb.type !== "checkbox") return;

    currentTabMode = "all";
    if (cb.checked) {
        selectedAreas.add(cb.value);
    } else {
        selectedAreas.delete(cb.value);
    }
    updateAreaToggleText();
    syncAreaTabs();
    showAllCards = false;
    applyFilters();
});

document.getElementById("clearAreaBtn").addEventListener("click", () => {
    selectedAreas.clear();
    currentTabMode = "all";
    syncAreaCheckboxes();
    updateAreaToggleText();
    syncAreaTabs();
    showAllCards = false;
    applyFilters();
});

// Service Multi-select
serviceDropdownToggle.addEventListener("click", () => {
    const willOpen = serviceDropdownPanel.hidden;
    closeAllDropdowns();
    serviceDropdownPanel.hidden = !willOpen;
    serviceDropdownToggle.setAttribute("aria-expanded", String(willOpen));
});

document.getElementById("serviceCheckboxList").addEventListener("change", (e) => {
    const cb = e.target;
    if (cb.type !== "checkbox") return;

    if (cb.checked) {
        selectedServices.add(cb.value);
    } else {
        selectedServices.delete(cb.value);
    }
    updateServiceToggleText();
    showAllCards = false;
    applyFilters();
});

document.getElementById("clearServiceBtn").addEventListener("click", () => {
    selectedServices.clear();
    document.querySelectorAll('#serviceCheckboxList input[type="checkbox"]').forEach((cb) => {
        cb.checked = false;
    });
    updateServiceToggleText();
    showAllCards = false;
    applyFilters();
});

// Close dropdowns when clicking outside
document.addEventListener("click", (e) => {
    if (!areaMultiSelect.contains(e.target) && !serviceMultiSelect.contains(e.target)) {
        closeAllDropdowns();
    }
});


// ----------------------------------
// 9. Single-HTML View Switching (Login / My Page UI Only)
// ----------------------------------

const views = {
    main: document.getElementById("mainSiteView"),
    login: document.getElementById("loginView"),
    mypage: document.getElementById("mypageView")
};

let isRegisterMode = false;

function switchView(viewName, sectionId = null) {
    Object.entries(views).forEach(([key, el]) => {
        el.classList.toggle("active", key === viewName);
    });

    if (viewName === "main") {
        if (sectionId) {
            const target = document.getElementById(sectionId);
            if (target) {
                target.scrollIntoView({ behavior: "smooth" });
                return;
            }
        }
        window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
    }
}

document.getElementById("navMypageLink").addEventListener("click", (e) => {
    e.preventDefault();
    switchView("mypage");
});

document.getElementById("heroMypageLink").addEventListener("click", (e) => {
    e.preventDefault();
    switchView("mypage");
});

document.getElementById("sectionMypageButton").addEventListener("click", () => {
    switchView("mypage");
});

document.getElementById("navAuthButton").addEventListener("click", (e) => {
    e.preventDefault();
    switchView("login");
});

document.querySelectorAll("[data-back-home]").forEach((el) => {
    el.addEventListener("click", (e) => {
        e.preventDefault();
        switchView("main", "home");
    });
});

document.querySelectorAll("[data-back-salons]").forEach((el) => {
    el.addEventListener("click", (e) => {
        e.preventDefault();
        switchView("main", "salons");
    });
});

// Mobile Navigation
const menuToggle = document.getElementById("menuToggle");
const navigation = document.querySelector(".navigation");
menuToggle.addEventListener("click", () => navigation.classList.toggle("show"));
document.querySelectorAll(".navigation a").forEach((link) => {
    link.addEventListener("click", () => navigation.classList.remove("show"));
});

// Login UI Only
document.getElementById("toggleRegisterMode").addEventListener("click", () => {
    isRegisterMode = !isRegisterMode;
    document.getElementById("registerNameGroup").style.display = isRegisterMode ? "block" : "none";
    document.getElementById("authHeading").textContent = isRegisterMode ? "註冊新會員" : "會員登入";
    document.getElementById("authSubmitButton").textContent = isRegisterMode ? "完成註冊（介面展示）" : "登入（介面展示）";
    document.getElementById("toggleRegisterMode").textContent = isRegisterMode ? "返回會員登入" : "註冊新會員";
});

document.getElementById("loginForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const email = document.getElementById("email").value.trim();
    const nameInput = document.getElementById("registerName").value.trim();
    const displayName = nameInput || email.split("@")[0] || "Linoa 會員";

    document.getElementById("sidebarName").textContent = displayName;
    document.getElementById("headerUser").textContent = displayName;
    document.getElementById("memberAvatar").textContent = displayName[0].toUpperCase();
    document.getElementById("profileName").value = displayName;
    document.getElementById("profileEmail").value = email;

    switchView("mypage");
    showToast("已進入會員中心（介面展示）");
});

document.getElementById("forgotPassword").addEventListener("click", (e) => {
    e.preventDefault();
    showToast("此為介面展示，不需實際重設密碼。");
});

// My Page UI Only
document.querySelectorAll(".side-menu").forEach((menu) => {
    menu.addEventListener("click", function () {
        if (this.id === "logoutButton") {
            switchView("main", "home");
            return;
        }
        document.querySelectorAll(".side-menu").forEach((item) => item.classList.remove("active"));
        document.querySelectorAll(".content-page").forEach((page) => page.classList.remove("active"));
        this.classList.add("active");
        const target = document.getElementById(this.dataset.page);
        if (target) target.classList.add("active");
    });
});

document.getElementById("profileForm").addEventListener("submit", (e) => {
    e.preventDefault();
    document.getElementById("profileMessage").textContent = "已更新個人資料（介面展示，不會儲存至資料庫）。";
    showToast("個人資料更新示意完成");
});

document.getElementById("cancelReservation").addEventListener("click", async function () {
    const confirmed = await showConfirmModal("確定要取消這筆預約示意嗎？");
    if (!confirmed) return;

    const status = document.getElementById("reservationStatus");
    status.textContent = "已取消";
    status.classList.add("cancelled");
    this.disabled = true;
    this.textContent = "已取消";
    showToast("已取消預約（介面展示）");
});

// Initialize
loadSalonsData();
