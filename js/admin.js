/**
 * Tentify Koraput — Admin Dashboard Logic
 */
(function () {
  "use strict";

  const TOKEN_KEY = "tentify_admin_token";
  const USER_KEY = "tentify_admin_user";
  let adminToken = sessionStorage.getItem(TOKEN_KEY) || "";
  let adminUsername = sessionStorage.getItem(USER_KEY) || "";
  let adminState = {
    tents: [],
    tentInventory: {},
    foodMenu: [],
    bookings: []
  };

  const loginSection = document.getElementById("loginSection");
  const dashboardSection = document.getElementById("dashboardSection");
  const loginForm = document.getElementById("loginForm");
  const adminUsernameInput = document.getElementById("adminUsername");
  const adminPasswordInput = document.getElementById("adminPassword");
  const adminWelcome = document.getElementById("adminWelcome");
  const logoutBtn = document.getElementById("logoutBtn");
  const refreshAdminBtn = document.getElementById("refreshAdminBtn");
  const notifBellBtn = document.getElementById("notifBellBtn");
  const notifCount = document.getElementById("notifCount");
  const enableNotifBtn = document.getElementById("enableNotifBtn");
  const notifPanel = document.getElementById("notifPanel");
  const notifList = document.getElementById("notifList");
  const markReadBtn = document.getElementById("markReadBtn");
  let eventSource = null;

  const tentInventoryList = document.getElementById("tentInventoryList");
  const saveTentsBtn = document.getElementById("saveTentsBtn");

  const menuEditorList = document.getElementById("menuEditorList");
  const addMenuItemBtn = document.getElementById("addMenuItemBtn");
  const saveMenuBtn = document.getElementById("saveMenuBtn");

  const bookingsTableBody = document.getElementById("bookingsTableBody");
  const toastEl = document.getElementById("toast");
  let toastTimer = null;

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 3500);
  }

  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  async function apiFetch(url, options = {}) {
    const res = await fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        "x-admin-token": adminToken,
        ...(options.headers || {})
      }
    });
    const data = await res.json();
    if (!res.ok) {
      if (res.status === 401) {
        signOut();
      }
      throw new Error(data.error || "Request failed");
    }
    return data;
  }

  function showDashboard(show) {
    loginSection.style.display = show ? "none" : "block";
    dashboardSection.style.display = show ? "block" : "none";
    logoutBtn.style.display = show ? "inline-flex" : "none";
    if (notifBellBtn) notifBellBtn.style.display = show ? "inline-flex" : "none";
    if (enableNotifBtn) {
      const canNotify = "Notification" in window && Notification.permission !== "granted";
      enableNotifBtn.style.display = show && canNotify ? "inline-flex" : "none";
    }
    if (adminWelcome) {
      adminWelcome.textContent = show && adminUsername ? `Signed in as ${adminUsername}` : "";
    }
  }

  function signOut() {
    adminToken = "";
    adminUsername = "";
    if (eventSource) {
      eventSource.close();
      eventSource = null;
    }
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
    showDashboard(false);
  }

  function renderNotifications() {
    const unread = (adminState.bookings || []).filter((b) => b.adminRead === false);
    if (notifCount) notifCount.textContent = String(unread.length);
    if (!notifPanel || !notifList) return;

    if (!unread.length) {
      notifPanel.style.display = "none";
      notifList.innerHTML = "";
      return;
    }

    notifPanel.style.display = "block";
    notifList.innerHTML = unread
      .map(
        (b) => `
          <div class="inv-row" style="grid-template-columns: 1fr auto; margin-bottom: 0.5rem;">
            <div>
              <strong>${escapeHTML(b.bookingRef)} — ${escapeHTML(b.guestName)} (${escapeHTML(b.guestPhone)})</strong>
              <div style="font-size: 0.84rem; color: var(--sage-muted);">
                ${escapeHTML(b.campName)} • ${escapeHTML(b.packageLabel)} • ${escapeHTML(b.checkIn)} → ${escapeHTML(b.checkOut)} • ₹${Number(b.total).toLocaleString("en-IN")}
              </div>
            </div>
            <span class="camp-badge">New</span>
          </div>
        `
      )
      .join("");
  }

  function connectAdminEvents() {
    if (!adminToken || eventSource) return;
    eventSource = new EventSource(`/api/admin/events?token=${encodeURIComponent(adminToken)}`);
    eventSource.addEventListener("new_booking", async (e) => {
      try {
        const booking = JSON.parse(e.data);
        showToast(`New Booking ${booking.bookingRef} from ${booking.guestName}!`);
        if ("Notification" in window && Notification.permission === "granted") {
          new Notification(`New Tentify Koraput Booking: ${booking.bookingRef}`, {
            body: `${booking.guestName} (${booking.guestPhone}) • ${booking.campName} • ₹${Number(booking.total).toLocaleString("en-IN")}`
          });
        }
        await loadAdminState();
      } catch {
        // Ignore malformed event
      }
    });
    eventSource.addEventListener("booking_paid", async (e) => {
      try {
        const booking = JSON.parse(e.data);
        showToast(`Advance payment received for ${booking.bookingRef} (${booking.guestName})!`);
        if ("Notification" in window && Notification.permission === "granted") {
          new Notification(`Advance Paid: ${booking.bookingRef}`, {
            body: `${booking.guestName} paid ₹${Number(booking.total).toLocaleString("en-IN")} (${booking.paymentRef || "UPI"})`
          });
        }
        await loadAdminState();
      } catch {
        // Ignore malformed event
      }
    });
    eventSource.onerror = () => {
      if (eventSource) {
        eventSource.close();
        eventSource = null;
      }
    };
  }

  function renderTentInventory() {
    tentInventoryList.innerHTML = adminState.tents
      .map(
        (t) => `
          <div class="inv-row">
            <div>
              <strong>${escapeHTML(t.name)}</strong>
              <div style="font-size:0.8rem; color: var(--sage-muted);">₹${t.price}/- • Booked today: ${t.bookedQty}</div>
            </div>
            <span style="font-size:0.82rem; color: var(--sage-muted);">Total Qty:</span>
            <input
              type="number"
              class="admin-input tent-qty-input"
              data-tent-id="${escapeHTML(t.id)}"
              min="0"
              max="100"
              value="${Number(adminState.tentInventory[t.id] ?? t.totalQty)}"
            />
          </div>
        `
      )
      .join("");
  }

  function renderMenuEditor() {
    if (!adminState.foodMenu.length) {
      menuEditorList.innerHTML = `<p class="admin-sub">No dishes yet. Click "+ Add Dish" to add one.</p>`;
      return;
    }

    menuEditorList.innerHTML = adminState.foodMenu
      .map(
        (item, idx) => `
          <div class="menu-edit-row" data-index="${idx}">
            <input type="text" class="admin-input menu-meal" placeholder="Meal (e.g. Dinner)" value="${escapeHTML(item.mealType)}" />
            <input type="text" class="admin-input menu-name" placeholder="Dish name" value="${escapeHTML(item.name)}" />
            <input type="text" class="admin-input menu-note" placeholder="Price / note" value="${escapeHTML(item.priceNote || "")}" />
            <label style="display:flex;align-items:center;gap:0.35rem;font-size:0.82rem;cursor:pointer;">
              <input type="checkbox" class="menu-avail" ${item.available !== false ? "checked" : ""} />
              Active
            </label>
            <button type="button" class="btn btn-secondary btn-sm remove-menu-btn" data-index="${idx}">✕</button>
          </div>
        `
      )
      .join("");
  }

  function collectMenuFromDOM() {
    const rows = menuEditorList.querySelectorAll(".menu-edit-row");
    return Array.from(rows).map((row, idx) => ({
      id: adminState.foodMenu[idx]?.id || `menu-${Date.now()}-${idx}`,
      mealType: row.querySelector(".menu-meal").value.trim() || "Meal",
      name: row.querySelector(".menu-name").value.trim(),
      priceNote: row.querySelector(".menu-note").value.trim(),
      available: row.querySelector(".menu-avail").checked
    }));
  }

  function renderBookings() {
    if (!adminState.bookings.length) {
      bookingsTableBody.innerHTML = `<tr><td colspan="8" style="color: var(--sage-muted);">No bookings yet.</td></tr>`;
      return;
    }

    bookingsTableBody.innerHTML = adminState.bookings
      .map((b) => {
        const isCancelled = b.status === "cancelled";
        const isConfirmed = b.status === "confirmed";
        const isWaiting = b.status === "waiting_approval";
        const statusLabel = isConfirmed
          ? "Confirmed"
          : isCancelled
            ? "Cancelled"
            : "Waiting Approval";
        const statusClass = isConfirmed ? "confirmed" : "cancelled";
        const nextStatus = isConfirmed ? "cancelled" : "confirmed";
        const actionLabel = isConfirmed ? "Cancel" : isWaiting ? "Approve & Confirm" : "Confirm";
        return `
          <tr>
            <td><strong>${escapeHTML(b.bookingRef)}</strong></td>
            <td>
              <div>${escapeHTML(b.guestName)}</div>
              <small style="color: var(--sage-muted);">${escapeHTML(b.guestPhone)}</small>
            </td>
            <td>${escapeHTML(b.campName)}</td>
            <td>${escapeHTML(b.checkIn)} → ${escapeHTML(b.checkOut)}</td>
            <td>${escapeHTML(b.packageLabel)} (${b.guests}p)</td>
            <td>₹${Number(b.total).toLocaleString("en-IN")}</td>
            <td><span class="status-pill status-${statusClass}">${statusLabel}</span></td>
            <td>
              <button
                type="button"
                class="btn btn-secondary btn-sm toggle-booking-btn"
                data-booking-id="${escapeHTML(b.id)}"
                data-next-status="${nextStatus}"
              >
                ${actionLabel}
              </button>
            </td>
          </tr>
        `;
      })
      .join("");
  }

  async function loadAdminState() {
    try {
      const data = await apiFetch("/api/admin/state");
      adminState = data;
      showDashboard(true);
      connectAdminEvents();
      renderNotifications();
      renderTentInventory();
      renderMenuEditor();
      renderBookings();
    } catch (err) {
      showToast(err.message);
    }
  }

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: adminUsernameInput.value.trim(),
          password: adminPasswordInput.value
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Login failed");
      adminToken = data.token;
      adminUsername = data.username || adminUsernameInput.value.trim();
      sessionStorage.setItem(TOKEN_KEY, adminToken);
      sessionStorage.setItem(USER_KEY, adminUsername);
      adminPasswordInput.value = "";
      await loadAdminState();
      showToast(`Signed in as ${adminUsername}.`);
    } catch (err) {
      showToast(err.message);
    }
  });

  logoutBtn.addEventListener("click", signOut);
  refreshAdminBtn.addEventListener("click", loadAdminState);

  if (enableNotifBtn) {
    enableNotifBtn.addEventListener("click", async () => {
      if (!("Notification" in window)) return;
      const perm = await Notification.requestPermission();
      if (perm === "granted") {
        enableNotifBtn.style.display = "none";
        showToast("Desktop notifications enabled for new bookings!");
      }
    });
  }

  if (notifBellBtn) {
    notifBellBtn.addEventListener("click", () => {
      if (notifPanel && notifPanel.style.display !== "none") {
        notifPanel.scrollIntoView({ behavior: "smooth" });
      } else {
        showToast("No unread booking alerts.");
      }
    });
  }

  if (markReadBtn) {
    markReadBtn.addEventListener("click", async () => {
      try {
        await apiFetch("/api/admin/notifications/read", { method: "POST" });
        await loadAdminState();
        showToast("All notifications marked as read.");
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  saveTentsBtn.addEventListener("click", async () => {
    const inputs = tentInventoryList.querySelectorAll(".tent-qty-input");
    const tentInventory = {};
    inputs.forEach((inp) => {
      tentInventory[inp.dataset.tentId] = Math.max(0, Number(inp.value) || 0);
    });
    try {
      await apiFetch("/api/admin/tents", {
        method: "PUT",
        body: JSON.stringify({ tentInventory })
      });
      await loadAdminState();
      showToast("Tent quantities updated!");
    } catch (err) {
      showToast(err.message);
    }
  });

  addMenuItemBtn.addEventListener("click", () => {
    adminState.foodMenu = collectMenuFromDOM();
    adminState.foodMenu.push({
      id: `menu-${Date.now()}`,
      mealType: "Dinner",
      name: "",
      priceNote: "Included in Combo (₹1,099/person)",
      available: true
    });
    renderMenuEditor();
  });

  menuEditorList.addEventListener("click", (e) => {
    const removeBtn = e.target.closest(".remove-menu-btn");
    if (!removeBtn) return;
    adminState.foodMenu = collectMenuFromDOM();
    adminState.foodMenu.splice(Number(removeBtn.dataset.index), 1);
    renderMenuEditor();
  });

  saveMenuBtn.addEventListener("click", async () => {
    const foodMenu = collectMenuFromDOM().filter((item) => item.name.length > 0);
    try {
      await apiFetch("/api/admin/menu", {
        method: "PUT",
        body: JSON.stringify({ foodMenu })
      });
      await loadAdminState();
      showToast("Food menu updated!");
    } catch (err) {
      showToast(err.message);
    }
  });

  bookingsTableBody.addEventListener("click", async (e) => {
    const btn = e.target.closest(".toggle-booking-btn");
    if (!btn) return;
    const bookingId = btn.dataset.bookingId;
    const status = btn.dataset.nextStatus;
    try {
      await apiFetch(`/api/admin/bookings/${encodeURIComponent(bookingId)}`, {
        method: "PATCH",
        body: JSON.stringify({ status })
      });
      await loadAdminState();
      showToast(`Booking marked as ${status}.`);
    } catch (err) {
      showToast(err.message);
    }
  });

  if (adminToken) {
    loadAdminState();
  }
})();
