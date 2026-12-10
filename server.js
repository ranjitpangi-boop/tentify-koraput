/**
 * Tentify Koraput — Lightweight Node.js Backend & Static Server
 * Zero external dependencies. Persists inventory, food menu, and bookings in data/store.json.
 */
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { URL } = require("url");

const PORT = Number(process.env.PORT) || 8123;
const ROOT_DIR = __dirname;
const DATA_DIR = path.join(ROOT_DIR, "data");
const STORE_PATH = path.join(DATA_DIR, "store.json");
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || "ranjit";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "ranjit5224";
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "rkpangi2@gmail.com";

const activeTokens = new Set();
const sseClients = new Set();

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon"
};

const TENT_CATALOG = [
  { id: "tent-2", name: "2 Person Tent", price: 1000, capacity: 2 },
  { id: "tent-3", name: "3 Person Tent", price: 1500, capacity: 3 },
  { id: "tent-4", name: "4 Person Tent", price: 1800, capacity: 4 },
  { id: "tent-5", name: "5 Person Tent", price: 2000, capacity: 5 }
];

const DEFAULT_STORE = {
  tentInventory: {
    "tent-2": 5,
    "tent-3": 4,
    "tent-4": 3,
    "tent-5": 2
  },
  foodMenu: [
    {
      id: "menu-1",
      name: "Evening Tea & Pakoda",
      mealType: "Evening Snacks",
      priceNote: "Included in Combo (₹1,099/person)",
      available: true
    },
    {
      id: "menu-2",
      name: "Rice, Dal, Chicken Curry / Paneer & Salad",
      mealType: "Dinner",
      priceNote: "Included in Combo (₹1,099/person)",
      available: true
    },
    {
      id: "menu-3",
      name: "Puri Bhaji / Aloo Paratha & Hot Tea",
      mealType: "Breakfast",
      priceNote: "Included in Combo (₹1,099/person)",
      available: true
    }
  ],
  bookings: []
};

function ensureStore() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    fs.writeFileSync(STORE_PATH, JSON.stringify(DEFAULT_STORE, null, 2), "utf8");
  }
}

function readStore() {
  ensureStore();
  try {
    const raw = fs.readFileSync(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw);
    return {
      tentInventory: { ...DEFAULT_STORE.tentInventory, ...(parsed.tentInventory || {}) },
      foodMenu: Array.isArray(parsed.foodMenu) ? parsed.foodMenu : DEFAULT_STORE.foodMenu,
      bookings: Array.isArray(parsed.bookings) ? parsed.bookings : []
    };
  } catch (err) {
    console.error("Failed to read store.json, using defaults:", err);
    return JSON.parse(JSON.stringify(DEFAULT_STORE));
  }
}

function writeStore(store) {
  ensureStore();
  fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), "utf8");
}

function datesOverlap(startA, endA, startB, endB) {
  return startA < endB && endA > startB;
}

function computeAvailability(store, checkIn, checkOut) {
  const bookedCounts = {
    "tent-2": 0,
    "tent-3": 0,
    "tent-4": 0,
    "tent-5": 0
  };

  if (checkIn && checkOut) {
    for (const b of store.bookings) {
      if (b.status === "cancelled") continue;
      if (b.bookingMode !== "tent" || !b.tierId) continue;
      if (datesOverlap(b.checkIn, b.checkOut, checkIn, checkOut)) {
        bookedCounts[b.tierId] = (bookedCounts[b.tierId] || 0) + 1;
      }
    }
  }

  return TENT_CATALOG.map((tent) => {
    const totalQty = Math.max(0, Number(store.tentInventory[tent.id] ?? 0));
    const bookedQty = bookedCounts[tent.id] || 0;
    const availableQty = Math.max(0, totalQty - bookedQty);
    return {
      ...tent,
      totalQty,
      bookedQty,
      availableQty
    };
  });
}

