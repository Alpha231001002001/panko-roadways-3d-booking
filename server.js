const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { routes, coaches } = require("./catalog");

const ROOT = __dirname;
const PUBLIC = path.join(ROOT, "public");
const DATA_DIR = path.join(ROOT, "data");
const BOOKINGS_FILE = path.join(DATA_DIR, "bookings.json");
const PORT = Number(process.env.PORT || 3000);
const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon"
};

fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(BOOKINGS_FILE)) fs.writeFileSync(BOOKINGS_FILE, "[]\n", "utf8");

function readBookings() {
  try {
    const value = JSON.parse(fs.readFileSync(BOOKINGS_FILE, "utf8"));
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function writeBookings(bookings) {
  const tempFile = `${BOOKINGS_FILE}.tmp`;
  fs.writeFileSync(tempFile, `${JSON.stringify(bookings, null, 2)}\n`, "utf8");
  fs.renameSync(tempFile, BOOKINGS_FILE);
}

function json(res, status, value) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  res.end(JSON.stringify(value));
}

function notFound(res) {
  json(res, 404, { error: "We couldn't find that page." });
}

function roundFare(value) {
  return Math.max(99, Math.round(value / 10) * 10 - 1);
}

function seatLayout(coach) {
  const columns = coach.layout.startsWith("2+2") ? ["A", "B", "C", "D"] : coach.layout.startsWith("1+1") ? ["A", "C"] : ["A", "B", "C"];
  const decks = coach.decks > 1 ? ["Lower", "Upper"] : ["Main"];
  const seatsPerDeck = Math.ceil(coach.capacity / decks.length);
  const seats = [];
  decks.forEach((deck, deckIndex) => {
    const prefix = coach.decks > 1 ? (deckIndex === 0 ? "L" : "U") : "";
    const rows = Math.ceil(seatsPerDeck / columns.length);
    for (let row = 1; row <= rows; row += 1) {
      for (const column of columns) {
        if (seats.filter((seat) => seat.deck === deck).length >= seatsPerDeck) break;
        seats.push({
          id: `${prefix}${String(row).padStart(2, "0")}${column}`,
          deck,
          row,
          column,
          window: column === "A" || column === columns.at(-1)
        });
      }
    }
  });
  return seats.slice(0, coach.capacity);
}

function stableBooked(key, seatId) {
  const digest = crypto.createHash("sha256").update(`${key}|${seatId}`).digest();
  return digest[0] % 100 < 22;
}

function validDate(date) {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(`${date}T12:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const selected = new Date(`${date}T00:00:00.000Z`);
  const daysAway = (selected - today) / 86400000;
  return daysAway >= 0 && daysAway <= 90;
}

function tripAvailability(route, coach, date, bookings = readBookings()) {
  const key = `${route.id}|${coach.id}|${date}`;
  const reserved = new Set(
    bookings
      .filter((booking) => booking.routeId === route.id && booking.coachId === coach.id && booking.date === date)
      .flatMap((booking) => booking.seats)
  );
  const seats = seatLayout(coach).map((seat) => ({
    ...seat,
    booked: reserved.has(seat.id) || stableBooked(key, seat.id)
  }));
  return {
    route,
    coach,
    date,
    fare: roundFare(route.baseFare * coach.multiplier),
    seats,
    available: seats.filter((seat) => !seat.booked).length
  };
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 20000) {
        reject(new Error("That request is too large."));
        req.destroy();
      }
    });
    req.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error("Please send valid booking details."));
      }
    });
    req.on("error", reject);
  });
}

function makePnr() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(10);
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
}

function calculateFare(route, coach, seatCount, addons) {
  const perSeat = roundFare(route.baseFare * coach.multiplier);
  const base = perSeat * seatCount;
  const insurance = addons.insurance ? 29 * seatCount : 0;
  const cancellation = addons.cancellation ? 99 : 0;
  const meal = addons.meal ? 149 * seatCount : 0;
  const gst = Math.round(base * 0.05);
  const convenience = 49;
  return {
    perSeat,
    base,
    insurance,
    cancellation,
    meal,
    gst,
    convenience,
    total: base + insurance + cancellation + meal + gst + convenience
  };
}

async function api(req, res, url) {
  if (req.method === "GET" && url.pathname === "/api/health") {
    return json(res, 200, { status: "ok", service: "Panko Roadways booking API" });
  }

  if (req.method === "GET" && url.pathname === "/api/catalog") {
    return json(res, 200, { routes, coaches });
  }

  if (req.method === "GET" && url.pathname === "/api/trips") {
    const route = routes.find((item) => item.id === url.searchParams.get("route"));
    const coach = coaches.find((item) => item.id === url.searchParams.get("coach"));
    const date = url.searchParams.get("date");
    if (!route || !coach || !validDate(date)) {
      return json(res, 400, { error: "Choose a valid route, coach, and travel date." });
    }
    return json(res, 200, tripAvailability(route, coach, date));
  }

  if (req.method === "POST" && url.pathname === "/api/bookings") {
    let body;
    try {
      body = await readBody(req);
    } catch (error) {
      return json(res, 400, { error: error.message });
    }

    const route = routes.find((item) => item.id === body.routeId);
    const coach = coaches.find((item) => item.id === body.coachId);
    const seats = Array.isArray(body.seats) ? [...new Set(body.seats)] : [];
    const name = typeof body.passengerName === "string" ? body.passengerName.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim() : "";
    const phone = typeof body.phone === "string" ? body.phone.replace(/\D/g, "") : "";
    const addons = {
      insurance: Boolean(body.addons?.insurance),
      cancellation: Boolean(body.addons?.cancellation),
      meal: Boolean(body.addons?.meal)
    };

    if (!route || !coach || !validDate(body.date)) return json(res, 400, { error: "The selected trip is no longer valid." });
    if (seats.length < 1 || seats.length > 6) return json(res, 400, { error: "Choose between one and six seats." });
    if (name.length < 2 || name.length > 70) return json(res, 400, { error: "Enter the lead passenger's name." });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(res, 400, { error: "Enter a valid email address." });
    if (phone.length < 10 || phone.length > 13) return json(res, 400, { error: "Enter a valid mobile number." });
    if (!route.boarding.includes(body.boarding) || !route.dropping.includes(body.dropping)) {
      return json(res, 400, { error: "Choose a boarding and drop point for this route." });
    }
    if (!["upi", "card", "netbanking"].includes(body.paymentMethod)) {
      return json(res, 400, { error: "Choose a demo payment method." });
    }

    const bookings = readBookings();
    const trip = tripAvailability(route, coach, body.date, bookings);
    const seatsById = new Map(trip.seats.map((seat) => [seat.id, seat]));
    if (seats.some((seatId) => !seatsById.has(seatId))) return json(res, 400, { error: "One of those seats doesn't belong to this coach." });
    if (seats.some((seatId) => seatsById.get(seatId).booked)) {
      return json(res, 409, { error: "A selected seat was just booked. Refresh the seat map and choose another." });
    }

    const passengers = Array.isArray(body.passengers)
      ? body.passengers.slice(0, seats.length).map((passenger) => String(passenger || "").trim())
      : [];
    while (passengers.length < seats.length) passengers.push(name);
    if (passengers.some((passenger) => passenger.length < 2 || passenger.length > 70)) {
      return json(res, 400, { error: "Enter a name for each selected seat." });
    }

    const fare = calculateFare(route, coach, seats.length, addons);
    const booking = {
      pnr: makePnr(),
      status: "confirmed",
      createdAt: new Date().toISOString(),
      routeId: route.id,
      coachId: coach.id,
      date: body.date,
      seats,
      passengers,
      passengerName: name,
      email,
      phone,
      boarding: body.boarding,
      dropping: body.dropping,
      paymentMethod: body.paymentMethod,
      demoPayment: true,
      addons,
      fare,
      route,
      coach
    };
    bookings.push(booking);
    writeBookings(bookings);
    return json(res, 201, booking);
  }

  const bookingMatch = url.pathname.match(/^\/api\/bookings\/([A-Z0-9]{10})$/);
  if (req.method === "GET" && bookingMatch) {
    const booking = readBookings().find((item) => item.pnr === bookingMatch[1]);
    return booking ? json(res, 200, booking) : json(res, 404, { error: "No trip found for that reference." });
  }

  return notFound(res);
}

function staticFile(req, res, url) {
  const decoded = decodeURIComponent(url.pathname);
  const requested = decoded === "/" ? "/index.html" : decoded;
  const filePath = path.resolve(PUBLIC, `.${requested}`);
  if (!filePath.startsWith(`${PUBLIC}${path.sep}`) && filePath !== path.join(PUBLIC, "index.html")) return notFound(res);
  fs.readFile(filePath, (error, content) => {
    if (error) return notFound(res);
    const type = contentTypes[path.extname(filePath).toLowerCase()] || "application/octet-stream";
    res.writeHead(200, {
      "Content-Type": type,
      "Cache-Control": "no-cache",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin"
    });
    if (req.method === "HEAD") return res.end();
    res.end(content);
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  if (url.pathname.startsWith("/api/")) {
    api(req, res, url).catch(() => json(res, 500, { error: "Something went wrong while saving your trip." }));
  } else if (req.method === "GET" || req.method === "HEAD") {
    staticFile(req, res, url);
  } else {
    json(res, 405, { error: "That method is not available here." });
  }
});

server.listen(PORT, () => {
  console.log(`Panko Roadways is ready at http://localhost:${PORT}`);
});

