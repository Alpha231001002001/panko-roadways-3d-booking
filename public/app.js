(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const state = {
    catalog: null,
    routeId: "blr-goa",
    coachId: "moonliner",
    date: "",
    trips: [],
    trip: null,
    selectedSeats: new Set(),
    activeDeck: "Lower",
    booking: null,
    yaw: -0.52,
    dragging: false,
    pointerX: 0,
    toastTimer: 0,
    searchSequence: 0,
    reduceMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches
  };

  const money = (amount) => `₹ ${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(amount || 0)}`;
  const escapeHTML = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  const shortDate = (dateValue, options = { weekday: "short", day: "numeric", month: "short" }) => new Intl.DateTimeFormat("en-IN", options).format(new Date(`${dateValue}T12:00:00`));
  const addDays = (dateValue, count) => {
    const date = new Date(`${dateValue}T12:00:00`);
    date.setDate(date.getDate() + count);
    return toDateInputValue(date);
  };
  const toDateInputValue = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  const route = () => state.catalog?.routes.find((item) => item.id === state.routeId);
  const coach = () => state.catalog?.coaches.find((item) => item.id === state.coachId);
  const fareFor = (routeItem, coachItem) => Math.max(99, Math.round(routeItem.baseFare * coachItem.multiplier / 10) * 10 - 1);

  function notify(message) {
    const toast = $("#toast");
    toast.textContent = message;
    toast.classList.add("show");
    window.clearTimeout(state.toastTimer);
    state.toastTimer = window.setTimeout(() => toast.classList.remove("show"), 3500);
  }

  async function fetchJSON(url, options = {}) {
    const response = await fetch(url, {
      ...options,
      headers: { ...(options.body ? { "Content-Type": "application/json" } : {}), ...(options.headers || {}) }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Something went wrong. Please try again.");
    return data;
  }

  function init() {
    const now = new Date();
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    state.date = toDateInputValue(tomorrow);
    $("#dateSelect").min = toDateInputValue(now);
    $("#dateSelect").value = state.date;
    $("#copyrightYear").textContent = String(now.getFullYear());
    $("#tripSearch").addEventListener("submit", (event) => {
      event.preventDefault();
      if (!state.catalog) return;
      searchTrips($("#routeSelect").value, $("#dateSelect").value);
    });
    $("#routeSelect").addEventListener("change", (event) => {
      state.routeId = event.target.value;
      updateHeader();
      updateShowcase();
    });
    $("#dateSelect").addEventListener("change", (event) => {
      state.date = event.target.value;
      updateHeader();
    });
    $("#coachPrev").addEventListener("click", () => moveCoach(-1));
    $("#coachNext").addEventListener("click", () => moveCoach(1));
    $("#backToRides").addEventListener("click", () => showSection("#tripSection"));
    $("#backToSeats").addEventListener("click", () => showSection("#seatSection"));
    $("#continueToCheckout").addEventListener("click", openCheckout);
    $("#checkoutForm").addEventListener("submit", submitBooking);
    $("#checkoutForm").addEventListener("change", (event) => {
      if (event.target.matches("input[name=insurance],input[name=cancellation],input[name=meal]")) renderFareSummary();
      if (event.target.matches("input[name=paymentMethod]")) {
        $$(".payment-choice").forEach((item) => item.classList.toggle("selected", $("input", item).checked));
      }
    });
    $("#printTicket").addEventListener("click", () => window.print());
    $("#addCalendar").addEventListener("click", downloadCalendar);
    $("#bookAnother").addEventListener("click", () => {
      state.booking = null;
      state.selectedSeats.clear();
      $("#ticketSection").classList.add("is-hidden");
      searchTrips($("#routeSelect").value, $("#dateSelect").value);
    });
    $("#navMyTrip").addEventListener("click", (event) => {
      event.preventDefault();
      if (state.booking) showSection("#ticketSection");
      else $("#lookupDialog").showModal();
    });
    $("#closeLookup").addEventListener("click", () => $("#lookupDialog").close());
    $("#lookupForm").addEventListener("submit", lookupBooking);
    setupCanvas();
    loadCatalog();
  }

  async function loadCatalog() {
    try {
      state.catalog = await fetchJSON("/api/catalog");
      renderRouteSelect();
      renderFleet();
      renderRouteCards();
      renderCoachPills();
      updateHeader();
      updateShowcase();
      drawScene();
    } catch (error) {
      notify(`Couldn't connect to the booking service: ${error.message}`);
    }
  }

  function renderRouteSelect() {
    $("#routeSelect").innerHTML = state.catalog.routes.map((item) => `<option value="${escapeHTML(item.id)}">${escapeHTML(item.from)} to ${escapeHTML(item.to)}</option>`).join("");
    $("#routeSelect").value = state.routeId;
  }

  function renderFleet() {
    $("#fleetGrid").innerHTML = state.catalog.coaches.map((item, index) => `
      <article class="fleet-card" style="--card-accent:${escapeHTML(item.accent)}" tabindex="0" role="button" data-coach="${escapeHTML(item.id)}" aria-label="Select ${escapeHTML(item.name)} ${escapeHTML(item.type)}">
        <div class="fleet-card-visual"><span class="fleet-card-number">0${index + 1} / 05</span><div class="mini-bus"><i class="mini-wheel w1"></i><i class="mini-wheel w2"></i></div></div>
        <span class="fleet-card-type">${escapeHTML(item.type)}</span>
        <h3>${escapeHTML(item.name)} <span>↗</span></h3>
        <p>${escapeHTML(item.tagline)}</p>
        <div class="fleet-card-foot"><span>${escapeHTML(item.layout)} · ${item.decks > 1 ? "2 decks" : "single deck"}</span><span>✦ PANKO CHOICE</span></div>
      </article>`).join("");
    $$(".fleet-card").forEach((card) => {
      const select = () => selectShowcaseCoach(card.dataset.coach);
      card.addEventListener("click", select);
      card.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") { event.preventDefault(); select(); }
      });
    });
  }

  function renderRouteCards() {
    $("#routeCards").innerHTML = state.catalog.routes.map((item) => `
      <button type="button" class="route-card" data-route="${escapeHTML(item.id)}">
        <span class="route-card-tag"><span></span> PANKO NIGHT SERVICE</span>
        <span class="route-cities">${escapeHTML(item.from)} <i>to</i> ${escapeHTML(item.to)}</span>
        <span class="route-card-meta"><span>${escapeHTML(item.duration)}</span><strong>from ${money(item.baseFare)}</strong></span>
      </button>`).join("");
    $$(".route-card").forEach((card) => card.addEventListener("click", () => {
      state.routeId = card.dataset.route;
      $("#routeSelect").value = state.routeId;
      updateHeader();
      updateShowcase();
      searchTrips(state.routeId, $("#dateSelect").value || state.date);
    }));
  }

  function renderCoachPills() {
    $("#sceneCoachPills").innerHTML = state.catalog.coaches.map((item, index) => `<button type="button" class="scene-pill ${item.id === state.coachId ? "active" : ""}" data-coach="${escapeHTML(item.id)}" aria-label="View ${escapeHTML(item.name)}">0${index + 1} ${escapeHTML(item.name.toUpperCase())}</button>`).join("");
    $$(".scene-pill").forEach((button) => button.addEventListener("click", () => selectShowcaseCoach(button.dataset.coach)));
  }

  function updateHeader() {
    if (!state.catalog) return;
    const selectedRoute = route();
    $("#headerRoute").innerHTML = `${escapeHTML(selectedRoute.from)} <i>to</i> ${escapeHTML(selectedRoute.to)}`;
    $("#headerDate").textContent = state.date ? shortDate(state.date) : "Choose a travel date";
  }

  function updateShowcase() {
    if (!state.catalog) return;
    const selectedCoach = coach();
    const selectedRoute = route();
    const index = state.catalog.coaches.findIndex((item) => item.id === selectedCoach.id);
    document.documentElement.style.setProperty("--coach-accent", selectedCoach.accent);
    $("#sceneCount").textContent = `${String(index + 1).padStart(2, "0")} / 05`;
    $("#sceneCoachName").textContent = selectedCoach.name;
    $("#sceneCoachType").textContent = selectedCoach.type;
    $("#sceneFare").textContent = money(fareFor(selectedRoute, selectedCoach));
    $("#sceneTagline").textContent = selectedCoach.tagline;
    $$(".scene-pill").forEach((pill) => pill.classList.toggle("active", pill.dataset.coach === selectedCoach.id));
    drawScene();
  }

  function moveCoach(direction) {
    if (!state.catalog) return;
    const index = state.catalog.coaches.findIndex((item) => item.id === state.coachId);
    const next = (index + direction + state.catalog.coaches.length) % state.catalog.coaches.length;
    state.coachId = state.catalog.coaches[next].id;
    state.yaw += direction * .06;
    updateShowcase();
  }

  function selectShowcaseCoach(id) {
    if (!state.catalog.coaches.some((item) => item.id === id)) return;
    state.coachId = id;
    updateShowcase();
    notify(`${coach().name} is ready. Choose a route and date to see available seats.`);
  }

  function showSection(selector) {
    const section = $(selector);
    if (section.classList.contains("is-hidden")) section.classList.remove("is-hidden");
    section.scrollIntoView({ behavior: state.reduceMotion ? "auto" : "smooth", block: "start" });
  }

  async function searchTrips(routeId, dateValue) {
    if (!state.catalog) return;
    if (!dateValue) {
      notify("Choose the day you'd like to travel.");
      return;
    }
    state.routeId = routeId;
    state.date = dateValue;
    $("#routeSelect").value = routeId;
    $("#dateSelect").value = dateValue;
    updateHeader();
    updateShowcase();
    state.selectedSeats.clear();
    state.trip = null;
    state.searchSequence += 1;
    const sequence = state.searchSequence;
    $("#tripSummary").innerHTML = `<div class="trip-summary-route"><div class="trip-code"><strong>${escapeHTML(route().from)}</strong><small>${escapeHTML(route().fromCode)} · ${escapeHTML(route().depart)}</small></div><span class="trip-summary-arrow">→</span><div class="trip-code"><strong>${escapeHTML(route().to)}</strong><small>${escapeHTML(route().toCode)} · ${escapeHTML(route().arrive)}</small></div></div><div class="trip-summary-meta"><span class="trip-meta-item"><small>DATE</small><strong>${shortDate(dateValue)}</strong></span><span class="trip-meta-item"><small>DISTANCE</small><strong>${route().distance} km</strong></span><span class="trip-meta-item"><small>ON THE ROAD</small><strong>${escapeHTML(route().duration)}</strong></span></div>`;
    renderDateChoices();
    $("#rideOptions").innerHTML = `<div class="ride-loading">Finding your seats in the evening light…</div>`;
    $("#tripSection").classList.remove("is-hidden");
    $("#seatSection").classList.add("is-hidden");
    $("#checkoutSection").classList.add("is-hidden");
    $("#ticketSection").classList.add("is-hidden");
    showSection("#tripSection");
    try {
      const trips = await Promise.all(state.catalog.coaches.map((item) => fetchJSON(`/api/trips?route=${encodeURIComponent(routeId)}&coach=${encodeURIComponent(item.id)}&date=${encodeURIComponent(dateValue)}`)));
      if (sequence !== state.searchSequence) return;
      state.trips = trips;
      renderRideOptions();
    } catch (error) {
      if (sequence !== state.searchSequence) return;
      $("#rideOptions").innerHTML = `<p class="booking-error">${escapeHTML(error.message)}</p>`;
    }
  }

  function renderDateChoices() {
    const chipDates = Array.from({ length: 7 }, (_, index) => addDays(state.date, index));
    $("#dateChoices").innerHTML = chipDates.map((dateValue) => `<button type="button" class="date-chip ${dateValue === state.date ? "active" : ""}" data-date="${dateValue}"><span>${dateValue === state.date ? "GO" : shortDate(dateValue, { weekday: "short" })}</span><strong>${new Date(`${dateValue}T12:00:00`).getDate()}</strong></button>`).join("");
    $$(".date-chip").forEach((button) => button.addEventListener("click", () => searchTrips(state.routeId, button.dataset.date)));
  }

  function renderRideOptions() {
    const rides = state.trips;
    $("#rideOptions").innerHTML = rides.map((trip, index) => `
      <article class="ride-card" style="--ride-accent:${escapeHTML(trip.coach.accent)}">
        <div class="ride-card-top"><span>0${index + 1} · ${escapeHTML(trip.coach.type.toUpperCase())}</span><span class="ride-rating">✦ PANKO SERVICE</span></div>
        <h3>${escapeHTML(trip.coach.name)}</h3><p>${escapeHTML(trip.coach.tagline)}</p>
        <div class="ride-card-meta"><span><i>◷</i> ${escapeHTML(trip.route.depart)} — ${escapeHTML(trip.route.arrive)}</span><span><i>⌑</i> ${trip.available} places available</span></div>
        <div class="ride-card-bottom"><span class="ride-price"><small>FARE FROM</small><strong>${money(trip.fare)} <small>/ person</small></strong></span><button type="button" class="ride-choose" data-coach="${escapeHTML(trip.coach.id)}">Choose seats <span>→</span></button></div>
      </article>`).join("");
    $$(".ride-choose").forEach((button) => button.addEventListener("click", () => chooseCoachForTrip(button.dataset.coach)));
  }

  async function chooseCoachForTrip(id) {
    const selectedTrip = state.trips.find((item) => item.coach.id === id);
    if (!selectedTrip) return;
    state.coachId = id;
    state.trip = selectedTrip;
    state.selectedSeats.clear();
    state.activeDeck = selectedTrip.coach.decks > 1 ? "Lower" : "Main";
    updateShowcase();
    $("#seatSection").classList.remove("is-hidden");
    $("#checkoutSection").classList.add("is-hidden");
    $("#ticketSection").classList.add("is-hidden");
    renderSeatInterface();
    showSection("#seatSection");
  }

  function shortSeatId(seatId) {
    return seatId.replace(/^[LU]/, "").replace(/^-/, "");
  }

  function renderSeatInterface() {
    const currentCoach = state.trip.coach;
    $("#interiorCoach").textContent = `${currentCoach.name.toUpperCase()} · ${currentCoach.type.toUpperCase()}`;
    $("#deckSwitch").classList.toggle("is-hidden", currentCoach.decks <= 1);
    if (currentCoach.decks > 1) {
      $("#deckSwitch").innerHTML = ["Lower", "Upper"].map((deckName) => `<button type="button" role="tab" class="deck-tab ${deckName === state.activeDeck ? "active" : ""}" aria-selected="${deckName === state.activeDeck}" data-deck="${deckName}">${deckName} deck</button>`).join("");
      $$(".deck-tab").forEach((button) => button.addEventListener("click", () => {
        state.activeDeck = button.dataset.deck;
        renderSeatInterface();
      }));
    }
    const selectedRoute = state.trip.route;
    $("#seatTripInfo").innerHTML = `<div class="seat-route-line"><strong>${escapeHTML(selectedRoute.from)}</strong><span>→</span><strong>${escapeHTML(selectedRoute.to)}</strong></div><div class="seat-info-sub">${shortDate(state.trip.date)} · ${escapeHTML(selectedRoute.depart)} departure · ${escapeHTML(currentCoach.layout)}</div>`;
    $("#seatBaseFare").textContent = money(state.trip.fare);
    $("#seatAvailability").textContent = `${state.trip.available} places free`;
    renderSeatMap();
    renderSelectedSeats();
  }

  function renderSeatMap() {
    const tripSeats = state.trip.seats.filter((seat) => seat.deck === state.activeDeck);
    const rows = new Map();
    tripSeats.forEach((seat) => {
      if (!rows.has(seat.row)) rows.set(seat.row, []);
      rows.get(seat.row).push(seat);
    });
    const isTwoPlusTwo = state.trip.coach.layout.startsWith("2+2");
    const isOnePlusOne = state.trip.coach.layout.startsWith("1+1");
    $("#seatMap").innerHTML = [...rows.entries()].map(([rowNumber, seats]) => {
      const leftColumns = isOnePlusOne ? ["A"] : ["A", "B"];
      const rightColumns = isTwoPlusTwo ? ["C", "D"] : ["C"];
      const left = leftColumns.map((column) => seats.find((seat) => seat.column === column)).filter(Boolean).map(renderSeatButton).join("");
      const right = rightColumns.map((column) => seats.find((seat) => seat.column === column)).filter(Boolean).map(renderSeatButton).join("");
      return `<div class="seat-row" aria-label="Row ${rowNumber}"><div class="seat-group">${left}</div><span class="seat-aisle">AISLE</span><div class="seat-group">${right}</div></div>`;
    }).join("");
    $$(".seat-button").forEach((button) => button.addEventListener("click", () => toggleSeat(button.dataset.seat)));
  }

  function renderSeatButton(seat) {
    const selected = state.selectedSeats.has(seat.id);
    const classNames = ["seat-button", seat.booked ? "is-booked" : "", selected ? "is-selected" : "", seat.window ? "window-seat" : ""].filter(Boolean).join(" ");
    const label = `${seat.booked ? "Taken" : selected ? "Selected" : "Available"} place ${shortSeatId(seat.id)} on ${seat.deck.toLowerCase()} deck, ${money(state.trip.fare)}`;
    return `<button type="button" class="${classNames}" data-seat="${escapeHTML(seat.id)}" aria-pressed="${selected}" aria-label="${escapeHTML(label)}" title="${escapeHTML(label)}" ${seat.booked ? "disabled" : ""}>${escapeHTML(shortSeatId(seat.id))}</button>`;
  }

  function toggleSeat(seatId) {
    if (!state.trip) return;
    const seat = state.trip.seats.find((item) => item.id === seatId);
    if (!seat || seat.booked) return;
    if (state.selectedSeats.has(seatId)) state.selectedSeats.delete(seatId);
    else if (state.selectedSeats.size >= 6) {
      notify("You can choose up to six places in one booking.");
      return;
    } else state.selectedSeats.add(seatId);
    renderSeatMap();
    renderSelectedSeats();
  }

  function renderSelectedSeats() {
    const selected = [...state.selectedSeats];
    $("#selectedCount").textContent = `${selected.length} / 6`;
    $("#selectedSeatList").innerHTML = selected.length ? selected.map((seatId) => `<span class="selected-seat-chip">${escapeHTML(shortSeatId(seatId))}<button type="button" data-remove-seat="${escapeHTML(seatId)}" aria-label="Remove seat ${escapeHTML(shortSeatId(seatId))}">×</button></span>`).join("") : `<p class="empty-seats">No seats selected yet.</p>`;
    $$("[data-remove-seat]").forEach((button) => button.addEventListener("click", () => toggleSeat(button.dataset.removeSeat)));
    $("#continueToCheckout").disabled = selected.length === 0;
  }

  function openCheckout() {
    if (!state.trip || state.selectedSeats.size === 0) return;
    const passengers = [...state.selectedSeats];
    $("#passengerFields").innerHTML = passengers.map((seatId, index) => `<label class="input-label">Passenger ${index + 1} · seat ${escapeHTML(shortSeatId(seatId))}<input name="passengerName" type="text" maxlength="70" autocomplete="name" placeholder="Full name" required></label>`).join("");
    const selectedRoute = state.trip.route;
    $("#boardingSelect").innerHTML = selectedRoute.boarding.map((point, index) => `<option value="${escapeHTML(point)}" ${index === 0 ? "selected" : ""}>${escapeHTML(point)}</option>`).join("");
    $("#droppingSelect").innerHTML = selectedRoute.dropping.map((point, index) => `<option value="${escapeHTML(point)}" ${index === 1 ? "selected" : ""}>${escapeHTML(point)}</option>`).join("");
    $("#checkoutForm").reset();
    $$(".payment-choice").forEach((item) => item.classList.toggle("selected", $("input", item).checked));
    renderCheckoutTripInfo();
    renderFareSummary();
    $("#checkoutSection").classList.remove("is-hidden");
    showSection("#checkoutSection");
  }

  function renderCheckoutTripInfo() {
    const selectedRoute = state.trip.route;
    const selectedCoach = state.trip.coach;
    const selectedSeats = [...state.selectedSeats].map(shortSeatId).join(", ");
    $("#checkoutTripInfo").innerHTML = `<div class="checkout-trip-title"><strong>${escapeHTML(selectedRoute.from)} <span style="color:var(--mint)">→</span> ${escapeHTML(selectedRoute.to)}</strong><span>${escapeHTML(selectedCoach.name)}</span></div><div class="checkout-trip-sub">${shortDate(state.trip.date)} · ${escapeHTML(selectedRoute.depart)} · ${escapeHTML(selectedCoach.type)}<br>${state.selectedSeats.size} place${state.selectedSeats.size === 1 ? "" : "s"}: ${escapeHTML(selectedSeats)}</div>`;
  }

  function currentAddons() {
    const form = $("#checkoutForm");
    return {
      insurance: $("input[name=insurance]", form).checked,
      cancellation: $("input[name=cancellation]", form).checked,
      meal: $("input[name=meal]", form).checked
    };
  }

  function renderFareSummary() {
    if (!state.trip) return;
    const count = state.selectedSeats.size;
    const addons = currentAddons();
    const base = state.trip.fare * count;
    const insurance = addons.insurance ? 29 * count : 0;
    const cancellation = addons.cancellation ? 99 : 0;
    const meal = addons.meal ? 149 * count : 0;
    const gst = Math.round(base * .05);
    const convenience = 49;
    const lines = [
      [`${count} seat${count === 1 ? "" : "s"} × ${money(state.trip.fare)}`, base],
      ...(addons.insurance ? [["Travel cover", insurance]] : []),
      ...(addons.cancellation ? [["Flexible cancellation", cancellation]] : []),
      ...(addons.meal ? [["Dinner box", meal]] : []),
      ["GST · 5%", gst],
      ["Booking fee", convenience]
    ];
    $("#fareLines").innerHTML = lines.map(([label, value]) => `<div class="fare-line"><span>${escapeHTML(label)}</span><strong>${money(value)}</strong></div>`).join("");
    $("#fareTotal").textContent = money(base + insurance + cancellation + meal + gst + convenience);
  }

  async function submitBooking(event) {
    event.preventDefault();
    if (!state.trip || state.selectedSeats.size === 0) return;
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    const passengerNames = data.getAll("passengerName").map((value) => String(value).trim());
    const payload = {
      routeId: state.trip.route.id,
      coachId: state.trip.coach.id,
      date: state.trip.date,
      seats: [...state.selectedSeats],
      passengers: passengerNames,
      passengerName: passengerNames[0],
      email: String(data.get("email") || "").trim(),
      phone: String(data.get("phone") || "").trim(),
      boarding: data.get("boarding"),
      dropping: data.get("dropping"),
      paymentMethod: data.get("paymentMethod"),
      addons: currentAddons()
    };
    const button = $("#payButton");
    button.disabled = true;
    button.innerHTML = "Confirming your journey <span>…</span>";
    try {
      const booking = await fetchJSON("/api/bookings", { method: "POST", body: JSON.stringify(payload) });
      state.booking = booking;
      notify("Your demo booking is confirmed. Getting the ticket ready…");
      await new Promise((resolve) => window.setTimeout(resolve, state.reduceMotion ? 80 : 900));
      renderTicket();
      $("#checkoutSection").classList.add("is-hidden");
      $("#ticketSection").classList.remove("is-hidden");
      showSection("#ticketSection");
    } catch (error) {
      notify(error.message);
      if (error.message.includes("just booked")) {
        try {
          const refreshed = await fetchJSON(`/api/trips?route=${encodeURIComponent(state.trip.route.id)}&coach=${encodeURIComponent(state.trip.coach.id)}&date=${encodeURIComponent(state.trip.date)}`);
          state.trip = refreshed;
          state.selectedSeats.clear();
          renderSeatInterface();
          $("#checkoutSection").classList.add("is-hidden");
          showSection("#seatSection");
        } catch { /* Keep the original booking page visible when the refresh is unavailable. */ }
      }
    } finally {
      button.disabled = false;
      button.innerHTML = "Confirm my trip <span>→</span>";
    }
  }

  async function lookupBooking(event) {
    event.preventDefault();
    const input = $("input[name=pnr]", event.currentTarget);
    const pnr = input.value.trim().toUpperCase();
    try {
      const booking = await fetchJSON(`/api/bookings/${encodeURIComponent(pnr)}`);
      state.booking = booking;
      state.routeId = booking.routeId;
      state.coachId = booking.coachId;
      state.date = booking.date;
      updateHeader();
      updateShowcase();
      renderTicket();
      $("#lookupDialog").close();
      $("#ticketSection").classList.remove("is-hidden");
      showSection("#ticketSection");
    } catch (error) {
      notify(error.message);
      input.focus();
    }
  }

  function qrMarkup(seed) {
    const size = 9;
    const cells = [];
    const finders = [[0, 0], [0, 6], [6, 0]];
    for (let row = 0; row < size; row += 1) {
      for (let col = 0; col < size; col += 1) {
        const finder = finders.some(([top, left]) => row >= top && row < top + 3 && col >= left && col < left + 3 && (row === top || row === top + 2 || col === left || col === left + 2));
        const char = seed.charCodeAt((row * size + col) % seed.length);
        const on = finder || ((char + row * 9 + col * 13) % 3 === 0);
        cells.push(`<span class="${on ? "on" : ""}"></span>`);
      }
    }
    return `<div class="qr-mark" aria-label="Booking QR pattern">${cells.join("")}</div>`;
  }

  function barcodeMarkup(seed) {
    return `<div class="barcode" aria-label="Ticket barcode">${Array.from({ length: 34 }, (_, index) => {
      const code = seed.charCodeAt(index % seed.length) + index * 7;
      return `<i style="width:${code % 3 === 0 ? 3 : 1}px;opacity:${code % 4 === 0 ? .65 : 1}"></i>`;
    }).join("")}</div>`;
  }

  function renderTicket() {
    const booking = state.booking;
    const selectedRoute = booking.route;
    const selectedCoach = booking.coach;
    const shortSeats = booking.seats.map(shortSeatId).join(", ");
    $("#confirmationSubline").textContent = `Ticket sent to ${booking.email}. Keep PNR ${booking.pnr} close.`;
    $("#ticketCard").innerHTML = `
      <div class="ticket-main">
        <div class="ticket-brand-row"><span class="ticket-brand"><span class="ticket-logo">PR.</span> PANKO ROADWAYS</span><span class="ticket-confirmed">● BOOKING CONFIRMED</span></div>
        <div class="ticket-route"><div class="ticket-city"><small>${escapeHTML(selectedRoute.fromCode)} · ${escapeHTML(selectedRoute.depart)}</small><strong>${escapeHTML(selectedRoute.from)}</strong><span>${escapeHTML(booking.boarding)}</span></div><div class="ticket-route-track"><span>✳</span></div><div class="ticket-city"><small>${escapeHTML(selectedRoute.toCode)} · ${escapeHTML(selectedRoute.arrive)}</small><strong>${escapeHTML(selectedRoute.to)}</strong><span>${escapeHTML(booking.dropping)}</span></div></div>
        <div class="ticket-facts"><span class="ticket-fact"><small>Travel date</small><strong>${shortDate(booking.date, { weekday: "short", day: "numeric", month: "long", year: "numeric" })}</strong></span><span class="ticket-fact"><small>Coach</small><strong>${escapeHTML(selectedCoach.name)}</strong></span><span class="ticket-fact"><small>Seat${booking.seats.length > 1 ? "s" : ""}</small><strong>${escapeHTML(shortSeats)}</strong></span><span class="ticket-fact"><small>Fare paid</small><strong>${money(booking.fare.total)}</strong></span></div>
        <div class="ticket-passengers"><span class="ticket-passenger-copy"><small>PASSENGER${booking.passengers.length > 1 ? "S" : ""}</small><strong>${booking.passengers.map(escapeHTML).join(" · ")}</strong></span><span class="ticket-passenger-copy"><small>CONTACT</small><strong>${escapeHTML(booking.phone)} · ${escapeHTML(booking.email)}</strong></span></div>
      </div>
      <aside class="ticket-stub"><span class="ticket-pnr-label">BOOKING REFERENCE</span><strong class="ticket-pnr">${escapeHTML(booking.pnr)}</strong>${qrMarkup(`${booking.pnr}${booking.routeId}${booking.seats.join("")}`)}<small>Show this ticket to your Panko host when you board.</small>${barcodeMarkup(booking.pnr)}</aside>`;
  }

  function downloadCalendar() {
    if (!state.booking) return;
    const booking = state.booking;
    const start = new Date(`${booking.date}T${booking.route.depart}:00+05:30`);
    const end = new Date(start.getTime() + Number(booking.route.duration.match(/\d+/)?.[0] || 6) * 3600000 + Number(booking.route.duration.match(/h\s*(\d+)/)?.[1] || 0) * 60000);
    const formatICS = (date) => date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
    const title = `Panko Roadways: ${booking.route.from} to ${booking.route.to}`;
    const description = `PNR ${booking.pnr}. Coach ${booking.coach.name}. Seats ${booking.seats.map(shortSeatId).join(", ")}. Board at ${booking.boarding}.`;
    const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Panko Roadways//Trip Ticket//EN", "BEGIN:VEVENT", `UID:${booking.pnr}@pankoroadways.local`, `DTSTAMP:${formatICS(new Date())}`, `DTSTART:${formatICS(start)}`, `DTEND:${formatICS(end)}`, `SUMMARY:${title}`, `DESCRIPTION:${description.replace(/,/g, "\\,")}`, "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `PANKO-${booking.pnr}.ics`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  function setupCanvas() {
    const canvas = $("#busScene");
    const scene = $("#showroomScene");
    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(canvas.clientWidth * ratio);
      canvas.height = Math.round(canvas.clientHeight * ratio);
      drawScene();
    };
    new ResizeObserver(resize).observe(scene);
    canvas.addEventListener("pointerdown", (event) => {
      state.dragging = true;
      state.pointerX = event.clientX;
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener("pointermove", (event) => {
      if (!state.dragging) return;
      const delta = event.clientX - state.pointerX;
      state.pointerX = event.clientX;
      state.yaw += delta * .008;
      drawScene();
    });
    const endDrag = () => { state.dragging = false; };
    canvas.addEventListener("pointerup", endDrag);
    canvas.addEventListener("pointercancel", endDrag);
    canvas.addEventListener("keydown", (event) => {
      if (event.key === "ArrowLeft") { event.preventDefault(); moveCoach(-1); }
      if (event.key === "ArrowRight") { event.preventDefault(); moveCoach(1); }
    });
    window.addEventListener("resize", resize, { passive: true });
  }

  function drawScene() {
    const canvas = $("#busScene");
    if (!canvas || !canvas.width || !state.catalog) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = canvas.width / ratio;
    const height = canvas.height / ratio;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    const selectedCoach = coach();
    const unit = Math.min(width * .078, height * .158);
    const cx = width * .515;
    const baseY = height * .695;
    const cos = Math.cos(state.yaw);
    const sin = Math.sin(state.yaw);
    const project = (x, y, z) => {
      const along = x * cos - y * sin;
      const depth = x * sin + y * cos;
      const perspective = 1 - depth * .012;
      return [cx + along * unit * perspective, baseY + depth * unit * .28 - z * unit * .71];
    };
    const polygon = (points, fill, stroke = null, lineWidth = 1) => {
      context.beginPath();
      points.forEach((point, index) => {
        const [x, y] = project(...point);
        if (index === 0) context.moveTo(x, y); else context.lineTo(x, y);
      });
      context.closePath();
      context.fillStyle = fill;
      context.fill();
      if (stroke) { context.strokeStyle = stroke; context.lineWidth = lineWidth; context.stroke(); }
    };
    const line3D = (points, color, lineWidth = 1, glow = 0) => {
      context.save();
      context.beginPath();
      points.forEach((point, index) => {
        const [x, y] = project(...point);
        if (index === 0) context.moveTo(x, y); else context.lineTo(x, y);
      });
      context.strokeStyle = color;
      context.lineWidth = lineWidth;
      if (glow) { context.shadowColor = color; context.shadowBlur = glow; }
      context.stroke();
      context.restore();
    };
    const shade = (color, amount) => {
      const value = color.replace("#", "");
      const parts = [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16));
      return `rgb(${parts.map((part) => Math.max(0, Math.min(255, Math.round(part * amount)))).join(",")})`;
    };
    const accent = selectedCoach.accent;
    const paint = selectedCoach.paint;
    const sideFinish = context.createLinearGradient(0, height * .34, 0, height * .75);
    sideFinish.addColorStop(0, shade(paint, 1.5));
    sideFinish.addColorStop(.18, shade(paint, 1.2));
    sideFinish.addColorStop(.55, shade(paint, .94));
    sideFinish.addColorStop(.82, shade(paint, .71));
    sideFinish.addColorStop(1, shade(paint, .49));
    const noseFinish = context.createLinearGradient(width * .43, height * .35, width * .67, height * .63);
    noseFinish.addColorStop(0, shade(paint, 1.5));
    noseFinish.addColorStop(.47, shade(paint, 1.02));
    noseFinish.addColorStop(1, shade(paint, .65));
    const glassFinish = context.createLinearGradient(0, height * .34, 0, height * .56);
    glassFinish.addColorStop(0, "#173c47");
    glassFinish.addColorStop(.45, "#081e28");
    glassFinish.addColorStop(1, "#07171d");

    function drawWheel(x, y, z, visible = true) {
      const center = project(x, y, z);
      const depth = x * sin + y * cos;
      const scale = 1 - depth * .012;
      const rx = unit * .37 * scale;
      const ry = unit * .39 * scale;
      context.save();
      context.translate(center[0], center[1]);
      context.rotate(-.055);
      const tyre = context.createRadialGradient(-rx * .28, -ry * .33, 1, 0, 0, rx * 1.12);
      tyre.addColorStop(0, "#2a3331");
      tyre.addColorStop(.6, "#111918");
      tyre.addColorStop(1, "#050a0b");
      context.fillStyle = tyre;
      context.beginPath(); context.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); context.fill();
      context.strokeStyle = "rgba(166,180,168,.5)";
      context.lineWidth = Math.max(1, unit * .025);
      context.stroke();
      if (visible) {
        context.strokeStyle = "rgba(121,142,131,.25)";
        context.lineWidth = .7;
        for (let spoke = 0; spoke < 12; spoke += 1) {
          const angle = spoke * Math.PI / 6;
          context.beginPath();
          context.moveTo(Math.cos(angle) * rx * .86, Math.sin(angle) * ry * .86);
          context.lineTo(Math.cos(angle) * rx * .96, Math.sin(angle) * ry * .96);
          context.stroke();
        }
      }
      const rim = context.createRadialGradient(-rx * .24, -ry * .28, 1, 0, 0, rx * .63);
      rim.addColorStop(0, "#d1d0bb");
      rim.addColorStop(.25, "#78857e");
      rim.addColorStop(.72, "#36413c");
      rim.addColorStop(1, "#101817");
      context.fillStyle = rim;
      context.beginPath(); context.ellipse(0, 0, rx * .58, ry * .57, 0, 0, Math.PI * 2); context.fill();
      context.strokeStyle = "rgba(225,231,210,.62)";
      context.lineWidth = .8;
      context.beginPath(); context.ellipse(0, 0, rx * .42, ry * .41, 0, 0, Math.PI * 2); context.stroke();
      context.strokeStyle = "rgba(199,211,194,.53)";
      context.lineWidth = .65;
      for (let spoke = 0; spoke < 8; spoke += 1) {
        const angle = spoke * Math.PI / 4;
        context.beginPath();
        context.moveTo(Math.cos(angle) * rx * .12, Math.sin(angle) * ry * .12);
        context.lineTo(Math.cos(angle) * rx * .39, Math.sin(angle) * ry * .38);
        context.stroke();
      }
      context.fillStyle = "#c1c6b2";
      context.beginPath(); context.ellipse(0, 0, rx * .115, ry * .12, 0, 0, Math.PI * 2); context.fill();
      context.restore();
    }

    // Soft ground contact and a coach-shaped reflection pool.
    context.save();
    context.translate(width * .52, height * .77);
    context.rotate(-.045);
    context.scale(1, .18);
    const shadow = context.createRadialGradient(0, 0, unit * 1.2, 0, 0, unit * 6.2);
    shadow.addColorStop(0, "rgba(1,8,11,.78)");
    shadow.addColorStop(.58, "rgba(1,8,11,.28)");
    shadow.addColorStop(1, "rgba(1,8,11,0)");
    context.fillStyle = shadow;
    context.beginPath(); context.ellipse(0, 0, unit * 6.3, unit * 1.8, 0, 0, Math.PI * 2); context.fill();
    context.restore();

    // Distant wheels sit behind the body, just as they do on a real coach.
    drawWheel(-3.3, 1.56, .43, false);
    drawWheel(3.2, 1.56, .43, false);

    // Rear cap, upper shell, and roof with soft metallic shading.
    polygon([[-5.1, 1.54, .49], [4.37, 1.54, .49], [4.92, 1.54, .85], [4.92, 1.54, 2.72], [4.34, 1.54, 3.19], [-4.76, 1.54, 3.19], [-5.1, 1.54, 2.86]], shade(paint, .54), "rgba(189,214,193,.2)");
    polygon([[-4.76, -1.52, 3.2], [4.34, -1.52, 3.2], [4.34, 1.54, 3.2], [-4.76, 1.54, 3.2]], shade(paint, 1.4), "rgba(208,225,202,.25)");
    polygon([[-4.55, -1.23, 3.23], [4.02, -1.23, 3.23], [4.02, 1.25, 3.23], [-4.55, 1.25, 3.23]], shade(paint, 1.58), "rgba(210,226,204,.27)");
    // Near-side bodywork uses a tall coach silhouette, bright shoulders, and sculpted lower skirt.
    polygon([[-5.1, -1.54, .52], [4.4, -1.54, .52], [4.92, -1.54, .87], [4.92, -1.54, 2.75], [4.34, -1.54, 3.2], [-4.76, -1.54, 3.2], [-5.1, -1.54, 2.88]], sideFinish, "rgba(196,219,199,.38)", 1.15);
    polygon([[-5.04, -1.558, .83], [4.42, -1.558, .83], [4.92, -1.558, 1.06], [4.92, -1.558, 1.28], [-5.04, -1.558, 1.28]], shade(accent, .58), "rgba(255,239,198,.24)", .65);
    polygon([[-4.9, -1.57, 1.34], [4.73, -1.57, 1.34], [4.87, -1.57, 1.39], [-4.9, -1.57, 1.39]], accent);
    polygon([[-4.95, -1.57, .57], [4.34, -1.57, .57], [4.56, -1.57, .78], [-4.95, -1.57, .78]], shade(paint, .52), "rgba(215,224,206,.22)", .7);
    // Wheel wells are recessed into the side skirt before their tyres are painted in.
    [-3.3, 3.2].forEach((x) => {
      const [wheelX, wheelY] = project(x, -1.585, .45);
      context.save();
      context.fillStyle = "#071316";
      context.strokeStyle = "rgba(195,212,196,.32)";
      context.lineWidth = 1;
      context.beginPath(); context.ellipse(wheelX, wheelY, unit * .47, unit * .47, 0, Math.PI, Math.PI * 2); context.lineTo(wheelX - unit * .47, wheelY + unit * .17); context.closePath(); context.fill(); context.stroke();
      context.restore();
    });
    // Panel joins, baggage doors, and chrome rails add useful scale cues.
    [-2.25, -.95, .28, 1.5].forEach((x) => {
      line3D([[x, -1.568, .86], [x, -1.568, 1.26]], "rgba(12,28,29,.46)", .8);
      line3D([[x + .045, -1.57, .89], [x + .045, -1.57, 1.22]], "rgba(222,228,207,.15)", .55);
      polygon([[x + .09, -1.575, 1.06], [x + .22, -1.575, 1.06], [x + .22, -1.575, 1.09], [x + .09, -1.575, 1.09]], "rgba(222,228,207,.45)");
    });
    line3D([[-4.87, -1.566, 2.98], [3.95, -1.566, 3.02]], "rgba(227,236,219,.23)", 1.15);

    // Individual panoramic panes have dark gaskets, subtle reflections, and warm cabin light.
    const windowStarts = [-4.47, -3.29, -2.11, -.93, .25, 1.43, 2.61];
    windowStarts.forEach((x, index) => {
      const pane = [[x, -1.578, 1.79], [x + .96, -1.578, 1.79], [x + .96, -1.578, 2.68], [x + .74, -1.578, 2.91], [x, -1.578, 2.91]];
      polygon(pane, "#07171d", "rgba(211,230,215,.37)", .8);
      polygon([[x + .055, -1.584, 1.86], [x + .9, -1.584, 1.86], [x + .9, -1.584, 2.64], [x + .7, -1.584, 2.84], [x + .055, -1.584, 2.84]], glassFinish, "rgba(87,138,141,.28)", .55);
      polygon([[x + .08, -1.59, 2.69], [x + .52, -1.59, 2.7], [x + .23, -1.59, 2.81], [x + .08, -1.59, 2.8]], "rgba(177,218,204,.24)");
      polygon([[x + .63, -1.59, 1.9], [x + .87, -1.59, 1.9], [x + .87, -1.59, 2.1], [x + .63, -1.59, 2.1]], "rgba(150,195,183,.1)");
      if (selectedCoach.decks > 1 && index < 6) {
        polygon([[x + .1, -1.59, 1.98], [x + .85, -1.59, 1.98], [x + .85, -1.59, 2.035], [x + .1, -1.59, 2.035]], shade(accent, .58));
        const light = project(x + .44, -1.592, 2.61);
        context.save(); context.fillStyle = "rgba(244,197,132,.75)"; context.shadowColor = "#e9b77d"; context.shadowBlur = 5;
        context.beginPath(); context.ellipse(light[0], light[1], 2.1, 1.2, 0, 0, Math.PI * 2); context.fill(); context.restore();
      }
      if (index < windowStarts.length - 1) line3D([[x + 1.02, -1.58, 1.78], [x + 1.02, -1.58, 2.81]], "rgba(216,228,211,.38)", .7);
    });
    // Front entry doors include a glazed upper panel, seams, and illuminated step wells.
    polygon([[3.72, -1.59, .92], [4.57, -1.59, .92], [4.57, -1.59, 2.72], [4.18, -1.59, 3.02], [3.72, -1.59, 3.02]], "#10282b", "rgba(217,231,214,.52)", 1);
    polygon([[3.79, -1.598, 2.15], [4.48, -1.598, 2.15], [4.48, -1.598, 2.68], [4.14, -1.598, 2.91], [3.79, -1.598, 2.91]], glassFinish, "rgba(182,218,204,.33)", .7);
    polygon([[3.83, -1.6, .96], [4.48, -1.6, .96], [4.48, -1.6, 1.16], [3.83, -1.6, 1.16]], shade(accent, .52));
    line3D([[4.16, -1.605, .99], [4.16, -1.605, 2.82]], "rgba(219,231,215,.5)", .7);
    polygon([[3.88, -1.65, .73], [4.54, -1.65, .73], [4.54, -1.65, .79], [3.88, -1.65, .79]], "#a5c9b4");
    polygon([[-4.62, -1.59, 1.68], [-2.38, -1.59, 1.68], [-2.38, -1.59, 1.74], [-4.62, -1.59, 1.74]], "rgba(6,26,28,.83)");
    const wordmark = project(-4.47, -1.6, 1.76);
    context.save();
    context.translate(wordmark[0], wordmark[1]);
    context.scale(.92, .92);
    context.fillStyle = "#d7e7d6";
    context.font = "700 7px 'DM Sans', Arial";
    context.fillText("PANKO", 0, 0);
    context.fillStyle = "rgba(220,234,217,.73)";
    context.font = "500 4.4px 'DM Mono', monospace";
    context.fillText("ROADWAYS", 0, 7);
    context.restore();

    // A swept coach nose, panoramic split windscreen, and deep front fascia.
    polygon([[4.92, -1.54, .85], [4.92, 1.54, .85], [4.92, 1.54, 2.74], [4.92, .96, 3.2], [4.92, -.97, 3.2], [4.92, -1.54, 2.75]], noseFinish, "rgba(221,231,214,.48)", 1.1);
    polygon([[4.94, -1.14, 2.72], [4.94, 1.14, 2.72], [4.94, .86, 3.08], [4.94, -.86, 3.08]], "#081c25", "rgba(187,218,205,.63)", 1.1);
    polygon([[4.946, -.78, 2.99], [4.946, -.12, 2.99], [4.946, -.12, 3.06], [4.946, -.75, 3.06]], "rgba(183,220,207,.23)");
    polygon([[4.946, .18, 2.99], [4.946, .78, 2.99], [4.946, .72, 3.05], [4.946, .18, 3.05]], "rgba(183,220,207,.14)");
    line3D([[4.95, 0, 2.73], [4.95, 0, 3.07]], "rgba(188,218,205,.4)", .8);
    line3D([[4.951, -.81, 2.76], [4.951, -.31, 2.79]], "rgba(177,205,194,.5)", .75);
    line3D([[4.951, .28, 2.79], [4.951, .82, 2.76]], "rgba(177,205,194,.5)", .75);
    // Route board and canopy brow.
    const routeLabel = `${route().fromCode}  ·  ${route().toCode}`;
    polygon([[4.956, -.55, 3.1], [4.956, .55, 3.1], [4.956, .44, 3.17], [4.956, -.44, 3.17]], "#143936", "rgba(225,228,196,.28)", .55);
    const board = project(4.96, -.46, 3.125);
    context.fillStyle = accent;
    context.font = "500 4.4px 'DM Mono', monospace";
    context.fillText(routeLabel, board[0], board[1]);
    // Bumper, intake grille, number plate, and headlamp units.
    polygon([[4.96, -1.16, .97], [4.96, 1.16, .97], [4.96, .99, 1.28], [4.96, -.99, 1.28]], shade(paint, .43), "rgba(201,217,200,.4)", .8);
    polygon([[4.975, -.45, 1.13], [4.975, .45, 1.13], [4.975, .39, 1.28], [4.975, -.39, 1.28]], "#091518", "rgba(145,172,159,.42)", .7);
    for (let grille = 0; grille < 5; grille += 1) {
      const y = -.32 + grille * .16;
      line3D([[4.98, y, 1.16], [4.98, y, 1.24]], "rgba(160,182,168,.43)", .55);
    }
    polygon([[4.98, -.28, 1.02], [4.98, .28, 1.02], [4.98, .25, 1.09], [4.98, -.25, 1.09]], "#b8c7b5", "rgba(242,245,223,.55)", .55);
    const plate = project(4.982, -.18, 1.055);
    context.fillStyle = "#19322d"; context.font = "600 3.8px 'DM Mono', monospace"; context.fillText("PR 01", plate[0], plate[1]);
    [-.96, .96].forEach((y) => {
      const [x, py] = project(4.99, y, 1.51);
      context.save();
      context.fillStyle = "#13221e";
      context.strokeStyle = "rgba(216,230,203,.48)";
      context.lineWidth = .8;
      context.beginPath(); context.ellipse(x, py, 8, 4.3, -.1, 0, Math.PI * 2); context.fill(); context.stroke();
      const headlight = context.createLinearGradient(x - 5, py, x + 5, py);
      headlight.addColorStop(0, "#e6e5c7"); headlight.addColorStop(.55, "#f2efca"); headlight.addColorStop(1, accent);
      context.shadowColor = accent; context.shadowBlur = 11; context.fillStyle = headlight;
      context.beginPath(); context.ellipse(x, py, 5.4, 1.9, -.1, 0, Math.PI * 2); context.fill();
      context.restore();
    });
    // Mirrors, corner markers, axle wheels, and orange side reflectors.
    line3D([[4.15, -1.58, 2.51], [4.19, -1.88, 2.54], [4.29, -1.96, 2.52]], "rgba(190,210,194,.76)", 1.1);
    polygon([[4.25, -1.98, 2.38], [4.53, -1.98, 2.38], [4.56, -1.98, 2.57], [4.3, -1.98, 2.59]], "#142224", "rgba(220,233,215,.65)", .9);
    [-4.22, -2.78, -1.32, .12, 1.61, 2.92].forEach((x) => {
      const marker = project(x, -1.59, 1.02);
      context.save();
      context.fillStyle = "#f2b66c"; context.shadowColor = "#e9a96c"; context.shadowBlur = 5;
      context.beginPath(); context.ellipse(marker[0], marker[1], 2.5, 1.45, 0, 0, Math.PI * 2); context.fill();
      context.restore();
    });
    line3D([[-4.87, -1.57, .68], [4.6, -1.57, .68]], "rgba(211,225,207,.32)", .8);
    drawWheel(-3.3, -1.6, .45, true);
    drawWheel(3.2, -1.6, .45, true);
  }

  init();
})();