function sendJSON(res, statusCode, data) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(JSON.stringify(data));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1e6) {
        reject(new Error("Payload too large"));
        req.destroy();
      }
    });
    req.on("end", () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

function isAdminAuthorized(req) {
  const token = req.headers["x-admin-token"];
  return typeof token === "string" && activeTokens.has(token);
}

function broadcastAdminEvent(eventName, data) {
  const payload = `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const clientRes of sseClients) {
    try {
      clientRes.write(payload);
    } catch {
      sseClients.delete(clientRes);
    }
  }
}

async function sendBookingEmailToAdmin(booking) {
  try {
    const res = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(ADMIN_EMAIL)}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify({
        _subject: `New Tentify Koraput Booking: ${booking.bookingRef} (${booking.campName})`,
        _template: "table",
        Booking_Ref: booking.bookingRef,
        Camping_Location: booking.campName,
        Package: booking.packageLabel,
        Check_In: booking.checkIn,
        Check_Out: booking.checkOut,
        Nights: booking.nights,
        Persons: booking.guests,
        Add_Ons: booking.addons.length ? booking.addons.join(", ") : "None",
        Estimated_Total_INR: `₹${Number(booking.total).toLocaleString("en-IN")}`,
        Guest_Name: booking.guestName,
        Guest_Phone: booking.guestPhone,
        Guest_Email: booking.guestEmail || "Not provided"
      })
    });
    const data = await res.json().catch(() => ({}));
    return res.ok && (data.success === "true" || data.success === true) ? "sent" : "pending";
  } catch (err) {
    console.error("Email notification error:", err.message);
    return "failed";
  }
}

function serveStatic(req, res, pathname) {
  let relPath = pathname === "/" ? "/index.html" : pathname;
  if (relPath === "/admin") {
    relPath = "/admin.html";
  }

  const safePath = path.normalize(relPath).replace(/^(\.\.[/\\])+/, "");
  const fullPath = path.join(ROOT_DIR, safePath);

  if (!fullPath.startsWith(ROOT_DIR)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  // Prevent direct public access to data/store.json
  if (fullPath.startsWith(DATA_DIR)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.stat(fullPath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not Found");
      return;
    }

    const ext = path.extname(fullPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || "application/octet-stream";
    res.writeHead(200, { "Content-Type": contentType });
    fs.createReadStream(fullPath).pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  const pathname = urlObj.pathname;

  try {
    // Public: GET /api/availability?checkIn=YYYY-MM-DD&checkOut=YYYY-MM-DD
    if (req.method === "GET" && pathname === "/api/availability") {
      const checkIn = urlObj.searchParams.get("checkIn") || "";
      const checkOut = urlObj.searchParams.get("checkOut") || "";
      const store = readStore();
      const tents = computeAvailability(store, checkIn, checkOut);
      return sendJSON(res, 200, { tents });
    }

    // Public: GET /api/menu
    if (req.method === "GET" && pathname === "/api/menu") {
      const store = readStore();
      return sendJSON(res, 200, {
        foodMenu: store.foodMenu.filter((item) => item.available !== false)
      });
    }

    // Public: POST /api/bookings
    if (req.method === "POST" && pathname === "/api/bookings") {
      const payload = await parseBody(req);
      const {
        campId,
        campName,
        checkIn,
        checkOut,
        nights,
        bookingMode,
        tierId,
        packageLabel,
        guests,
        addons,
        total,
        guestName,
        guestEmail,
        guestPhone
      } = payload;

      if (!checkIn || !checkOut || checkOut <= checkIn || !guestName || !guestPhone) {
        return sendJSON(res, 400, { error: "Missing or invalid booking fields." });
      }

      const store = readStore();

      let initialStatus = "confirmed";
      if (bookingMode === "tent") {
        const availability = computeAvailability(store, checkIn, checkOut);
        const selectedTent = availability.find((t) => t.id === tierId);
        if (!selectedTent || selectedTent.availableQty <= 0) {
          initialStatus = "waiting_approval";
        }
      }

      const bookingRef = `TK-${Math.floor(1000 + Math.random() * 9000)}`;
      const newBooking = {
        id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
        bookingRef,
        campId,
        campName,
        checkIn,
        checkOut,
        nights: Number(nights) || 1,
        bookingMode: bookingMode === "combo" ? "combo" : "tent",
        tierId: bookingMode === "tent" ? tierId : null,
        packageLabel,
        guests: Number(guests) || 1,
        addons: Array.isArray(addons) ? addons : [],
        total: Number(total) || 0,
        guestName,
        guestEmail: guestEmail || "",
        guestPhone,
        status: initialStatus,
        paymentStatus: "pending",
        paymentRef: "",
        adminRead: false,
        emailStatus: "sending",
        createdAt: new Date().toISOString()
      };

      store.bookings.unshift(newBooking);
      writeStore(store);

      // Push real-time notification to any open Admin tabs
      broadcastAdminEvent("new_booking", newBooking);

      // Send booking email to rkpangi2@gmail.com
      const emailStatus = await sendBookingEmailToAdmin(newBooking);
      const updatedStore = readStore();
      const saved = updatedStore.bookings.find((b) => b.id === newBooking.id);
      if (saved) {
        saved.emailStatus = emailStatus;
        writeStore(updatedStore);
      }

      return sendJSON(res, 201, {
        booking: { ...newBooking, emailStatus },
        adminEmail: ADMIN_EMAIL
      });
    }

    // Public: POST /api/bookings/:id/pay
    if (req.method === "POST" && pathname.startsWith("/api/bookings/") && pathname.endsWith("/pay")) {
      const bookingId = pathname.slice("/api/bookings/".length, -"/pay".length);
      const { paymentRef } = await parseBody(req);
      const store = readStore();
      const target = store.bookings.find((b) => b.id === bookingId);
      if (!target) {
        return sendJSON(res, 404, { error: "Booking not found." });
      }
      target.status = "confirmed";
      target.paymentStatus = "paid";
      target.paymentRef = String(paymentRef || "PAID-ONLINE").trim();
      target.paidAt = new Date().toISOString();
      target.adminRead = false;
      writeStore(store);
      broadcastAdminEvent("booking_paid", target);
      return sendJSON(res, 200, { booking: target });
    }

    // Admin Login: POST /api/admin/login
    if (req.method === "POST" && pathname === "/api/admin/login") {
      const { username, password } = await parseBody(req);
      if (
        String(username || "").trim().toLowerCase() !== ADMIN_USERNAME.toLowerCase() ||
        password !== ADMIN_PASSWORD
      ) {
        return sendJSON(res, 401, { error: "Invalid admin name or password." });
      }
      const token = crypto.randomBytes(24).toString("hex");
      activeTokens.add(token);
      return sendJSON(res, 200, { token, username: ADMIN_USERNAME });
    }

    // Admin Real-time SSE Stream: GET /api/admin/events?token=...
    if (req.method === "GET" && pathname === "/api/admin/events") {
      const token = urlObj.searchParams.get("token") || "";
      if (!activeTokens.has(token)) {
        return sendJSON(res, 401, { error: "Unauthorized" });
      }
      res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive"
      });
      res.write("event: connected\ndata: {}\n\n");
      sseClients.add(res);
      req.on("close", () => {
        sseClients.delete(res);
      });
      return;
    }

    // Admin Protected Endpoints
    if (pathname.startsWith("/api/admin/")) {
      if (!isAdminAuthorized(req)) {
        return sendJSON(res, 401, { error: "Unauthorized. Please sign in as admin." });
      }

      if (req.method === "POST" && pathname === "/api/admin/notifications/read") {
        const store = readStore();
        store.bookings.forEach((b) => {
          b.adminRead = true;
        });
        writeStore(store);
        return sendJSON(res, 200, { ok: true });
      }

      if (req.method === "GET" && pathname === "/api/admin/state") {
        const store = readStore();
        const today = new Date().toISOString().split("T")[0];
        const tomorrowDate = new Date();
        tomorrowDate.setDate(tomorrowDate.getDate() + 1);
        const tomorrow = tomorrowDate.toISOString().split("T")[0];

        return sendJSON(res, 200, {
          tents: computeAvailability(store, today, tomorrow),
          tentInventory: store.tentInventory,
          foodMenu: store.foodMenu,
          bookings: store.bookings
        });
      }

      if (req.method === "PUT" && pathname === "/api/admin/tents") {
        const { tentInventory } = await parseBody(req);
        if (!tentInventory || typeof tentInventory !== "object") {
          return sendJSON(res, 400, { error: "Invalid tentInventory payload." });
        }
        const store = readStore();
        for (const tent of TENT_CATALOG) {
          if (tentInventory[tent.id] !== undefined) {
            store.tentInventory[tent.id] = Math.max(0, Math.floor(Number(tentInventory[tent.id]) || 0));
          }
        }
        writeStore(store);
        return sendJSON(res, 200, { tentInventory: store.tentInventory });
      }

      if (req.method === "PUT" && pathname === "/api/admin/menu") {
        const { foodMenu } = await parseBody(req);
        if (!Array.isArray(foodMenu)) {
          return sendJSON(res, 400, { error: "Invalid foodMenu payload." });
        }
        const store = readStore();
        store.foodMenu = foodMenu.map((item, idx) => ({
          id: item.id || `menu-${Date.now()}-${idx}`,
          name: String(item.name || "").trim(),
          mealType: String(item.mealType || "Meal").trim(),
          priceNote: String(item.priceNote || "").trim(),
          available: item.available !== false
        })).filter((item) => item.name.length > 0);
        writeStore(store);
        return sendJSON(res, 200, { foodMenu: store.foodMenu });
      }

      if (req.method === "PATCH" && pathname.startsWith("/api/admin/bookings/")) {
        const bookingId = pathname.replace("/api/admin/bookings/", "");
        const { status } = await parseBody(req);
        if (status !== "confirmed" && status !== "cancelled" && status !== "waiting_approval") {
          return sendJSON(res, 400, { error: "Invalid status." });
        }
        const store = readStore();
        const target = store.bookings.find((b) => b.id === bookingId);
        if (!target) {
          return sendJSON(res, 404, { error: "Booking not found." });
        }
        target.status = status;
        writeStore(store);
        return sendJSON(res, 200, { booking: target });
      }
    }

    // Static files
    if (req.method === "GET") {
      return serveStatic(req, res, pathname);
    }

    res.writeHead(405);
    res.end("Method Not Allowed");
  } catch (err) {
    console.error("Server error:", err);
    sendJSON(res, 500, { error: err.message || "Internal server error" });
  }
});

ensureStore();
server.listen(PORT, () => {
  console.log(`Tentify Koraput server running at http://localhost:${PORT}`);
});
