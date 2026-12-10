/**
 * Tentify Koraput — Interactive UI & Booking Estimator
 * Consumes window.TENTIFY_DATA from js/data.js
 */
(function () {
  "use strict";

  const DATA = window.TENTIFY_DATA;
  if (!DATA) {
    console.error("Tentify Koraput: window.TENTIFY_DATA is missing.");
    return;
  }

  const BOOKING_CONFIG = {
    // Get a free access key at https://web3forms.com/ (enter your admin email)
    web3formsAccessKey: "YOUR_WEB3FORMS_ACCESS_KEY",
    // Primary Tentify Koraput WhatsApp / Contact number (from rate card)
    adminWhatsAppNumber: "916372770194",
    localStorageKey: "tentify_koraput_bookings"
  };

  const state = {
    selectedCampId: DATA.camps[0]?.id || "deomali",
    bookingMode: "tent", // "tent" | "combo"
    selectedTierId: DATA.tentTiers[0]?.id || "tent-2",
    availableTents: DATA.tentTiers.map((t) => ({ ...t, availableQty: 1 })),
    foodMenu: [],
    selectedAddons: new Set(),
    chairQty: 2,
    toastTimer: null
  };

  // DOM References
  const navbar = document.getElementById("navbar");
  const navToggle = document.getElementById("navToggle");
  const navLinks = document.getElementById("navLinks");
  const pageBg = document.getElementById("pageBg");
  const heroBg = document.getElementById("heroBg");
  const activePlacePill = document.getElementById("activePlacePill");

  const campsGrid = document.getElementById("campsGrid");
  const ratesGrid = document.getElementById("ratesGrid");
  const foodMenuList = document.getElementById("foodMenuList");
  const contactCards = document.getElementById("contactCards");
  const footerContacts = document.getElementById("footerContacts");

  const bookingForm = document.getElementById("bookingForm");
  const bookingCamp = document.getElementById("bookingCamp");
  const checkInInput = document.getElementById("checkIn");
  const checkOutInput = document.getElementById("checkOut");
  const guestCountInput = document.getElementById("guestCount");
  const bookingModeSelect = document.getElementById("bookingMode");
  const tentTierGroup = document.getElementById("tentTierGroup");
  const tentDateLabel = document.getElementById("tentDateLabel");
  const refreshTentsBtn = document.getElementById("refreshTentsBtn");
  const tierOptionsContainer = document.getElementById("tierOptions");
  const addonListContainer = document.getElementById("addonList");
  const summaryRows = document.getElementById("summaryRows");
  const summaryTotal = document.getElementById("summaryTotal");

  const campModal = document.getElementById("campModal");
  const modalClose = document.getElementById("modalClose");
  const modalHeader = document.getElementById("modalHeader");
  const modalBody = document.getElementById("modalBody");
  const toastEl = document.getElementById("toast");

  function formatINR(amount) {
    return "₹" + Math.round(amount).toLocaleString("en-IN");
  }

  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add("show");
    if (state.toastTimer) {
      clearTimeout(state.toastTimer);
    }
    state.toastTimer = setTimeout(() => {
      toastEl.classList.remove("show");
    }, 4000);
  }

  /* ---------- Dynamic Place Background ---------- */
  function setActiveCamp(campId, notify = false) {
    const camp = DATA.camps.find((c) => c.id === campId) || DATA.camps[0];
    if (!camp) return;

    state.selectedCampId = camp.id;

    if (pageBg) {
      pageBg.style.backgroundImage = `url('${camp.image}')`;
    }
    if (heroBg) {
      heroBg.style.backgroundImage = `url('${camp.image}')`;
    }
    if (activePlacePill) {
      activePlacePill.textContent = `Viewing: ${camp.location} • Store: ${DATA.storeLocation}`;
    }
    if (bookingCamp && bookingCamp.value !== camp.id) {
      bookingCamp.value = camp.id;
    }

    renderCamps();
    updateBookingSummary();

    if (notify) {
      showToast(`Background updated to ${camp.name} (${camp.location})`);
    }
  }

  /* ---------- Navbar & Mobile Menu ---------- */
  function initNavbar() {
    const onScroll = () => {
      if (window.scrollY > 24) {
        navbar.classList.add("scrolled");
      } else {
        navbar.classList.remove("scrolled");
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    if (navToggle && navLinks) {
      navToggle.addEventListener("click", () => {
        const isOpen = navLinks.classList.toggle("open");
        navToggle.setAttribute("aria-expanded", String(isOpen));
      });

      navLinks.addEventListener("click", (e) => {
        if (e.target.tagName === "A") {
          navLinks.classList.remove("open");
          navToggle.setAttribute("aria-expanded", "false");
        }
      });
    }
  }

  /* ---------- Campsites Rendering ---------- */
  function renderCamps() {
    if (!campsGrid) return;

    campsGrid.innerHTML = DATA.camps
      .map((camp) => {
        const isSelected = camp.id === state.selectedCampId;
        return `
          <article class="camp-card ${isSelected ? "selected" : ""}" data-camp-id="${escapeHTML(camp.id)}">
            <div class="camp-card-art" style="background-image: url('${escapeHTML(camp.image)}');">
              <div class="camp-card-art-top">
                <span class="camp-badge">${isSelected ? "Active Background" : escapeHTML(camp.badge)}</span>
              </div>
              <span class="camp-meta" style="position: relative; z-index: 1; color: var(--off-white); font-weight: 600;">
                ${escapeHTML(camp.location)}
              </span>
            </div>

            <div class="camp-card-body">
              <h3 class="camp-title">${escapeHTML(camp.name)}</h3>
              <p class="camp-tagline">${escapeHTML(camp.tagline)}</p>

              <div class="camp-footer">
                <div class="camp-price">
                  ${formatINR(camp.pricePerNight)} <span>/ 2-person tent</span>
                </div>
                <div class="camp-actions">
                  <button type="button" class="btn btn-secondary btn-sm select-bg-btn" data-camp-id="${escapeHTML(camp.id)}">
                    ${isSelected ? "Selected" : "Preview Place"}
                  </button>
                  <button type="button" class="btn btn-primary btn-sm book-camp-btn" data-camp-id="${escapeHTML(camp.id)}">
                    Book
                  </button>
                </div>
              </div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function initCampInteractions() {
    if (!campsGrid) return;

    campsGrid.addEventListener("click", (e) => {
      const bookBtn = e.target.closest(".book-camp-btn");
      if (bookBtn) {
        e.stopPropagation();
        const campId = bookBtn.dataset.campId;
        setActiveCamp(campId, false);
        document.getElementById("book")?.scrollIntoView({ behavior: "smooth" });
        return;
      }

      const card = e.target.closest(".camp-card");
      if (card && card.dataset.campId) {
        setActiveCamp(card.dataset.campId, true);
      }
    });
  }

  /* ---------- Official Rate Card ---------- */
  function renderRates() {
    if (!ratesGrid) return;

    const tentRows = DATA.tentTiers
      .map(
        (t) => `
          <li class="rate-row">
            <span>${escapeHTML(t.name)}</span>
            <strong>${formatINR(t.price)}/-</strong>
          </li>
        `
      )
      .join("");

    const addonRows = DATA.addons
      .map(
        (a) => `
          <li class="rate-row">
            <span>${escapeHTML(a.name)}</span>
            <strong>${formatINR(a.price)}/- ${a.unit !== "flat" ? `<small style="color:var(--sage-muted);font-weight:400;">(${escapeHTML(a.unit)})</small>` : ""}</strong>
          </li>
        `
      )
      .join("");

    ratesGrid.innerHTML = `
      <div class="rate-card">
        <h3>Tent Rentals</h3>
        <ul class="rate-list">${tentRows}</ul>
      </div>

      <div class="rate-card">
        <h3>Camping Add-ons</h3>
        <ul class="rate-list">${addonRows}</ul>
      </div>

      <div class="combo-banner">
        <div>
          <h3>${escapeHTML(DATA.comboOffer.name)} — ${formatINR(DATA.comboOffer.pricePerPerson)}/- per person</h3>
          <p>${escapeHTML(DATA.comboOffer.description)}</p>
        </div>
        <button type="button" class="btn btn-primary" id="selectComboBtn">
          Choose Combo Offer
        </button>
      </div>
    `;

    const selectComboBtn = document.getElementById("selectComboBtn");
    if (selectComboBtn) {
      selectComboBtn.addEventListener("click", () => {
        state.bookingMode = "combo";
        if (bookingModeSelect) bookingModeSelect.value = "combo";
        if (guestCountInput && Number(guestCountInput.value) < DATA.comboOffer.minPersons) {
          guestCountInput.value = String(DATA.comboOffer.minPersons);
        }
        toggleBookingModeUI();
        updateBookingSummary();
        document.getElementById("book")?.scrollIntoView({ behavior: "smooth" });
        showToast("Combo Offer selected (Min 6 persons, ₹1,099/person with Food & Stay).");
      });
    }
  }

  /* ---------- Store Location & Contact ---------- */
  function renderContacts() {
    const phoneLinks = DATA.contacts
      .map(
        (num) =>
          `<li><a href="tel:+91${escapeHTML(num)}">+91 ${escapeHTML(num)}</a></li>`
      )
      .join("");

    if (contactCards) {
      contactCards.innerHTML = `
        <div class="contact-card">
          <h3>Store Location</h3>
          <p>${escapeHTML(DATA.storeLocation)}</p>
        </div>
        <div class="contact-card">
          <h3>Camping Locations</h3>
          <p>${DATA.camps.map((c) => escapeHTML(c.name)).join(", ")}</p>
        </div>
        <div class="contact-card">
          <h3>Contact Numbers</h3>
          <ul class="contact-phones">${phoneLinks}</ul>
        </div>
      `;
    }

    if (footerContacts) {
      footerContacts.innerHTML = phoneLinks;
    }
  }

  /* ---------- Modal ---------- */
  function closeModal() {
    if (!campModal) return;
    campModal.classList.remove("open");
    campModal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  function buildConfirmationText(bookingRef, details) {
    const addonsText = details.addons && details.addons.length ? details.addons.join(", ") : "None";
    return [
      `Tentify Koraput — Booking Confirmed!`,
      `Ref: ${bookingRef}`,
      `Guest: ${details.guestName}`,
      `Location: ${details.campName}`,
      `Package: ${details.packageLabel}`,
      `Check-in: ${details.checkIn}`,
      `Check-out: ${details.checkOut} (${details.nights} night${details.nights > 1 ? "s" : ""})`,
      `Persons: ${details.guests}`,
      `Add-ons: ${addonsText}`,
      `Estimated Total: ${formatINR(details.total)}`,
      `Store: Kunduli Hatapada, Deomali Road - NH 26 | Contact: 6372770194`
    ].join("\n");
  }

  function buildWhatsAppLink(bookingRef, details) {
    const message = buildConfirmationText(bookingRef, details);
    return `https://wa.me/${BOOKING_CONFIG.adminWhatsAppNumber}?text=${encodeURIComponent(message)}`;
  }

  function openConfirmationModal(bookingRef, details) {
    if (!campModal) return;

    const isWaiting = details.status === "waiting_approval";
    const isPaid = details.paymentStatus === "paid";
    const confirmationText = buildConfirmationText(bookingRef, details);
    const whatsappHref = buildWhatsAppLink(bookingRef, details);
    const upiHref = `upi://pay?pa=6372770194@upi&pn=${encodeURIComponent("Tentify Koraput")}&am=${Math.round(details.total)}&cu=INR&tn=${encodeURIComponent(bookingRef)}`;

    modalHeader.innerHTML = `
      <span class="camp-badge" style="margin-bottom: 0.6rem; ${isWaiting ? "background: rgba(232, 122, 56, 0.22); color: var(--starlight);" : "background: rgba(45, 138, 92, 0.25); color: #7ee2a8;"}">
        ${isWaiting ? "Waiting for Confirmation" : "Booking Confirmed"}
      </span>
      <h2 id="modalTitle" style="font-size: 1.65rem;">
        ${isWaiting ? "Waiting for Confirmation" : "Booking Confirmed!"}
      </h2>
      <p style="color: var(--sage-mist); font-size: 0.95rem; margin-top: 0.35rem;">
        ${isWaiting
          ? "Tents are currently full for these dates. Your booking will only be confirmed if our admin approves."
          : "Our associate will reach you soon."}
      </p>
      <p style="color: var(--sage-muted); font-size: 0.86rem; margin-top: 0.2rem;">
        Reference: <strong>${escapeHTML(bookingRef)}</strong> • ${escapeHTML(details.campName)}
      </p>
    `;

    const paymentSection = isWaiting
      ? `
        <div style="background: rgba(232, 122, 56, 0.14); padding: 1rem; border-radius: var(--radius-sm); border: 1px solid rgba(244, 185, 66, 0.5);">
          <strong style="color: var(--starlight); font-size: 0.95rem;">Waiting for Admin Approval</strong>
          <p style="font-size: 0.85rem; color: var(--sage-mist); margin-top: 0.3rem;">
            Your request (${escapeHTML(bookingRef)}) has been sent to our admin. You will be notified once approved.
          </p>
        </div>
      `
      : isPaid
        ? `
          <div style="background: rgba(45, 138, 92, 0.16); padding: 0.9rem; border-radius: var(--radius-sm); border: 1px solid rgba(126, 226, 168, 0.4);">
            <strong style="color: #7ee2a8; font-size: 0.92rem;">Advance Payment Received (${escapeHTML(details.paymentRef || "Paid")})</strong>
            <p style="font-size: 0.85rem; color: var(--sage-mist); margin-top: 0.25rem;">
              Our associate will reach you soon. Details sent to <strong>rkpangi2@gmail.com</strong>.
            </p>
          </div>
        `
        : `
          <div style="background: rgba(232, 122, 56, 0.14); padding: 1rem; border-radius: var(--radius-sm); border: 1px solid rgba(244, 185, 66, 0.5);">
            <strong style="color: var(--starlight); font-size: 0.96rem;">Advance tent booking will be confirmed when you pay now.</strong>
            <p style="font-size: 0.85rem; color: var(--sage-mist); margin-top: 0.3rem;">
              Pay <strong>${formatINR(details.total)}</strong> via UPI (<strong>6372770194@upi</strong> / <strong>6372770194</strong>) or wait for our associate to reach you.
            </p>
            <div style="display: flex; flex-wrap: wrap; gap: 0.6rem; margin-top: 0.75rem; align-items: center;">
              <a href="${upiHref}" class="btn btn-secondary btn-sm">Open UPI App (${formatINR(details.total)})</a>
              <input
                type="text"
                id="upiRefInput"
                placeholder="Optional UPI / Txn ID"
                style="flex: 1; min-width: 150px; padding: 0.45rem 0.65rem; border-radius: var(--radius-sm); border: 1px solid var(--border-subtle); background: rgba(13, 31, 24, 0.85); color: var(--off-white); font-size: 0.85rem;"
              />
              <button type="button" class="btn btn-primary btn-sm" id="payNowBtn">Pay Now</button>
            </div>
          </div>
        `;

    modalBody.innerHTML = `
      <div class="summary-rows" style="background: rgba(13, 31, 24, 0.55); padding: 1.1rem; border-radius: var(--radius-md); border: 1px solid var(--border-subtle);">
        <div class="summary-row"><span>Guest</span><strong>${escapeHTML(details.guestName)}</strong></div>
        <div class="summary-row"><span>Dates</span><strong>${escapeHTML(details.checkIn)} → ${escapeHTML(details.checkOut)} (${details.nights} night${details.nights > 1 ? "s" : ""})</strong></div>
        <div class="summary-row"><span>Package</span><strong>${escapeHTML(details.packageLabel)}</strong></div>
        <div class="summary-row"><span>Persons</span><strong>${details.guests}</strong></div>
        <div class="summary-row"><span>Estimated Total</span><strong style="color: var(--starlight);">${formatINR(details.total)}</strong></div>
      </div>
      ${paymentSection}
      <div style="background: rgba(21, 46, 36, 0.6); padding: 0.9rem; border-radius: var(--radius-sm); border: 1px solid var(--border-subtle);">
        <div style="font-size: 0.78rem; color: var(--starlight); font-weight: 600; margin-bottom: 0.35rem;">Client Confirmation Message (WhatsApp / Text)</div>
        <pre style="white-space: pre-wrap; font-family: inherit; font-size: 0.82rem; color: var(--sage-mist); margin: 0;">${escapeHTML(confirmationText)}</pre>
      </div>
      <div style="display: flex; flex-wrap: wrap; gap: 0.65rem; justify-content: flex-end;">
        <button type="button" class="btn btn-secondary btn-sm" id="copyConfirmTextBtn">Copy Text</button>
        <a href="${whatsappHref}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">Send on WhatsApp</a>
        <button type="button" class="btn btn-primary btn-sm" id="modalDoneBtn">Done</button>
      </div>
    `;

    const payNowBtn = document.getElementById("payNowBtn");
    if (payNowBtn && details.bookingId) {
      payNowBtn.addEventListener("click", async () => {
        const upiRef = document.getElementById("upiRefInput")?.value.trim() || "UPI-PAID";
        payNowBtn.disabled = true;
        payNowBtn.textContent = "Confirming...";
        try {
          const res = await fetch(`/api/bookings/${encodeURIComponent(details.bookingId)}/pay`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ paymentRef: upiRef })
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Payment confirmation failed");
          showToast(`Payment confirmed! Booking ${bookingRef} is now confirmed.`);
          await refreshAvailability(false);
          openConfirmationModal(bookingRef, {
            ...details,
            paymentStatus: "paid",
            paymentRef: data.booking?.paymentRef || upiRef
          });
        } catch (err) {
          showToast(err.message);
          payNowBtn.disabled = false;
          payNowBtn.textContent = "Pay Now & Confirm";
        }
      });
    }

    const copyBtn = document.getElementById("copyConfirmTextBtn");
    if (copyBtn && navigator.clipboard) {
      copyBtn.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(confirmationText);
          showToast("Confirmation message copied to clipboard!");
        } catch {
          showToast("Select and copy the confirmation message above.");
        }
      });
    }

    const doneBtn = document.getElementById("modalDoneBtn");
    if (doneBtn) {
      doneBtn.addEventListener("click", closeModal);
    }

    campModal.classList.add("open");
    campModal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function initModal() {
    if (!campModal) return;
    if (modalClose) {
      modalClose.addEventListener("click", closeModal);
    }
    campModal.addEventListener("click", (e) => {
      if (e.target === campModal) closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && campModal.classList.contains("open")) {
        closeModal();
      }
    });
  }

  /* ---------- Booking & Price Estimator ---------- */
  function setDefaultDates() {
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);
    const dayAfter = new Date(today);
    dayAfter.setDate(today.getDate() + 2);

    const fmt = (d) => d.toISOString().split("T")[0];
    checkInInput.min = fmt(today);
    checkInInput.value = fmt(tomorrow);
    checkOutInput.min = fmt(tomorrow);
    checkOutInput.value = fmt(dayAfter);
  }

  function populateCampSelect() {
    bookingCamp.innerHTML = DATA.camps
      .map(
        (camp) =>
          `<option value="${escapeHTML(camp.id)}">${escapeHTML(camp.name)} (${escapeHTML(camp.location)})</option>`
      )
      .join("");
    bookingCamp.value = state.selectedCampId;
  }

  /* ---------- Live Food Menu & Tent Availability ---------- */
  async function loadFoodMenu() {
    if (!foodMenuList) return;
    try {
      const res = await fetch("/api/menu");
      if (!res.ok) throw new Error("Menu fetch failed");
      const data = await res.json();
      state.foodMenu = Array.isArray(data.foodMenu) ? data.foodMenu : [];
      if (!state.foodMenu.length) {
        foodMenuList.innerHTML = `<li class="rate-row"><span>Food menu will be updated soon.</span></li>`;
        return;
      }
      foodMenuList.innerHTML = state.foodMenu
        .map(
          (item) => `
            <li class="rate-row">
              <span><strong>${escapeHTML(item.mealType)}:</strong> ${escapeHTML(item.name)}</span>
              <strong style="color: var(--starlight); font-size: 0.85rem;">${escapeHTML(item.priceNote || "Available")}</strong>
            </li>
          `
        )
        .join("");
    } catch {
      foodMenuList.innerHTML = `<li class="rate-row"><span>Combo Food &amp; Stay — ₹1,099/- per person (Min 6 persons)</span></li>`;
    }
  }

  async function refreshAvailability(showFeedback = false) {
    const checkIn = checkInInput?.value || "";
    const checkOut = checkOutInput?.value || "";
    if (tentDateLabel && checkIn && checkOut) {
      tentDateLabel.textContent = `(${checkIn} → ${checkOut})`;
    }
    try {
      const res = await fetch(
        `/api/availability?checkIn=${encodeURIComponent(checkIn)}&checkOut=${encodeURIComponent(checkOut)}`,
        { cache: "no-store" }
      );
      if (!res.ok) throw new Error("Availability fetch failed");
      const data = await res.json();
      const allTents = data.tents || [];
      const unbooked = allTents.filter((t) => t.availableQty > 0);
      state.availableTents = unbooked.length ? unbooked : allTents;

      if (!state.availableTents.some((t) => t.id === state.selectedTierId)) {
        state.selectedTierId = state.availableTents[0]?.id || "";
      }
      if (showFeedback) {
        showToast(
          unbooked.length
            ? `Refreshed available tents for ${checkIn} → ${checkOut}.`
            : `All tents are booked for ${checkIn} → ${checkOut} (waitlist available).`
        );
      }
    } catch {
      // Fallback to static catalog if API is unreachable
      state.availableTents = DATA.tentTiers.map((t) => ({ ...t, availableQty: 1 }));
    }
    renderTierOptions();
    updateBookingSummary();
  }

  function renderTierOptions() {
    const hasAnyAvailable = state.availableTents.some((t) => t.availableQty > 0);
    const noticeHtml = !hasAnyAvailable
      ? `<p style="grid-column: 1 / -1; color: var(--starlight); font-size: 0.88rem; padding: 0.6rem 0.75rem; border: 1px dashed rgba(244,185,66,0.45); border-radius: var(--radius-sm); margin: 0;">
           All tents are currently booked for these dates. Submitting will place your request on <strong>Waiting for Confirmation</strong> (subject to admin approval).
         </p>`
      : "";

    tierOptionsContainer.innerHTML =
      noticeHtml +
      state.availableTents
        .map((tier) => {
          const selected = tier.id === state.selectedTierId ? "selected" : "";
          const availText =
            tier.availableQty > 0 ? `${tier.availableQty} available` : "Waitlist (0 left)";
          return `
            <button
              type="button"
              class="tier-option ${selected}"
              data-tier-id="${escapeHTML(tier.id)}"
              aria-pressed="${tier.id === state.selectedTierId ? "true" : "false"}"
            >
              <strong>${escapeHTML(tier.name)}</strong>
              <span>${formatINR(tier.price)}/- • ${availText}</span>
            </button>
          `;
        })
        .join("");
  }

  function renderAddons() {
    addonListContainer.innerHTML = DATA.addons
      .map((addon) => {
        const checked = state.selectedAddons.has(addon.id) ? "checked" : "";
        const qtyControl = addon.hasQuantity
          ? `<span class="chair-qty-wrap">
               <input
                 type="number"
                 id="chairQtyInput"
                 class="chair-qty-input"
                 min="1"
                 max="50"
                 value="${state.chairQty}"
                 aria-label="Number of chairs"
               />
             </span>`
          : "";
        return `
          <label class="addon-item">
            <input type="checkbox" value="${escapeHTML(addon.id)}" ${checked} />
            <div>
              <strong>${escapeHTML(addon.name)}</strong>
              <span>${formatINR(addon.price)}/- ${addon.unit !== "flat" ? escapeHTML(addon.unit) : ""}</span>
            </div>
            ${qtyControl}
          </label>
        `;
      })
      .join("");

    const chairQtyInput = document.getElementById("chairQtyInput");
    if (chairQtyInput) {
      chairQtyInput.addEventListener("click", (e) => e.stopPropagation());
      chairQtyInput.addEventListener("input", () => {
        state.chairQty = Math.max(1, Number(chairQtyInput.value) || 1);
        updateBookingSummary();
      });
    }
  }

  function toggleBookingModeUI() {
    if (!tentTierGroup) return;
    tentTierGroup.style.display = state.bookingMode === "combo" ? "none" : "flex";
  }

  function calculateNights() {
    const start = new Date(checkInInput.value);
    const end = new Date(checkOutInput.value);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
    const diffMs = end - start;
    const nights = Math.round(diffMs / (1000 * 60 * 60 * 24));
    return nights > 0 ? nights : 0;
  }

  function computeEstimate() {
    const camp = DATA.camps.find((c) => c.id === state.selectedCampId) || DATA.camps[0];
    const tier =
      state.availableTents.find((t) => t.id === state.selectedTierId) ||
      DATA.tentTiers.find((t) => t.id === state.selectedTierId) ||
      null;
    const guests = Math.max(1, Number(guestCountInput.value) || 1);
    const nights = calculateNights();
    const effectiveNights = nights > 0 ? nights : 1;

    let baseCost = 0;
    let packageLabel = "";

    if (state.bookingMode === "combo") {
      const billablePersons = Math.max(guests, DATA.comboOffer.minPersons);
      baseCost = DATA.comboOffer.pricePerPerson * billablePersons * effectiveNights;
      packageLabel = `${DATA.comboOffer.name} (${billablePersons} persons)`;
    } else if (tier && state.availableTents.length) {
      baseCost = tier.price * effectiveNights;
      packageLabel = tier.name;
    } else {
      baseCost = 0;
      packageLabel = "No tent available";
    }

    let addonsCost = 0;
    const selectedAddonLabels = [];
    DATA.addons.forEach((addon) => {
      if (state.selectedAddons.has(addon.id)) {
        if (addon.hasQuantity) {
          addonsCost += addon.price * state.chairQty;
          selectedAddonLabels.push(`${addon.name} × ${state.chairQty}`);
        } else {
          addonsCost += addon.price;
          selectedAddonLabels.push(addon.name);
        }
      }
    });

    return {
      camp,
      tier,
      guests,
      nights,
      effectiveNights,
      baseCost,
      addonsCost,
      packageLabel,
      selectedAddonLabels,
      total: baseCost + addonsCost
    };
  }

  function updateBookingSummary() {
    const est = computeEstimate();
    const nightsWarning =
      est.nights === 0
        ? `<div class="summary-row" style="color: var(--ember-light);"><span>Date Notice</span><strong>Check-out must be after check-in</strong></div>`
        : "";

    const comboMinNotice =
      state.bookingMode === "combo" && est.guests < DATA.comboOffer.minPersons
        ? `<div class="summary-row" style="color: var(--starlight);"><span>Combo Minimum</span><strong>Min ${DATA.comboOffer.minPersons} persons applied</strong></div>`
        : "";

    summaryRows.innerHTML = `
      <div class="summary-row"><span>Location</span><strong>${escapeHTML(est.camp.name)}</strong></div>
      <div class="summary-row"><span>Package</span><strong>${escapeHTML(est.packageLabel)}</strong></div>
      <div class="summary-row"><span>Stay Duration</span><strong>${est.effectiveNights} night${est.effectiveNights > 1 ? "s" : ""}</strong></div>
      ${nightsWarning}
      ${comboMinNotice}
      <div class="summary-row"><span>Stay / Tent Subtotal</span><strong>${formatINR(est.baseCost)}</strong></div>
      <div class="summary-row"><span>Add-ons</span><strong>${formatINR(est.addonsCost)}</strong></div>
    `;

    summaryTotal.textContent = formatINR(est.total);
  }

  function initBookingForm() {
    setDefaultDates();
    populateCampSelect();
    renderTierOptions();
    renderAddons();
    toggleBookingModeUI();
    updateBookingSummary();

    bookingCamp.addEventListener("change", () => {
      setActiveCamp(bookingCamp.value, true);
    });

    if (bookingModeSelect) {
      bookingModeSelect.addEventListener("change", () => {
        state.bookingMode = bookingModeSelect.value;
        if (state.bookingMode === "combo" && Number(guestCountInput.value) < DATA.comboOffer.minPersons) {
          guestCountInput.value = String(DATA.comboOffer.minPersons);
        }
        toggleBookingModeUI();
        updateBookingSummary();
      });
    }

    checkInInput.addEventListener("change", () => {
      if (checkInInput.value) {
        const nextDay = new Date(checkInInput.value);
        nextDay.setDate(nextDay.getDate() + 1);
        checkOutInput.min = nextDay.toISOString().split("T")[0];
        if (checkOutInput.value <= checkInInput.value) {
          checkOutInput.value = nextDay.toISOString().split("T")[0];
        }
      }
      refreshAvailability();
    });

    if (refreshTentsBtn) {
      refreshTentsBtn.addEventListener("click", () => refreshAvailability(true));
    }
    window.addEventListener("focus", () => refreshAvailability(false));

    checkOutInput.addEventListener("change", () => refreshAvailability(false));
    guestCountInput.addEventListener("input", updateBookingSummary);

    tierOptionsContainer.addEventListener("click", (e) => {
      const btn = e.target.closest(".tier-option");
      if (!btn) return;
      state.selectedTierId = btn.dataset.tierId;
      renderTierOptions();
      updateBookingSummary();
    });

    addonListContainer.addEventListener("change", (e) => {
      if (e.target.type !== "checkbox") return;
      if (e.target.checked) {
        state.selectedAddons.add(e.target.value);
      } else {
        state.selectedAddons.delete(e.target.value);
      }
      updateBookingSummary();
    });

    bookingForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const nights = calculateNights();
      if (nights <= 0) {
        showToast("Please select a check-out date after your check-in date.");
        checkOutInput.focus();
        return;
      }

      const est = computeEstimate();
      const guestName = document.getElementById("guestName").value.trim();
      const guestEmail = document.getElementById("guestEmail").value.trim();
      const guestPhone = document.getElementById("guestPhone").value.trim();

      const submitBtn = document.querySelector('button[form="bookingForm"]');
      const originalBtnText = submitBtn ? submitBtn.textContent : "";
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Confirming Booking...";
      }

      let bookingId = "";
      let bookingRef = `TK-${Math.floor(1000 + Math.random() * 9000)}`;
      let bookingStatus = "confirmed";
      let paymentStatus = "pending";
      let emailStatus = "pending";
      try {
        const apiRes = await fetch("/api/bookings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            campId: est.camp.id,
            campName: est.camp.name,
            checkIn: checkInInput.value,
            checkOut: checkOutInput.value,
            nights: est.nights,
            bookingMode: state.bookingMode,
            tierId: state.bookingMode === "tent" ? state.selectedTierId : null,
            packageLabel: est.packageLabel,
            guests: est.guests,
            addons: est.selectedAddonLabels,
            total: est.total,
            guestName,
            guestEmail,
            guestPhone
          })
        });

        const apiData = await apiRes.json();
        if (!apiRes.ok) {
          showToast(apiData.error || "Unable to complete booking.");
          await refreshAvailability(false);
          return;
        }
        bookingId = apiData.booking?.id || "";
        bookingRef = apiData.booking?.bookingRef || bookingRef;
        bookingStatus = apiData.booking?.status || "confirmed";
        paymentStatus = apiData.booking?.paymentStatus || "pending";
        emailStatus = apiData.booking?.emailStatus || "pending";
      } catch (err) {
        console.error("Booking API error:", err);
        showToast("Server unreachable. Please ensure the Tentify Koraput server is running.");
        return;
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = originalBtnText;
        }
      }

      await refreshAvailability(false);

      const bookingDetails = {
        bookingId,
        bookingRef,
        status: bookingStatus,
        campName: est.camp.name,
        packageLabel: est.packageLabel,
        guests: est.guests,
        nights: est.nights,
        checkIn: checkInInput.value,
        checkOut: checkOutInput.value,
        addons: est.selectedAddonLabels,
        total: est.total,
        guestName,
        guestEmail,
        guestPhone,
        paymentStatus,
        emailStatus
      };

      showToast(
        bookingStatus === "waiting_approval"
          ? `Request ${bookingRef} is waiting for admin confirmation.`
          : `Booking confirmed! Reference ${bookingRef} — our associate will reach you soon.`
      );
      openConfirmationModal(bookingRef, bookingDetails);
    });
  }

  /* ---------- Initialize Application ---------- */
  function init() {
    initNavbar();
    setActiveCamp(state.selectedCampId, false);
    initCampInteractions();
    renderRates();
    loadFoodMenu();
    renderContacts();
    initBookingForm();
    refreshAvailability();
    initModal();
  }

  init();
})();
