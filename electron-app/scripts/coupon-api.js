// scripts/coupon-api.js – Coupon CRUD and Send
let coupons = [];
let editingId = null;
let sendCouponId = null;
let allCustomers = [];
let selectedCustomerIds = new Set();

function showToast(msg, type = "success") {
    const toast = document.getElementById("toast");
    if (toast) {
        toast.textContent = msg;
        toast.className = `toast toast-${type}`;
        toast.style.display = "block";
        setTimeout(() => { toast.style.display = "none"; }, 3000);
    } else {
        alert(msg);
    }
}

async function loadCoupons() {
    const loading = document.getElementById("listLoading");
    const table = document.getElementById("couponsTable");
    const body = document.getElementById("couponsBody");
    loading.classList.remove("hidden");
    table.classList.add("hidden");
    try {
        coupons = await window.apiClient.coupons.list();
        body.innerHTML = coupons.map((c) => {
            const expires = c.expires_at ? new Date(c.expires_at).toLocaleDateString() : "—";
            const maxDisc = c.max_discount_amount != null ? `₱${Number(c.max_discount_amount).toLocaleString()}` : "—";
            const val = c.discount_type === "percent" ? `${c.discount_value}%` : `₱${Number(c.discount_value).toLocaleString()}`;
            return `
                <tr class="border-b border-gray-100 hover:bg-gray-50">
                    <td class="px-4 py-3 font-semibold">${escapeHtml(c.code)}</td>
                    <td class="px-4 py-3">${c.discount_type}</td>
                    <td class="px-4 py-3">${val}</td>
                    <td class="px-4 py-3">${c.use_limit ?? "—"}</td>
                    <td class="px-4 py-3">${maxDisc}</td>
                    <td class="px-4 py-3">${expires}</td>
                    <td class="px-4 py-3">${c.times_used ?? 0}</td>
                    <td class="px-4 py-3">
                        <button onclick="openEditModal(${c.id})" class="text-[#165166] hover:underline text-xs mr-2">Edit</button>
                        <button onclick="openSendModal(${c.id})" class="text-[#165166] hover:underline text-xs mr-2">Send</button>
                        <button onclick="deleteCoupon(${c.id}, '${escapeHtml(c.code)}')" class="text-red-600 hover:underline text-xs">Delete</button>
                    </td>
                </tr>`;
        }).join("");
        loading.classList.add("hidden");
        table.classList.remove("hidden");
    } catch (e) {
        loading.classList.add("hidden");
        showToast(e.message || "Failed to load coupons", "error");
    }
}

function escapeHtml(s) {
    if (!s) return "";
    const div = document.createElement("div");
    div.textContent = s;
    return div.innerHTML;
}

function toggleCodeMode(mode) {
    const input = document.getElementById("couponCode");
    const btn = document.getElementById("generateCodeBtn");
    if (mode === "manual") {
        input.disabled = false;
        input.placeholder = "e.g. WELCOMEBACK20";
        input.value = "";
        btn.classList.add("hidden");
    } else {
        input.disabled = false;
        input.placeholder = "Click Generate to create a code";
        btn.classList.remove("hidden");
        if (!input.value) generateRandomCode();
    }
}

function generateRandomCode() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let code = "";
    for (let i = 0; i < 8; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    document.getElementById("couponCode").value = code;
}

function openCreateModal() {
    editingId = null;
    document.getElementById("couponModalTitle").textContent = "Create Coupon";
    document.getElementById("couponCode").value = "";
    document.getElementById("couponCode").disabled = false;
    document.getElementById("codeModeOptions").style.display = "flex";
    document.querySelector('input[name="codeMode"][value="manual"]').checked = true;
    toggleCodeMode("manual");
    document.getElementById("couponDiscountType").value = "percent";
    document.getElementById("couponDiscountValue").value = "";
    document.getElementById("couponUseLimit").value = "";
    document.getElementById("couponMaxDiscount").value = "";
    document.getElementById("couponExpires").value = "";
    document.getElementById("couponModal").classList.remove("hidden");
    document.getElementById("couponModal").classList.add("flex");
}

function openEditModal(id) {
    const c = coupons.find((x) => x.id === id);
    if (!c) return;
    editingId = id;
    document.getElementById("couponModalTitle").textContent = "Edit Coupon";
    document.getElementById("couponCode").value = c.code;
    document.getElementById("couponCode").disabled = true;
    document.getElementById("codeModeOptions").style.display = "none";
    document.getElementById("generateCodeBtn").classList.add("hidden");
    document.getElementById("couponDiscountType").value = c.discount_type;
    document.getElementById("couponDiscountValue").value = c.discount_value;
    document.getElementById("couponUseLimit").value = c.use_limit ?? "";
    document.getElementById("couponMaxDiscount").value = c.max_discount_amount ?? "";
    document.getElementById("couponExpires").value = c.expires_at ? c.expires_at.slice(0, 16) : "";
    document.getElementById("couponModal").classList.remove("hidden");
    document.getElementById("couponModal").classList.add("flex");
}

function closeCouponModal() {
    document.getElementById("couponModal").classList.add("hidden");
    document.getElementById("couponModal").classList.remove("flex");
}

async function saveCoupon() {
    const code = document.getElementById("couponCode").value.trim();
    const discountType = document.getElementById("couponDiscountType").value;
    const discountValue = parseFloat(document.getElementById("couponDiscountValue").value);
    const useLimit = document.getElementById("couponUseLimit").value.trim();
    const maxDiscount = document.getElementById("couponMaxDiscount").value.trim();
    const expires = document.getElementById("couponExpires").value;

    if (!code) {
        showToast("Code is required", "error");
        return;
    }
    if (isNaN(discountValue) || discountValue <= 0) {
        showToast("Valid discount value is required", "error");
        return;
    }

    const data = {
        code,
        discount_type: discountType,
        discount_value: discountValue,
        use_limit: useLimit ? parseInt(useLimit, 10) : null,
        max_discount_amount: maxDiscount ? parseFloat(maxDiscount) : null,
        expires_at: expires ? new Date(expires).toISOString() : null,
    };

    const btn = document.getElementById("couponSaveBtn");
    btn.disabled = true;
    try {
        if (editingId) {
            await window.apiClient.coupons.update(editingId, data);
            showToast("Coupon updated");
        } else {
            await window.apiClient.coupons.create(data);
            showToast("Coupon created");
        }
        closeCouponModal();
        loadCoupons();
    } catch (e) {
        showToast(e.message || "Failed to save", "error");
    } finally {
        btn.disabled = false;
    }
}

async function deleteCoupon(id, code) {
    if (!confirm(`Delete coupon "${code}"?`)) return;
    try {
        await window.apiClient.coupons.remove(id);
        showToast("Coupon deleted");
        loadCoupons();
    } catch (e) {
        showToast(e.message || "Failed to delete", "error");
    }
}

async function openSendModal(id) {
    sendCouponId = id;
    selectedCustomerIds = new Set();
    document.getElementById("sendSearchInput").value = "";
    try {
        allCustomers = await window.apiClient.customers.listAll();
        renderSendCustomerList();
        document.getElementById("sendModal").classList.remove("hidden");
        document.getElementById("sendModal").classList.add("flex");
    } catch (e) {
        showToast(e.message || "Failed to load customers", "error");
    }

    document.getElementById("sendSearchInput").oninput = () => renderSendCustomerList();
}

function renderSendCustomerList() {
    const search = document.getElementById("sendSearchInput").value.toLowerCase();
    const filtered = allCustomers.filter(
        (c) =>
            !search ||
            (c.email && c.email.toLowerCase().includes(search)) ||
            (c.name && c.name.toLowerCase().includes(search))
    );
    const list = document.getElementById("sendCustomerList");
    list.innerHTML = filtered
        .map(
            (c) => {
                const id = c.id ?? c.customer_id;
                const checked = selectedCustomerIds.has(id);
                return `
                <label class="flex items-center gap-2 p-2 hover:bg-gray-50 cursor-pointer rounded">
                    <input type="checkbox" ${checked ? "checked" : ""} onchange="toggleSendCustomer(${id}, this.checked)">
                    <span class="text-sm">${escapeHtml(c.name || c.email || "—")} <span class="text-gray-500">${escapeHtml(c.email || "")}</span></span>
                </label>`;
            }
        )
        .join("");
}

function toggleSendCustomer(id, checked) {
    if (checked) selectedCustomerIds.add(id);
    else selectedCustomerIds.delete(id);
}

function closeSendModal() {
    document.getElementById("sendModal").classList.add("hidden");
    document.getElementById("sendModal").classList.remove("flex");
}

async function confirmSendCoupon() {
    if (!sendCouponId || selectedCustomerIds.size === 0) {
        showToast("Select at least one customer", "error");
        return;
    }
    const btn = document.getElementById("sendBtn");
    btn.disabled = true;
    try {
        const res = await window.apiClient.coupons.send(sendCouponId, {
            customer_ids: Array.from(selectedCustomerIds),
        });
        showToast(`Sent to ${res.sent_count} customer(s)`);
        closeSendModal();
    } catch (e) {
        showToast(e.message || "Failed to send", "error");
    } finally {
        btn.disabled = false;
    }
}

document.addEventListener("DOMContentLoaded", () => {
    loadCoupons();
});
