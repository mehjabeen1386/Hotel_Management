(() => {
  const app = document.getElementById("app");
  const modalRoot = document.getElementById("modal-root");
  const state = { user: null, data: null, page: "dashboard", search: "", status: "All statuses", busy: false };

  const routes = {
    dashboard: { title: "Dashboard", heading: "A little look around", description: "Here’s what’s happening at your property today." },
    reservations: { title: "Reservations", heading: "Every stay, taken care of.", description: "A clear view of upcoming stays and the people behind them." },
    rooms: { title: "Rooms", heading: "A room for every kind of stay.", description: "Keep an eye on your room types, rates, and readiness." },
    guests: { title: "Guests", heading: "Good to see you again.", description: "Get to know the people who make every stay special." },
    team: { title: "Your team", heading: "The people behind the welcome.", description: "Meet the thoughtful people looking after every detail." },
    reports: { title: "Reports", heading: "Small details. Big picture.", description: "A considered snapshot of how your property is doing." },
    settings: { title: "Settings", heading: "Make this place your own.", description: "A few details that make MehStay feel like your home." },
    trash: { title: "Recycle bin", heading: "A second chance for your records.", description: "Restore something you removed, or delete it permanently." }
  };

  const paths = {
    dashboard: "M3 10.5 12 3l9 7.5M5 9v11h14V9M9 20v-6h6v6",
    reservations: "M8 3v3m8-3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13H4V6a1 1 0 0 1 1-1Z",
    rooms: "M3 20V5m0 11h18v4M3 13h18v3M6 13V9a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v4m0-3h4a3 3 0 0 1 3 3",
    guests: "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m6-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm6-7.8a4 4 0 0 1 0 7.6m5 10v-2a4 4 0 0 0-3-3.87",
    team: "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m6-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm9-5v6m-3-3h6",
    reports: "M3 3v18h18M8 15v3m5-8v8m5-13v13",
    settings: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-5v2m0 14v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M3 12h2m14 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42",
    search: "m20 20-4.2-4.2M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Z",
    bell: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0",
    menu: "M4 7h16M4 12h16M4 17h16",
    logout: "M10 17l5-5-5-5m5 5H3m9-9h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7",
    arrow: "M5 12h14m-6-6 6 6-6 6",
    plus: "M12 5v14m-7-7h14",
    more: "M5 12h.01M12 12h.01M19 12h.01",
    check: "m5 12 4 4L19 6",
    close: "m18 6-12 12M6 6l12 12",
    lock: "M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4",
    calendar: "M8 3v3m8-3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13H4V6a1 1 0 0 1 1-1Z",
    bed: "M3 20V5m0 11h18v4M3 13h18v3M6 13V9a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v4",
    spark: "m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Zm7 12 .95 2.05L22 18l-2.05.95L19 21l-.95-2.05L16 18l2.05-.95L19 15Z",
    trash: "M3 6h18m-2 0-.9 14H5.9L5 6m4 0V4h6v2m-5 4v6m4-6v6",
    restore: "M3 12a9 9 0 1 0 2.64-6.36L3 8m0-5v5h5m4-1v5l4 2"
  };

  function icon(name, size = 18) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name] || paths.spark}"/></svg>`;
  }

  function applyWebsiteTheme(color) {
    if (!/^#[0-9a-f]{6}$/i.test(color)) return;
    const channels = color.slice(1).match(/.{2}/g).map(channel => parseInt(channel, 16));
    const normalized = channels.map(channel => channel / 255);
    const luminance = normalized.map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
      .reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
    const light = luminance > 0.4;
    const makeHex = values => `#${values.map(channel => Math.round(channel).toString(16).padStart(2, "0")).join("")}`;
    const darken = amount => makeHex(channels.map(channel => channel * amount));
    const hoverChannels = channels.map(channel => channel * 0.84);
    const hoverNormalized = hoverChannels.map(channel => channel / 255);
    const hoverLuminance = hoverNormalized.map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
      .reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
    const tint = `#${channels.map(channel => Math.round(channel * 0.045 + 255 * 0.955).toString(16).padStart(2, "0")).join("")}`;
    app.style.setProperty("--forest", color);
    app.style.setProperty("--forest-soft", darken(0.84));
    app.style.setProperty("--theme-foreground", light ? "#1d2723" : "#ffffff");
    app.style.setProperty("--theme-foreground-hover", hoverLuminance > 0.4 ? "#1d2723" : "#ffffff");
    app.style.setProperty("--theme-link", light ? darken(0.55) : color);
    app.style.setProperty("--theme-outline", light ? darken(0.55) : color);
    app.style.setProperty("--theme-focus-bg", tint);
    app.style.setProperty("--canvas", tint);
  }
  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  }
  function initials(value) {
    return String(value || "").trim().split(/\s+/).slice(0, 2).map(word => word[0] || "").join("").toUpperCase();
  }
  function money(value) {
    const currency = state.user?.currency || "USD";
    try {
      return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(Number(value) || 0);
    } catch {
      return `${currency} ${(Number(value) || 0).toFixed(2)}`;
    }
  }
  function localDate(date = new Date()) {
    const adjusted = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return adjusted.toISOString().slice(0, 10);
  }
  function prettyDate(value, options = { month: "short", day: "numeric" }) {
    if (!value) return "—";
    return new Intl.DateTimeFormat("en-US", options).format(new Date(`${value}T12:00:00`));
  }
  function statusClass(status) {
    return String(status || "").toLowerCase().replace(/\s+/g, "-");
  }
  function pill(status) {
    return `<span class="status-pill ${escapeHtml(statusClass(status))}">${escapeHtml(status)}</span>`;
  }
  function go(path, replace = false) {
    const target = routes[path] ? `/${path}` : "/login";
    if (replace) history.replaceState({}, "", target);
    else if (location.pathname !== target) history.pushState({}, "", target);
    state.page = path;
    state.search = "";
    state.status = "All statuses";
    render();
  }

  async function api(path, options = {}) {
    const request = { ...options, credentials: "same-origin", headers: { ...(options.headers || {}) } };
    if (request.body !== undefined) {
      request.headers["Content-Type"] = "application/json";
      request.body = JSON.stringify(request.body);
    }
    const response = await fetch(path, request);
    let payload;
    try { payload = await response.json(); } catch { payload = {}; }
    if (!response.ok) {
      const error = new Error(payload.error || `The request failed (${response.status}).`);
      error.status = response.status;
      throw error;
    }
    return payload;
  }

  function brand(light = false) {
    return `<a class="${light ? "auth-brand" : "brand side-brand"}" href="/dashboard" data-route="dashboard" aria-label="MehStay home">
      <span class="brand-mark"><svg viewBox="0 0 24 24" aria-hidden="true">
        <text x="12" y="10" text-anchor="middle" fill="currentColor" font-family="Arial, sans-serif" font-size="10" font-weight="800">Z</text>
        <text x="6.5" y="21" text-anchor="middle" fill="currentColor" font-family="Arial, sans-serif" font-size="9" font-weight="800">M</text>
        <text x="17.5" y="21" text-anchor="middle" fill="#edb86e" font-family="Arial, sans-serif" font-size="9" font-weight="800">S</text>
      </svg></span>
      <span class="brand-word"><span class="brand-name">MehStay</span><small>${light ? "HOSPITALITY, MADE PERSONAL" : "A SOFTER STAY, MADE SIMPLE"}</small></span>
    </a>`;
  }

  function renderAuth(register = false) {
    state.user = null;
    for (const property of ["--forest", "--forest-soft", "--theme-foreground", "--theme-foreground-hover", "--theme-link", "--theme-outline", "--theme-focus-bg", "--canvas"]) {
      app.style.removeProperty(property);
    }
    app.innerHTML = `
      <main class="auth-layout">
        <aside class="auth-art">
          ${brand(true)}
          <div class="art-center">
            <span class="art-eyebrow">A softer kind of hospitality software</span>
            <h1>Make room<br>for <em>the good</em><br>moments.</h1>
            <p>The important details, quietly in their place. So your team can spend a little more time on what matters: making someone feel welcome.</p>
            <div class="art-card">
              <div class="art-card-top"><span>A lovely week, so far</span><span>+12.8%</span></div>
              <div class="art-metric"><strong>84.2%</strong><span>rooms feeling right at home</span></div>
              <svg class="art-spark" viewBox="0 0 330 55" preserveAspectRatio="none" aria-hidden="true"><path d="M0 42 C23 39 27 48 52 33 S92 32 111 37 S148 16 172 23 S198 30 222 17 S255 25 276 12 S310 18 330 2"/></svg>
            </div>
          </div>
          <footer class="art-footer">A little more thoughtful. A little more MehStay.</footer>
        </aside>
        <section class="auth-panel">
          <div class="auth-form-wrap">
            <div class="auth-kicker">${register ? "YOUR OWN LITTLE CORNER OF HOSPITALITY" : "WELCOME BACK TO THE GOOD STUFF"}</div>
            <h2>${register ? "Let’s make room." : "Lovely to see you."}</h2>
            <p class="auth-intro">${register ? "A calmer day at your hotel starts here. Add your rooms and team, and build your guest list as you go." : "Your hotel’s good things are right where you left them."}</p>
            <form class="auth-form" id="auth-form" data-mode="${register ? "register" : "login"}">
              ${register ? `<div class="field"><label for="fullName">Your name</label><input id="fullName" name="fullName" autocomplete="name" placeholder="How should we say hello?" minlength="2" maxlength="80" required></div>
                <div class="field"><label for="hotelName">Your hotel’s name</label><input id="hotelName" name="hotelName" autocomplete="organization" placeholder="A name worth remembering" minlength="2" maxlength="100" required></div>` : ""}
              <div class="field"><label for="email">Email address</label><input id="email" name="email" type="email" autocomplete="email" maxlength="254" placeholder="you@somewhere.com" required></div>
              <div class="field"><label for="password">Password</label><input id="password" name="password" type="password" autocomplete="${register ? "new-password" : "current-password"}" minlength="${register ? "12" : "1"}" maxlength="128" placeholder="${register ? "At least 12 characters" : "Your password"}" required>${register ? `<span class="field-hint">Keep it at least 12 characters. Your password is stored securely.</span>` : ""}</div>
              <p class="auth-error" role="alert"></p>
              <button class="button button-primary button-block" type="submit">${register ? "Create your private workspace" : "Sign in to your hotel"} ${icon("arrow", 15)}</button>
            </form>
            <p class="auth-switch">${register ? "Already found your way here?" : "New to MehStay?"} <a class="text-link" href="${register ? "/login" : "/signup"}" data-auth-mode="${register ? "login" : "register"}">${register ? "Sign in" : "Create your hotel workspace"}</a></p>
            <p class="page-footnote" style="text-align:center;margin-top:30px">Your hotel data belongs to you. Always.</p>
          </div>
        </section>
      </main>`;
    document.title = `${register ? "Create your hotel workspace" : "Sign in"} · MehStay`;
  }

  const navigation = [
    { section: "YOUR HOTEL", items: [["dashboard", "Overview"], ["reservations", "Reservations"], ["rooms", "Rooms"]] },
    { section: "THE PEOPLE", items: [["guests", "Guests"], ["team", "Your team"]] },
    { section: "TAKE A CLOSER LOOK", items: [["reports", "Reports"], ["settings", "Settings"], ["trash", "Recycle bin"]] }
  ];
  const currencyOptions = [
    ["USD", "US Dollar (USD)"], ["INR", "Indian Rupee (INR)"], ["EUR", "Euro (EUR)"],
    ["GBP", "British Pound (GBP)"], ["AED", "UAE Dirham (AED)"]
  ];

  function pageSearchPlaceholder() {
    return ({ dashboard: "Find a guest or reservation...", reservations: "Search reservations...", rooms: "Search your rooms...", guests: "Search your guests...", team: "Search your team..." })[state.page] || "";
  }

  function searchMatches(value, query) {
    return String(value || "").toLowerCase().includes(query);
  }

  function globalSearchResults(query) {
    const normalized = query.trim().toLowerCase();
    if (normalized.length < 2) return [];
    const results = [];
    for (const reservation of state.data.reservations) {
      const searchable = `${reservation.guestName} ${reservation.guestEmail} ${reservation.roomNumber} ${reservation.roomType} ${reservation.status}`;
      if (searchMatches(searchable, normalized)) {
        results.push({
          route: "reservations",
          query: query.trim(),
          title: reservation.guestName,
          detail: `Reservation · Room ${reservation.roomNumber} · ${reservation.status}`,
          icon: "reservations"
        });
      }
    }
    for (const guest of state.data.guests) {
      if (searchMatches(`${guest.name} ${guest.email} ${guest.country}`, normalized)) {
        results.push({
          route: "guests",
          query: query.trim(),
          title: guest.name,
          detail: `Guest · ${guest.email}`,
          icon: "guests"
        });
      }
    }
    for (const room of state.data.rooms) {
      if (searchMatches(`${room.number} ${room.type} ${room.status}`, normalized)) {
        results.push({
          route: "rooms",
          query: query.trim(),
          title: `Room ${room.number}`,
          detail: `${room.type} · ${room.status}`,
          icon: "rooms"
        });
      }
    }
    for (const person of state.data.team) {
      if (searchMatches(`${person.name} ${person.role} ${person.email}`, normalized)) {
        results.push({
          route: "team",
          query: query.trim(),
          title: person.name,
          detail: `Team · ${person.role}`,
          icon: "team"
        });
      }
    }
    return results.slice(0, 8);
  }

  function updateSearchResults(query) {
    const input = app.querySelector("[data-filter-input]");
    const panel = app.querySelector("#global-search-results");
    if (!input || !panel) return;
    const normalized = query.trim();
    if (!normalized) {
      closeSearchResults();
      return;
    }
    const results = globalSearchResults(normalized);
    panel.innerHTML = results.length
      ? results.map(result => `<button class="search-result" type="button" data-action="search-result" data-search-route="${result.route}" data-query="${escapeHtml(result.query)}"><span class="search-result-icon">${icon(result.icon, 15)}</span><span class="search-result-copy"><strong>${escapeHtml(result.title)}</strong><small>${escapeHtml(result.detail)}</small></span>${icon("arrow", 13)}</button>`).join("")
      : `<p class="search-empty">${normalized.length < 2 ? "Type at least 2 characters to search." : `No matches for “${escapeHtml(normalized)}”.`}</p>`;
    panel.hidden = false;
    input.setAttribute("aria-expanded", "true");
  }

  function closeSearchResults() {
    const panel = app.querySelector("#global-search-results");
    const input = app.querySelector("[data-filter-input]");
    if (panel) panel.hidden = true;
    if (input) input.setAttribute("aria-expanded", "false");
  }

  function closeNotifications() {
    const panel = app.querySelector("#notifications-panel");
    const button = app.querySelector('[data-action="notifications"]');
    if (panel) panel.hidden = true;
    if (button) button.setAttribute("aria-expanded", "false");
  }

  function navigateToSearchResult(route, query) {
    if (!routes[route]) return;
    go(route);
    state.search = query;
    const input = app.querySelector("[data-filter-input]");
    if (input) input.value = query;
    applyFilters();
    closeSearchResults();
  }

  function getNotifications() {
    const today = localDate();
    const notifications = [];
    const pending = state.data.reservations.filter(item => item.status === "Pending");
    for (const item of pending.slice(0, 3)) {
      notifications.push({
        route: "reservations",
        query: item.guestName,
        title: "Reservation needs confirmation",
        detail: `${item.guestName} · Room ${item.roomNumber}`,
        icon: "calendar"
      });
    }
    const upcoming = state.data.reservations
      .filter(item => item.status === "Confirmed" && item.checkIn >= today)
      .sort((a, b) => a.checkIn.localeCompare(b.checkIn))
      .slice(0, 4);
    for (const item of upcoming) {
      notifications.push({
        route: "reservations",
        query: item.guestName,
        title: item.checkIn === today ? "Guest arriving today" : `Upcoming arrival · ${prettyDate(item.checkIn)}`,
        detail: `${item.guestName} · Room ${item.roomNumber}`,
        icon: "reservations"
      });
    }
    const maintenanceRooms = state.data.rooms.filter(room => room.status === "Maintenance");
    for (const room of maintenanceRooms.slice(0, 2)) {
      notifications.push({
        route: "rooms",
        query: room.number,
        title: "Room needs attention",
        detail: `Room ${room.number} · ${room.type}`,
        icon: "rooms"
      });
    }
    return notifications.slice(0, 6);
  }

  function renderShell() {
    const page = routes[state.page] || routes.dashboard;
    const user = state.user;
    const notifications = getNotifications();
    const sections = navigation.map(section => `
      <div class="sidebar-label" ${section.section !== navigation[0].section ? `style="margin-top:24px"` : ""}>${section.section}</div>
      <ul class="nav-list">${section.items.map(([route, label]) => `<li><a class="nav-link ${route === state.page ? "active" : ""}" href="/${route}" data-route="${route}">${icon(route === "dashboard" ? "dashboard" : route)}<span>${label}</span></a></li>`).join("")}</ul>`).join("");
    const canSearch = Boolean(pageSearchPlaceholder());
    app.innerHTML = `
      <div class="app-shell">
        <aside class="sidebar" id="sidebar">
          ${brand(false)}
          <div class="hotel-switcher"><div class="hotel-avatar">${escapeHtml(initials(user.hotelName).slice(0, 1))}</div><div class="hotel-copy"><strong>${escapeHtml(user.hotelName)}</strong><span>Independent workspace</span></div>${icon("more", 15)}</div>
          ${sections}
          <div class="side-bottom">
            <div class="sidebar-note"><span>A little room to grow</span><p>Your people, rooms, and guest details live in one place. Just the way they should.</p></div>
            <button type="button" class="profile-button" data-action="profile">
              <span class="profile-avatar">${escapeHtml(initials(user.fullName))}</span>
              <span class="profile-meta"><strong>${escapeHtml(user.fullName)}</strong><span>${escapeHtml(user.email)}</span></span>
              <span class="profile-signout">${icon("more", 16)}</span>
            </button>
          </div>
        </aside>
        <button class="backdrop" id="sidebar-backdrop" aria-label="Close navigation" tabindex="-1"></button>
        <div class="main-shell">
          <header class="topbar">
            <button class="icon-button mobile-menu-button" type="button" data-action="menu" aria-label="Open navigation">${icon("menu")}</button>
            <div class="breadcrumb">Your hotel <strong>/ ${escapeHtml(page.title)}</strong></div>
            ${canSearch ? `<div class="top-search-container"><label class="top-search-wrap">${icon("search")}<input class="search-input" data-filter-input type="search" aria-label="Search your hotel" aria-controls="global-search-results" aria-expanded="false" placeholder="${escapeHtml(pageSearchPlaceholder())}" autocomplete="off"></label><div class="global-search-results" id="global-search-results" role="region" aria-label="Search results" hidden></div></div>` : ""}
            <div class="top-actions">
              <div class="notification-wrap"><button class="icon-button ${notifications.length ? "has-dot" : ""}" type="button" data-action="notifications" aria-label="Notifications" aria-haspopup="true" aria-expanded="false" aria-controls="notifications-panel">${icon("bell")}</button>
                <section class="notification-panel" id="notifications-panel" aria-label="Notifications" hidden>
                  <div class="notification-panel-heading"><strong>Your hotel updates</strong><span>${notifications.length}</span></div>
                  ${notifications.length ? `<div class="notification-list">${notifications.map(item => `<button class="notification-item" type="button" data-action="notification-result" data-search-route="${item.route}" data-query="${escapeHtml(item.query)}"><span class="notification-icon">${icon(item.icon, 15)}</span><span class="notification-copy"><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.detail)}</small></span>${icon("arrow", 13)}</button>`).join("")}</div>` : `<p class="notification-empty">You’re all caught up. There’s nothing needing attention right now.</p>`}
                </section>
              </div>
              <button class="icon-button logout-button" type="button" data-action="logout" aria-label="Sign out" title="Sign out">${icon("logout")}</button>
              <button class="profile-avatar mobile-profile" type="button" data-action="profile" aria-label="Your profile">${escapeHtml(initials(user.fullName))}</button>
            </div>
          </header>
          <main class="page-main" id="page-main">${renderPage()}</main>
        </div>
      </div>`;
    applyWebsiteTheme(state.user.themeColor || "#183c35");
    applySidebarAppearance(state.user.sidebarColor || "#183c35");
    if (state.page === "settings") syncCurrencyControls();
    document.title = `${page.title} · MehStay`;
    applyFilters();
  }

  function applySidebarAppearance(color) {
    const sidebar = app.querySelector("#sidebar");
    if (!sidebar || !/^#[0-9a-f]{6}$/i.test(color)) return;
    const channels = color.slice(1).match(/.{2}/g).map(channel => parseInt(channel, 16) / 255);
    const luminance = channels.map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
      .reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
    const light = luminance > 0.4;
    sidebar.style.setProperty("--sidebar-color", color);
    sidebar.style.setProperty("--sidebar-foreground", light ? "#1d2723" : "#f4f7f4");
    sidebar.style.setProperty("--sidebar-muted", light ? "rgba(29,39,35,.72)" : "rgba(232,239,233,.72)");
    sidebar.style.setProperty("--sidebar-subtle", light ? "rgba(29,39,35,.58)" : "rgba(232,239,233,.56)");
    sidebar.style.setProperty("--sidebar-hover", light ? "rgba(0,0,0,.07)" : "rgba(255,255,255,.07)");
    sidebar.style.setProperty("--sidebar-active", light ? "rgba(0,0,0,.13)" : "rgba(255,255,255,.14)");
    sidebar.style.setProperty("--sidebar-border", light ? "rgba(0,0,0,.13)" : "rgba(255,255,255,.12)");
    sidebar.style.setProperty("--sidebar-note", light ? "rgba(0,0,0,.045)" : "rgba(255,255,255,.045)");
  }

  function renderDashboard() {
    const { rooms = [], reservations = [], guests = [] } = state.data;
    const occupied = rooms.filter(room => room.status === "Occupied").length;
    const available = rooms.filter(room => room.status === "Available").length;
    const arrivals = reservations.filter(item => item.checkIn === localDate() && item.status !== "Cancelled");
    const departures = reservations.filter(item => item.checkOut === localDate() && item.status !== "Cancelled");
    const thisMonth = new Date().toISOString().slice(0, 7);
    const revenue = reservations.filter(item => item.checkIn.startsWith(thisMonth) && !["Cancelled", "Pending"].includes(item.status)).reduce((sum, item) => sum + Number(item.total || 0), 0);
    const upcoming = [...reservations].filter(item => item.status !== "Cancelled" && item.checkOut >= localDate()).sort((a, b) => a.checkIn.localeCompare(b.checkIn)).slice(0, 5);
    const latest = [...reservations].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);
    return `
      <section class="page-heading"><div><div class="heading-eyebrow">${escapeHtml(new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" }).format(new Date()))}</div><h1>${escapeHtml(greeting())}, ${escapeHtml(state.user.fullName.split(" ")[0])}.</h1><p>Here’s the lovely little picture at ${escapeHtml(state.user.hotelName)} today.</p></div><div class="page-heading-actions"><button class="button button-primary" type="button" data-action="new-reservation">${icon("plus", 15)} Add a reservation</button></div></section>
      ${renderHotelPhotos()}
      <section class="stats-grid" aria-label="Today's hotel summary">
        ${statCard("Rooms occupied", `${occupied}<span class="stat-change"> / ${rooms.length}</span>`, "Your rooms, right now", "bed")}
        ${statCard("Arriving today", String(arrivals.length).padStart(2, "0"), `${departures.length} ${departures.length === 1 ? "guest is" : "guests are"} checking out`, "calendar", "gold")}
        ${statCard("Available to book", String(available).padStart(2, "0"), "Ready for a new hello", "rooms", "blue")}
        ${statCard("Booked this month", money(revenue), "Confirmed stays at your place", "reports", "pink")}
      </section>
      <div class="content-grid">
        <section class="card">
          <div class="card-header"><div><h2 class="card-title">The week, at a glance</h2><p class="card-subtitle">A little look at the stays on your calendar</p></div><span class="chart-legend"><i class="legend-dot"></i> Reservations</span></div>
          <div class="chart-wrap">${renderChart(reservations)}</div>
          <div class="chart-summary"><div><span>Rooms in your care</span><strong>${rooms.length} thoughtful little spaces</strong></div><div><span>Guests you know by name</span><strong>${guests.length} lovely people</strong></div></div>
        </section>
        <section class="card">
          <div class="card-header"><div><h2 class="card-title">Coming up</h2><p class="card-subtitle">A few familiar faces and new ones</p></div><a class="view-all" href="/reservations" data-route="reservations">All stays ${icon("arrow", 13)}</a></div>
          ${upcoming.length ? `<div class="arrival-list">${upcoming.map((reservation, index) => `<div class="arrival-item"><span class="guest-initial ${["", "warm", "blue", "rose"][index % 4]}">${escapeHtml(initials(reservation.guestName))}</span><div class="arrival-copy"><strong>${escapeHtml(reservation.guestName)}</strong><span>Room ${escapeHtml(reservation.roomNumber)} · ${escapeHtml(reservation.roomType)}</span></div><span class="arrival-date">${prettyDate(reservation.checkIn, { month: "short", day: "numeric" })}</span></div>`).join("")}</div>` : emptyState("No stays just yet.", "A new reservation will be right at home here.")}
        </section>
      </div>
      <section class="card activity-card">
        <div class="card-header"><div><h2 class="card-title">The latest hellos</h2><p class="card-subtitle">Your newest guest reservations</p></div><a class="view-all" href="/reservations" data-route="reservations">View all ${icon("arrow", 13)}</a></div>
        ${reservationTable(latest, { compact: true })}
      </section>`;
  }

  function renderHotelPhotos() {
    const photos = state.data.photos || [];
    const gallery = photos.length
      ? `<div class="hotel-photo-grid">${photos.map(photo => `<figure class="hotel-photo-card"><img src="/api/photos/${encodeURIComponent(photo.id)}" alt="${escapeHtml(photo.name)}" loading="lazy"><figcaption><span>${escapeHtml(photo.name)}</span>${trashButton("photo", photo.id, `photo ${photo.name}`)}</figcaption></figure>`).join("")}</div>`
      : `<div class="hotel-gallery-empty"><div class="gallery-empty-art">${icon("spark", 26)}</div><div><strong>Give everyone a little glimpse of your place.</strong><p>Add a few hotel photos to make this dashboard feel like yours.</p></div></div>`;
    return `<section class="hotel-gallery"><div class="hotel-gallery-heading"><div><div class="heading-eyebrow">A little look around</div><h2>Your hotel, in pictures</h2><p>A welcoming view of the spaces and details that make it special.</p></div><div class="hotel-gallery-controls"><span>${photos.length} / 6 photos</span><button class="button button-primary button-sm" type="button" data-action="choose-photos" ${photos.length >= 6 ? "disabled" : ""}>${icon("plus", 14)} Add photos</button><input id="hotel-photo-input" type="file" accept="image/jpeg,image/png,image/webp" multiple hidden></div></div>${gallery}</section>`;
  }

  function greeting() {
    const hour = new Date().getHours();
    return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  }

  function statCard(label, value, note, iconName, color = "") {
    return `<article class="stat-card"><div class="stat-top"><span>${label}</span><span class="stat-icon ${color}">${icon(iconName, 15)}</span></div><div class="stat-value">${value}</div><div class="stat-note">${note}</div></article>`;
  }

  function renderChart(reservations) {
    const today = new Date();
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(today);
      date.setDate(today.getDate() - 6 + index);
      const dateKey = localDate(date);
      const count = reservations.filter(item => item.checkIn === dateKey && item.status !== "Cancelled").length;
      return { label: new Intl.DateTimeFormat("en-US", { weekday: "short" }).format(date), count };
    });
    const values = days.map(day => day.count);
    const max = Math.max(4, ...values);
    const coordinates = values.map((value, index) => `${33 + index * 84},${156 - (value / max) * 112}`).join(" ");
    const areaCoordinates = `33,160 ${coordinates} 537,160`;
    const circles = values.map((value, index) => `<circle class="chart-point" cx="${33 + index * 84}" cy="${156 - (value / max) * 112}" r="3.2"/>`).join("");
    return `<svg class="chart-svg" viewBox="0 0 570 182" preserveAspectRatio="none" role="img" aria-label="Reservation arrivals over seven days"><defs><linearGradient id="chart-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#8bad87" stop-opacity=".24"/><stop offset="1" stop-color="#8bad87" stop-opacity="0"/></linearGradient></defs>
      <line class="chart-grid" x1="32" y1="46" x2="540" y2="46"/><line class="chart-grid" x1="32" y1="92" x2="540" y2="92"/><line class="chart-grid" x1="32" y1="138" x2="540" y2="138"/>
      <polygon class="chart-area" points="${areaCoordinates}"/><polyline class="chart-line" points="${coordinates}"/>${circles}
      ${days.map((day, index) => `<text class="chart-label" x="${33 + index * 84}" y="178" text-anchor="middle">${escapeHtml(day.label)}</text>`).join("")}
    </svg>`;
  }

  function reservationTable(records, { compact = false } = {}) {
    if (!records.length) return emptyState("A clear calendar.", "New reservations will find a welcoming spot here.");
    return `<div class="table-wrap"><table class="data-table"><thead><tr><th>GUEST</th><th>ROOM</th><th>CHECK-IN</th>${compact ? "" : "<th>CHECK-OUT</th>"}<th>STAY</th><th>STATUS</th>${compact ? "" : "<th></th>"}</tr></thead><tbody>${records.map(item => {
      const statusActions = reservationStatusActions(item.status);
      const stay = Math.max(1, Math.round((new Date(`${item.checkOut}T12:00:00`) - new Date(`${item.checkIn}T12:00:00`)) / 86400000));
      const searchable = `${item.guestName} ${item.guestEmail} ${item.roomNumber} ${item.roomType} ${item.status}`;
      const checkoutCell = compact ? "" : `<td>${prettyDate(item.checkOut)}</td>`;
      const actionButtons = statusActions.map(action => `<button class="button button-sm ${action.status === "Cancelled" ? "button-danger" : "button-light"}" type="button" data-action="reservation-status" data-id="${escapeHtml(item.id)}" data-status="${escapeHtml(action.status)}">${icon(action.icon, 13)} ${escapeHtml(action.label)}</button>`).join("");
      const deleteButton = item.status === "Checked in" ? "" : trashButton("reservation", item.id, `reservation for ${item.guestName}`);
      const actionCell = compact ? "" : `<td><div class="row-actions reservation-actions">${actionButtons}${deleteButton}</div></td>`;
      return `<tr data-filter-row data-search="${escapeHtml(searchable)}" data-status="${escapeHtml(item.status)}">
        <td><span class="table-person"><span class="guest-initial">${escapeHtml(initials(item.guestName))}</span><span>${escapeHtml(item.guestName)}<small>${escapeHtml(item.guestEmail)}</small></span></span></td>
        <td><span class="table-id">#${escapeHtml(item.roomNumber)}</span><small style="display:block;margin-top:3px;color:#a1a69f;font-size:9px">${escapeHtml(item.roomType)}</small></td>
        <td>${prettyDate(item.checkIn)}</td>${checkoutCell}<td>${stay} ${stay === 1 ? "night" : "nights"}<small style="display:block;margin-top:3px;color:#a1a69f;font-size:9px">${money(item.total)}</small></td><td>${pill(item.status)}</td>${actionCell}
      </tr>`;
    }).join("")}</tbody></table></div>`;
  }

  function reservationStatusActions(status) {
    return ({
      Pending: [{ status: "Confirmed", label: "Confirm", icon: "check" }, { status: "Cancelled", label: "Cancel", icon: "close" }],
      Confirmed: [{ status: "Checked in", label: "Check in", icon: "arrow" }, { status: "Cancelled", label: "Cancel", icon: "close" }],
      "Checked in": [{ status: "Checked out", label: "Check out", icon: "check" }]
    })[status] || [];
  }

  function renderReservations() {
    const reservations = [...state.data.reservations].sort((a, b) => a.checkIn.localeCompare(b.checkIn));
    const select = `<select class="toolbar-select" id="status-filter" aria-label="Filter by reservation status"><option>All statuses</option>${["Confirmed", "Pending", "Checked in", "Checked out", "Cancelled"].map(item => `<option>${item}</option>`).join("")}</select>`;
    return `<section class="page-heading"><div><div class="heading-eyebrow">${reservations.length} stays in your book</div><h1>${routes.reservations.heading}</h1><p>${routes.reservations.description}</p></div><div class="page-heading-actions"><button class="button button-primary" type="button" data-action="new-reservation">${icon("plus", 15)} New reservation</button></div></section>
      <div class="toolbar">${select}<span class="toolbar-count" id="row-count">${reservations.length} stays</span></div>
      <section class="card listing-card">${reservationTable(reservations)}</section>`;
  }

  function renderRooms() {
    const rooms = state.data.rooms;
    const cards = rooms.map(room => {
      const changeable = room.status !== "Occupied";
      const statuses = ["Available", "Cleaning", "Maintenance"];
      return `<article class="room-card" data-filter-row data-status="${escapeHtml(room.status)}" data-search="${escapeHtml(`${room.number} ${room.type} ${room.status}`)}">
        <div class="room-card-top"><span class="room-door">${icon("rooms", 18)}</span><div class="room-card-actions">${pill(room.status)}${trashButton("room", room.id, `room ${room.number}`)}</div></div>
        <h3>Room ${escapeHtml(room.number)}</h3><div class="room-type">${escapeHtml(room.type)}</div>
        <div class="room-card-bottom"><span class="room-rate">${money(room.rate)} <small>/ night</small></span>${changeable ? `<label class="room-menu"><select aria-label="Update room ${escapeHtml(room.number)} status" data-room-status="${escapeHtml(room.id)}">${statuses.map(status => `<option ${status === room.status ? "selected" : ""}>${status}</option>`).join("")}</select></label>` : `<span class="room-menu">${pill(room.status)}</span>`}</div>
      </article>`;
    }).join("");
    const content = cards || `<div class="card empty-grid">${emptyState("Your first lovely room awaits.", "Add your rooms to start managing availability and stays.")}</div>`;
    return `<section class="page-heading"><div><div class="heading-eyebrow">${rooms.length} little spaces to call your own</div><h1>${routes.rooms.heading}</h1><p>${routes.rooms.description}</p></div><div class="page-heading-actions"><button class="button button-primary" type="button" data-action="new-room">${icon("plus", 15)} Add a room</button></div></section>
      <div class="toolbar"><select class="toolbar-select" id="status-filter" aria-label="Filter by room status"><option>All statuses</option>${["Available", "Occupied", "Cleaning", "Maintenance"].map(item => `<option>${item}</option>`).join("")}</select><span class="toolbar-count">${rooms.length} rooms</span></div>
      <section class="rooms-grid">${content}</section>`;
  }

  function renderGuests() {
    const guests = state.data.guests;
    const repeat = guests.filter(item => Number(item.stays) > 1).length;
    const countries = new Set(guests.map(item => item.country).filter(item => item && item !== "—"));
    const arrivals = state.data.reservations.filter(item => item.checkIn === localDate() && item.status !== "Cancelled").length;
    const rows = guests.length ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>GUEST</th><th>FROM</th><th>VISITS</th><th>LAST STAY</th><th>UPCOMING STAY</th><th></th></tr></thead><tbody>${[...guests].sort((a, b) => a.name.localeCompare(b.name)).map(guest => {
      const stays = state.data.reservations.filter(item => item.guestId === guest.id);
      const last = stays.reduce((best, item) => !best || item.checkOut > best.checkOut ? item : best, null);
      const upcoming = stays.filter(item => item.checkIn >= localDate() && item.status !== "Cancelled").sort((a, b) => a.checkIn.localeCompare(b.checkIn))[0];
      return `<tr data-filter-row data-search="${escapeHtml(`${guest.name} ${guest.email} ${guest.country}`)}"><td><span class="table-person"><span class="guest-initial">${escapeHtml(initials(guest.name))}</span><span>${escapeHtml(guest.name)}<small>${escapeHtml(guest.email)}</small></span></span></td><td>${escapeHtml(guest.country || "—")}</td><td>${Number(guest.stays) || 0} ${Number(guest.stays) === 1 ? "stay" : "stays"}</td><td>${last ? prettyDate(last.checkOut) : "—"}</td><td>${upcoming ? prettyDate(upcoming.checkIn) : "Nothing booked yet"}</td><td>${trashButton("guest", guest.id, `guest ${guest.name}`)}</td></tr>`;
    }).join("")}</tbody></table></div>` : emptyState("A warm welcome starts here.", "New guests are added when you create a reservation.");
    return `<section class="page-heading"><div><div class="heading-eyebrow">The people who make your place</div><h1>${routes.guests.heading}</h1><p>${routes.guests.description}</p></div></section>
      <div class="guests-summary"><div class="guest-summary-card"><span>People you know</span><strong>${guests.length}</strong></div><div class="guest-summary-card"><span>Returning friends</span><strong>${repeat}</strong></div><div class="guest-summary-card"><span>Places represented</span><strong>${countries.size}</strong></div></div>
      <section class="card listing-card">${rows}</section><p class="page-footnote">${arrivals} ${arrivals === 1 ? "guest is" : "guests are"} expected today.</p>`;
  }

  function renderTeam() {
    const team = state.data.team;
    const cards = team.map(person => `<article class="staff-card" data-filter-row data-search="${escapeHtml(`${person.name} ${person.role} ${person.email}`)}"><div class="staff-top"><span class="staff-avatar">${escapeHtml(person.initials || initials(person.name))}</span><div class="room-card-actions"><span class="status-pill">On the team</span>${trashButton("team", person.id, `team member ${person.name}`)}</div></div><h3>${escapeHtml(person.name)}</h3><div class="staff-role">${escapeHtml(person.role)}</div><a class="staff-email" href="mailto:${escapeHtml(person.email)}">${escapeHtml(person.email)}</a><div class="staff-footer">${icon("spark", 14)} Here to make a difference</div></article>`).join("");
    const content = cards || `<div class="card empty-grid">${emptyState("Your team starts with you.", "Add the people who make your hotel feel like somewhere special.")}</div>`;
    return `<section class="page-heading"><div><div class="heading-eyebrow">A lovely team makes all the difference</div><h1>${routes.team.heading}</h1><p>${routes.team.description}</p></div><div class="page-heading-actions"><button class="button button-primary" type="button" data-action="new-team-member">${icon("plus", 15)} Add a team member</button></div></section>
      <section class="staff-grid">${content}</section>
      <p class="page-footnote">Your team directory is just for your hotel. Add the thoughtful people who make every stay special.</p>`;
  }

  function renderReports() {
    const { rooms, reservations } = state.data;
    const total = reservations.filter(item => item.status !== "Cancelled").reduce((sum, item) => sum + Number(item.total || 0), 0);
    const occupancy = rooms.length ? Math.round((rooms.filter(room => room.status === "Occupied").length / rooms.length) * 100) : 0;
    const types = [...new Set(["Classic Twin", "Deluxe King", "Garden Suite", "Ocean View", "Penthouse Suite", ...rooms.map(room => room.type)])];
    const roomBars = types.map(type => ({ label: type, count: rooms.filter(room => room.type === type).length }));
    const maxRooms = Math.max(1, ...roomBars.map(item => item.count));
    const statusBars = ["Confirmed", "Pending", "Checked in", "Checked out", "Cancelled"].map(status => ({ label: status, count: reservations.filter(item => item.status === status).length }));
    const maxStatus = Math.max(1, ...statusBars.map(item => item.count));
    function bars(items, max) {
      return `<div class="bar-chart">${items.map(item => `<div class="bar-row"><span>${escapeHtml(item.label)}</span><div class="bar-track"><div class="bar-fill" style="width:${Math.max(item.count ? 4 : 0, (item.count / max) * 100)}%"></div></div><strong>${item.count}</strong></div>`).join("")}</div>`;
    }
    return `<section class="page-heading"><div><div class="heading-eyebrow">A thoughtful look at the little details</div><h1>${routes.reports.heading}</h1><p>${routes.reports.description}</p></div></section>
      <section class="report-banner"><div><h2>A small snapshot of the big picture.</h2><p>Your property’s current picture, all in one thoughtful place.</p></div><button class="button button-lime button-sm" type="button" data-action="export">${icon("reports", 14)} Download your report</button></section>
      <section class="stats-grid">${statCard("Rooms under your roof", String(rooms.length), `${occupancy}% of rooms occupied`, "rooms")}${statCard("Reservations to date", String(reservations.length), `${reservations.filter(item => item.status === "Confirmed").length} confirmed stays`, "calendar", "gold")}${statCard("Stays on the books", money(total), "Across your current reservations", "reports", "blue")}${statCard("People welcomed", String(state.data.guests.length), "And counting", "guests", "pink")}</section>
      <div class="report-grid" style="margin-top:15px"><section class="card"><div class="card-header"><div><h2 class="card-title">Your rooms</h2><p class="card-subtitle">A little bit of everything</p></div></div>${bars(roomBars, maxRooms)}</section>
      <section class="card"><div class="card-header"><div><h2 class="card-title">The reservation book</h2><p class="card-subtitle">Where everyone’s stay stands</p></div></div>${bars(statusBars, maxStatus)}</section></div>`;
  }

  function renderSettings() {
    const { fullName, hotelName, email } = state.user;
    const sidebarColor = /^#[0-9a-f]{6}$/i.test(state.user.sidebarColor || "") ? state.user.sidebarColor : "#183c35";
    const themeColor = /^#[0-9a-f]{6}$/i.test(state.user.themeColor || "") ? state.user.themeColor : "#183c35";
    const currency = state.user.currency || "USD";
    const isPresetCurrency = currencyOptions.some(([code]) => code === currency);
    const currencySelection = isPresetCurrency ? currency : "Custom";
    const currencyMode = state.user.currencyMode || "display-only";
    return `<section class="page-heading"><div><div class="heading-eyebrow">A place of your own</div><h1>${routes.settings.heading}</h1><p>${routes.settings.description}</p></div></section>
      <div class="settings-layout">
        <section class="card"><div class="card-header"><div><h2 class="card-title">A few of your details</h2><p class="card-subtitle">Just the basics. You can always change them later.</p></div></div>
          <form id="settings-form" class="settings-form"><div class="field"><label for="settings-name">Your name</label><input id="settings-name" name="fullName" value="${escapeHtml(fullName)}" minlength="2" maxlength="80" required></div>
          <div class="field"><label for="settings-hotel">Your hotel’s name</label><input id="settings-hotel" name="hotelName" value="${escapeHtml(hotelName)}" minlength="2" maxlength="100" required></div>
          <div class="appearance-settings">
            <div class="field"><label for="settings-theme-color">Website accent color</label><div class="sidebar-color-control"><input id="settings-theme-color" name="themeColor" type="color" value="${themeColor}" aria-describedby="theme-color-hint"><span>${themeColor.toUpperCase()}</span></div><span class="field-hint" id="theme-color-hint">Colors the main buttons, highlights, links, charts, and page tint.</span></div>
            <div class="field"><label for="settings-sidebar-color">Sidebar color</label><div class="sidebar-color-control"><input id="settings-sidebar-color" name="sidebarColor" type="color" value="${sidebarColor}" aria-describedby="sidebar-color-hint"><span>${sidebarColor.toUpperCase()}</span></div><span class="field-hint" id="sidebar-color-hint">Choose a separate color for your navigation sidebar.</span></div>
          </div>
          <div class="field"><label for="settings-email">Email address</label><input id="settings-email" value="${escapeHtml(email)}" readonly aria-describedby="email-hint"><span class="field-hint" id="email-hint">Your email is your secure sign-in. It can’t be changed here.</span></div>
          <div class="field"><label for="settings-currency">Currency</label><select id="settings-currency" name="currencySelection">${currencyOptions.map(([code, label]) => `<option value="${code}" ${currencySelection === code ? "selected" : ""}>${label}</option>`).join("")}<option value="Custom" ${currencySelection === "Custom" ? "selected" : ""}>Custom ISO currency code</option></select></div>
          <div class="field" data-currency-custom-wrap ${currencySelection === "Custom" ? "" : "hidden"}><label for="settings-custom-currency">Custom 3-letter currency code</label><input id="settings-custom-currency" name="customCurrency" value="${currencySelection === "Custom" ? escapeHtml(currency) : ""}" maxlength="3" pattern="[A-Za-z]{3}" placeholder="e.g. PKR" autocomplete="off" ${currencySelection === "Custom" ? "required" : "disabled"}><span class="field-hint">Enter an ISO currency code, such as PKR, JPY, or BDT.</span></div>
          <div class="field"><label for="settings-currency-mode">When changing currency</label><select id="settings-currency-mode" name="currencyMode"><option value="display-only" ${currencyMode === "display-only" ? "selected" : ""}>Change display only</option><option value="convert" ${currencyMode === "convert" ? "selected" : ""}>Convert saved amounts</option></select><span class="field-hint">Display only keeps amounts unchanged. Convert uses an exchange rate you provide for room rates and reservation totals.</span></div>
          <div class="field" data-currency-exchange-wrap hidden><label for="settings-exchange-rate">Exchange rate</label><div class="exchange-rate-line">1 <strong data-rate-source>${escapeHtml(currency)}</strong> = <input id="settings-exchange-rate" name="exchangeRate" type="number" min="0.000001" max="1000000" step="any" placeholder="e.g. 83.5" disabled> <strong data-rate-target></strong></div><span class="field-hint">Enter how much of the new currency equals one unit of your current currency.</span></div>
          <div class="settings-foot"><span>Your changes are just for your account.</span><button class="button button-primary button-sm" type="submit">Save these details ${icon("arrow", 14)}</button></div></form>
        </section>
        <aside class="card security-card"><div class="security-icon">${icon("lock", 19)}</div><h3>A home that stays yours.</h3><p>Your guest list, room details, and reservations are kept in your own private hotel workspace.</p><span class="security-check">${icon("check", 14)} Private by design</span></aside>
      </div>`;
  }

  function emptyState(title, message) {
    return `<div class="empty-state" style="padding:34px 20px;text-align:center"><strong style="display:block;margin-bottom:6px;color:#68776b;font:600 12px Manrope,sans-serif">${title}</strong><span style="color:#9ba198;font-size:10px">${message}</span></div>`;
  }

  function trashButton(type, id, label) {
    const safeLabel = escapeHtml(label);
    return `<button class="table-action danger" type="button" data-action="trash-record" data-type="${escapeHtml(type)}" data-id="${escapeHtml(id)}" data-label="${safeLabel}" aria-label="Move ${safeLabel} to recycle bin" title="Move to recycle bin">${icon("trash", 15)}</button>`;
  }

  function renderTrash() {
    const items = state.data.trash || [];
    if (!items.length) {
      return `<section class="page-heading"><div><div class="heading-eyebrow">Your recently removed records</div><h1>${routes.trash.heading}</h1><p>${routes.trash.description}</p></div></section><section class="card listing-card">${emptyState("Your recycle bin is empty.", "Items you remove from rooms, reservations, guests, your team, or hotel photos will appear here.")}</section>`;
    }
    const labels = { reservation: "Reservation", room: "Room", guest: "Guest", team: "Team member", photo: "Hotel photo" };
    const rows = [...items].sort((a, b) => b.deletedAt.localeCompare(a.deletedAt)).map(item => {
      const record = item.record || {};
      const name = ({
        reservation: `${record.guestName || "Guest"} · Room ${record.roomNumber || ""}`,
        room: `Room ${record.number || ""} · ${record.type || ""}`,
        guest: `${record.name || "Guest"} · ${record.email || ""}`,
        team: `${record.name || "Team member"} · ${record.role || ""}`,
        photo: record.name || "Hotel photo"
      })[item.type] || "Record";
      const removedAt = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" }).format(new Date(item.deletedAt));
      return `<tr><td>${escapeHtml(labels[item.type] || "Record")}</td><td>${escapeHtml(name)}</td><td>${escapeHtml(removedAt)}</td><td><div class="row-actions"><button class="button button-light button-sm" type="button" data-action="restore-record" data-id="${escapeHtml(item.id)}">${icon("restore", 13)} Restore</button><button class="button button-danger button-sm" type="button" data-action="permanent-delete" data-id="${escapeHtml(item.id)}" data-label="${escapeHtml(name)}">Delete permanently</button></div></td></tr>`;
    }).join("");
    return `<section class="page-heading"><div><div class="heading-eyebrow">${items.length} item${items.length === 1 ? "" : "s"} in the bin</div><h1>${routes.trash.heading}</h1><p>${routes.trash.description}</p></div></section><section class="card listing-card"><div class="table-wrap"><table class="data-table"><thead><tr><th>TYPE</th><th>RECORD</th><th>REMOVED</th><th>ACTIONS</th></tr></thead><tbody>${rows}</tbody></table></div></section><p class="page-footnote">Restored items return to their original list. Permanent deletion cannot be undone.</p>`;
  }

  function renderPage() {
    if (!state.data || !state.user) return "";
    return ({
      dashboard: renderDashboard, reservations: renderReservations, rooms: renderRooms,
      guests: renderGuests, team: renderTeam, reports: renderReports, settings: renderSettings, trash: renderTrash
    })[state.page]?.() || renderDashboard();
  }

  function applyFilters() {
    const query = state.search.toLowerCase().trim();
    let visible = 0;
    const rows = [...app.querySelectorAll("[data-filter-row]")];
    for (const row of rows) {
      const matchesText = !query || (row.dataset.search || "").toLowerCase().includes(query);
      const matchesStatus = state.status === "All statuses" || row.dataset.status === state.status;
      row.hidden = !(matchesText && matchesStatus);
      if (!row.hidden) visible++;
    }
    const count = app.querySelector("#row-count");
    if (count) count.textContent = `${visible} ${visible === 1 ? "stay" : "stays"}`;
  }

  function toast(message, error = false) {
    const stack = document.getElementById("toast-stack");
    const item = document.createElement("div");
    item.className = `toast${error ? " error" : ""}`;
    item.innerHTML = `${icon(error ? "close" : "check", 16)}<span>${escapeHtml(message)}</span>`;
    stack.appendChild(item);
    window.setTimeout(() => item.remove(), 3800);
  }

  function openReservationModal() {
    const rooms = state.data.rooms.filter(room => room.status !== "Maintenance");
    modalRoot.innerHTML = `<div class="modal-backdrop" data-action="backdrop-close"><section class="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <div class="modal-head"><div><h2 id="modal-title">A new reservation</h2><p>Let’s find a lovely room for someone.</p></div><button class="modal-close" type="button" data-action="close-modal" aria-label="Close">${icon("close", 15)}</button></div>
      <form class="modal-form" id="reservation-form"><div class="field"><label for="booking-guest">Guest’s name</label><input id="booking-guest" name="guestName" placeholder="A name to remember" maxlength="100" required></div>
      <div class="field"><label for="booking-email">Email address</label><input id="booking-email" name="guestEmail" type="email" placeholder="guest@example.com" maxlength="254" required></div>
      <div class="field"><label for="booking-room">A room they’ll love</label><select id="booking-room" name="roomId" required>${rooms.map(room => `<option value="${escapeHtml(room.id)}">Room ${escapeHtml(room.number)} · ${escapeHtml(room.type)} · ${money(room.rate)}/night</option>`).join("")}</select></div>
      <div class="field-row"><div class="field"><label for="booking-checkin">Check-in</label><input id="booking-checkin" name="checkIn" type="date" min="${localDate()}" value="${localDate()}" required></div><div class="field"><label for="booking-checkout">Check-out</label><input id="booking-checkout" name="checkOut" type="date" min="${localDate(new Date(Date.now() + 86400000))}" value="${localDate(new Date(Date.now() + 86400000))}" required></div></div>
      ${rooms.length ? "" : `<p class="auth-error visible">All rooms are under maintenance. Please ready a room before creating a reservation.</p>`}
      <div class="modal-actions"><button class="button button-light button-sm" type="button" data-action="close-modal">Not just yet</button><button class="button button-primary button-sm" type="submit" ${rooms.length ? "" : "disabled"}>Save this stay ${icon("arrow", 14)}</button></div></form>
      </section></div>`;
    modalRoot.querySelector("#booking-checkin").addEventListener("change", event => {
      const checkIn = new Date(`${event.target.value}T12:00:00`);
      checkIn.setDate(checkIn.getDate() + 1);
      const minimum = localDate(checkIn);
      const checkout = modalRoot.querySelector("#booking-checkout");
      checkout.min = minimum;
      if (checkout.value < minimum) checkout.value = minimum;
    });
    modalRoot.querySelector("#booking-guest").focus();
  }

  function openRoomModal() {
    modalRoot.innerHTML = `<div class="modal-backdrop" data-action="backdrop-close"><section class="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <div class="modal-head"><div><h2 id="modal-title">A little more room</h2><p>Every thoughtful stay needs a space of its own.</p></div><button class="modal-close" type="button" data-action="close-modal" aria-label="Close">${icon("close", 15)}</button></div>
      <form class="modal-form" id="room-form"><div class="field"><label for="room-number">Room number</label><input id="room-number" name="number" maxlength="12" placeholder="e.g. 305" required></div>
      <div class="field"><label for="room-type">Room type</label><select id="room-type" name="type">${["Classic Twin", "Deluxe King", "Garden Suite", "Ocean View", "Penthouse Suite"].map(type => `<option>${type}</option>`).join("")}<option value="__custom__">Write my own room type</option></select></div>
      <div class="field" data-room-custom-wrap hidden><label for="room-custom-type">Your room type</label><input id="room-custom-type" name="customType" maxlength="80" placeholder="e.g. Family Loft" disabled></div>
      <div class="field"><label for="room-rate">Nightly rate · ${escapeHtml(state.user.currency || "USD")}</label><input id="room-rate" name="rate" type="number" min="0.01" max="1000000" step="0.01" value="185" required></div>
      <div class="modal-actions"><button class="button button-light button-sm" type="button" data-action="close-modal">Never mind</button><button class="button button-primary button-sm" type="submit">Add this room ${icon("arrow", 14)}</button></div></form></section></div>`;
    const roomType = modalRoot.querySelector("#room-type");
    const customType = modalRoot.querySelector("#room-custom-type");
    const customWrap = modalRoot.querySelector("[data-room-custom-wrap]");
    roomType.addEventListener("change", () => {
      const custom = roomType.value === "__custom__";
      customWrap.hidden = !custom;
      customType.disabled = !custom;
      customType.required = custom;
      if (custom) customType.focus();
    });
    modalRoot.querySelector("#room-number").focus();
  }

  function openTeamModal() {
    modalRoot.innerHTML = `<div class="modal-backdrop" data-action="backdrop-close"><section class="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <div class="modal-head"><div><h2 id="modal-title">Someone lovely to have on the team</h2><p>Let’s add one more person who makes this place.</p></div><button class="modal-close" type="button" data-action="close-modal" aria-label="Close">${icon("close", 15)}</button></div>
      <form class="modal-form" id="team-form"><div class="field"><label for="team-name">Their name</label><input id="team-name" name="name" maxlength="100" placeholder="A name worth remembering" required></div>
      <div class="field"><label for="team-role">Their role</label><input id="team-role" name="role" maxlength="80" placeholder="Front desk, housekeeping..." required></div>
      <div class="field"><label for="team-email">Work email</label><input id="team-email" name="email" type="email" maxlength="254" placeholder="teammate@example.com" required></div>
      <div class="modal-actions"><button class="button button-light button-sm" type="button" data-action="close-modal">Not just yet</button><button class="button button-primary button-sm" type="submit">Welcome to the team ${icon("arrow", 14)}</button></div></form></section></div>`;
    modalRoot.querySelector("#team-name").focus();
  }

  function formValues(form) {
    return Object.fromEntries(new FormData(form).entries());
  }

  function syncCurrencyControls() {
    const form = app.querySelector("#settings-form");
    if (!form) return;
    const selection = form.querySelector("#settings-currency");
    const customWrap = form.querySelector("[data-currency-custom-wrap]");
    const customCode = form.querySelector("#settings-custom-currency");
    const mode = form.querySelector("#settings-currency-mode");
    const exchangeWrap = form.querySelector("[data-currency-exchange-wrap]");
    const exchangeRate = form.querySelector("#settings-exchange-rate");
    const targetCurrency = selection.value === "Custom" ? customCode.value.trim().toUpperCase() : selection.value;
    const isCustom = selection.value === "Custom";
    const needsExchangeRate = mode.value === "convert" && targetCurrency !== (state.user.currency || "USD");
    customWrap.hidden = !isCustom;
    customCode.disabled = !isCustom;
    customCode.required = isCustom;
    exchangeWrap.hidden = !needsExchangeRate;
    exchangeRate.disabled = !needsExchangeRate;
    exchangeRate.required = needsExchangeRate;
    form.querySelector("[data-rate-source]").textContent = state.user.currency || "USD";
    form.querySelector("[data-rate-target]").textContent = targetCurrency || "new currency";
  }

  function hideModal() { modalRoot.innerHTML = ""; }

  function navigateForUser() {
    const current = location.pathname.replace(/\/+$/, "") || "/";
    if (current === "/signup") return "signup";
    if (current === "/login" || current === "/") return "login";
    return routes[current.slice(1)] ? current.slice(1) : "dashboard";
  }

  async function bootstrap() {
    state.page = navigateForUser();
    try {
      const response = await api("/api/session");
      if (!response.user) {
        state.user = null;
        state.data = null;
        if (!["login", "signup"].includes(state.page)) {
          state.page = "login";
          history.replaceState({}, "", "/login");
        }
        render();
        return;
      }
      state.user = response.user;
      if (["login", "signup"].includes(state.page)) state.page = "dashboard";
      await loadData();
    } catch (error) {
      toast(error.message, true);
      state.user = null;
      state.data = null;
      if (!["login", "signup"].includes(state.page)) {
        state.page = "login";
        history.replaceState({}, "", "/login");
      }
    }
    render();
  }

  async function loadData() {
    state.data = await api("/api/data");
  }

  async function handleSubmit(event) {
    const form = event.target;
    if (form.id === "auth-form") {
      event.preventDefault();
      const errorLabel = form.querySelector(".auth-error");
      const submit = form.querySelector('[type="submit"]');
      submit.disabled = true;
      submit.textContent = form.dataset.mode === "register" ? "Making you a little room..." : "Finding your place...";
      errorLabel.classList.remove("visible");
      try {
        const endpoint = form.dataset.mode === "register" ? "/api/auth/register" : "/api/auth/login";
        const result = await api(endpoint, { method: "POST", body: formValues(form) });
        state.user = result.user;
        state.data = result.data;
        state.page = "dashboard";
        history.replaceState({}, "", "/dashboard");
        render();
      } catch (error) {
        errorLabel.textContent = error.message;
        errorLabel.classList.add("visible");
        submit.disabled = false;
        submit.innerHTML = `${form.dataset.mode === "register" ? "Create your private workspace" : "Sign in to your hotel"} ${icon("arrow", 15)}`;
      }
      return;
    }
    if (form.id === "reservation-form") {
      event.preventDefault();
      await submitAction(form, async () => {
        await api("/api/reservations", { method: "POST", body: formValues(form) });
        hideModal();
        await reloadCurrentPage();
        toast("A lovely new stay is in the book.");
      });
      return;
    }
    if (form.id === "room-form") {
      event.preventDefault();
      await submitAction(form, async () => {
        const values = formValues(form);
        if (values.type === "__custom__") values.type = values.customType.trim();
        delete values.customType;
        await api("/api/rooms", { method: "POST", body: values });
        hideModal();
        await reloadCurrentPage();
        toast("A new room is ready to welcome someone.");
      });
      return;
    }
    if (form.id === "team-form") {
      event.preventDefault();
      await submitAction(form, async () => {
        await api("/api/team", { method: "POST", body: formValues(form) });
        hideModal();
        await reloadCurrentPage();
        toast("A new member has room at your hotel.");
      });
      return;
    }
    if (form.id === "settings-form") {
      event.preventDefault();
      await submitAction(form, async () => {
        const values = formValues(form);
        values.sidebarColor = /^#[0-9a-f]{6}$/i.test(values.sidebarColor) ? values.sidebarColor : "#183c35";
        values.themeColor = /^#[0-9a-f]{6}$/i.test(values.themeColor) ? values.themeColor : "#183c35";
        values.currency = (values.currencySelection === "Custom" ? values.customCurrency : values.currencySelection).trim().toUpperCase();
        delete values.currencySelection;
        delete values.customCurrency;
        const conversionSelected = values.currencyMode === "convert" && values.currency !== (state.user.currency || "USD");
        if (!conversionSelected) delete values.exchangeRate;
        const result = await api("/api/profile", { method: "PUT", body: values });
        state.user = result.user;
        render();
        toast(conversionSelected ? "Your currency and saved amounts have been updated." : "Your little home away from home is up to date.");
      });
    }
  }

  async function submitAction(form, action) {
    const button = form.querySelector('[type="submit"]');
    const oldText = button.innerHTML;
    button.disabled = true;
    try {
      await action();
    } catch (error) {
      toast(error.message, true);
      button.disabled = false;
      if (button.isConnected) button.innerHTML = oldText;
    }
  }

  async function reloadCurrentPage() {
    await loadData();
    renderShell();
  }

  async function handleClick(event) {
    const authLink = event.target.closest("[data-auth-mode]");
    if (authLink) {
      event.preventDefault();
      history.pushState({}, "", authLink.getAttribute("href"));
      renderAuth(authLink.dataset.authMode === "register");
      return;
    }
    const route = event.target.closest("[data-route]");
    if (route) {
      event.preventDefault();
      if (state.user) go(route.dataset.route);
      else {
        history.pushState({}, "", "/login");
        renderAuth(false);
      }
      closeSidebar();
      return;
    }
    const trigger = event.target.closest("[data-action]");
    if (!trigger) return;
    const { action } = trigger.dataset;
    if (trigger.classList.contains("modal-backdrop") && event.target !== trigger) return;
    if (action === "menu") toggleSidebar();
    if (action === "backdrop-close" || action === "close-modal") hideModal();
    if (action === "new-reservation") openReservationModal();
    if (action === "new-room") openRoomModal();
    if (action === "new-team-member") openTeamModal();
    if (action === "choose-photos") app.querySelector("#hotel-photo-input")?.click();
    if (action === "notifications") {
      const panel = app.querySelector("#notifications-panel");
      const button = app.querySelector('[data-action="notifications"]');
      const open = panel?.hidden;
      closeNotifications();
      closeSearchResults();
      if (panel && open) {
        panel.hidden = false;
        button.setAttribute("aria-expanded", "true");
      }
      return;
    }
    if (action === "search-result" || action === "notification-result") {
      navigateToSearchResult(trigger.dataset.searchRoute, trigger.dataset.query);
      return;
    }
    if (action === "logout") {
      try {
        await api("/api/auth/logout", { method: "POST", body: {} });
        state.user = null;
        state.data = null;
        state.page = "login";
        history.replaceState({}, "", "/login");
        renderAuth(false);
      } catch (error) { toast(error.message, true); }
    }
    if (action === "profile") {
      if (state.page !== "settings") go("settings");
      closeSidebar();
    }
    if (action === "reservation-status") await changeReservationStatus(trigger.dataset.id, trigger.dataset.status);
    if (action === "trash-record") await moveToTrash(trigger.dataset.type, trigger.dataset.id, trigger.dataset.label);
    if (action === "restore-record") await restoreFromTrash(trigger.dataset.id);
    if (action === "permanent-delete") await deleteFromTrash(trigger.dataset.id, trigger.dataset.label);
    if (action === "export") exportReport();
  }

  async function changeReservationStatus(id, status) {
    try {
      await api(`/api/reservations/${encodeURIComponent(id)}`, { method: "PATCH", body: { status } });
      await reloadCurrentPage();
      toast(({ Confirmed: "A lovely stay is confirmed.", "Checked in": "Your guest is all checked in.", "Checked out": "Your guest has checked out. Time to freshen up the room.", Cancelled: "The reservation has been cancelled." })[status] || "The reservation has been updated.");
    } catch (error) { toast(error.message, true); }
  }

  async function changeRoomStatus(id, status) {
    try {
      await api(`/api/rooms/${encodeURIComponent(id)}`, { method: "PATCH", body: { status } });
      await reloadCurrentPage();
      toast("The room is marked just the way it is.");
    } catch (error) { toast(error.message, true); await loadData(); renderShell(); }
  }

  async function moveToTrash(type, id, label) {
    if (!window.confirm(`Move ${label} to the recycle bin? You can restore it later.`)) return;
    try {
      await api("/api/trash", { method: "POST", body: { type, id } });
      await reloadCurrentPage();
      toast("Moved to the recycle bin. You can restore it any time.");
    } catch (error) { toast(error.message, true); }
  }

  async function restoreFromTrash(id) {
    try {
      await api("/api/trash/restore", { method: "POST", body: { id } });
      await reloadCurrentPage();
      toast("Your record has been restored.");
    } catch (error) { toast(error.message, true); }
  }

  async function deleteFromTrash(id, label) {
    if (!window.confirm(`Permanently delete ${label}? This cannot be undone.`)) return;
    try {
      await api(`/api/trash/${encodeURIComponent(id)}`, { method: "DELETE" });
      await reloadCurrentPage();
      toast("Permanently deleted.");
    } catch (error) { toast(error.message, true); }
  }

  async function prepareHotelPhoto(file) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      throw new Error("Choose a JPEG, PNG, or WebP image.");
    }
    const bitmap = await createImageBitmap(file);
    try {
      const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Your browser could not prepare this photo.");
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      let blob;
      for (let quality = 0.86; quality >= 0.46; quality -= 0.1) {
        blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", quality));
        if (!blob) throw new Error("Your browser could not compress this photo.");
        if (blob.size <= 786432) break;
      }
      if (!blob || blob.size > 786432) throw new Error("This photo is still too large after compression. Choose a smaller image.");
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("Your browser could not read this photo."));
        reader.readAsDataURL(blob);
      });
      return { name: `${file.name.replace(/\.[^.]+$/, "") || "hotel-photo"}.jpg`, data: String(dataUrl).split(",")[1] };
    } finally {
      bitmap.close();
    }
  }

  async function uploadHotelPhotos(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const remaining = 6 - (state.data.photos || []).length;
    if (files.length > remaining) {
      toast(`You can add ${remaining} more hotel photo${remaining === 1 ? "" : "s"}.`, true);
      return;
    }
    let uploaded = 0;
    try {
      for (const file of files) {
        const photo = await prepareHotelPhoto(file);
        await api("/api/photos", { method: "POST", body: photo });
        uploaded++;
      }
      toast(`${uploaded} hotel photo${uploaded === 1 ? "" : "s"} added to your dashboard.`);
    } catch (error) {
      toast(uploaded ? `${uploaded} photo${uploaded === 1 ? "" : "s"} uploaded; the next photo failed: ${error.message}` : error.message, true);
    }
    if (uploaded) {
      try { await reloadCurrentPage(); } catch (error) { toast(`Photos uploaded, but the dashboard could not refresh: ${error.message}`, true); }
    }
    const input = app.querySelector("#hotel-photo-input");
    if (input) input.value = "";
  }

  function exportReport() {
    const csvRows = [["Guest", "Email", "Room", "Room type", "Check-in", "Check-out", `Amount (${state.user.currency || "USD"})`, "Status"]];
    for (const item of state.data.reservations) csvRows.push([item.guestName, item.guestEmail, item.roomNumber, item.roomType, item.checkIn, item.checkOut, item.total, item.status]);
    const csv = csvRows.map(row => row.map(value => `"${String(value ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n");
    const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${state.user.hotelName.replace(/[^a-z0-9-_]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "mehstay"}-reservations.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast("Your report is ready to take along.");
  }

  function toggleSidebar() {
    document.getElementById("sidebar")?.classList.toggle("open");
    document.getElementById("sidebar-backdrop")?.classList.toggle("visible");
  }
  function closeSidebar() {
    document.getElementById("sidebar")?.classList.remove("open");
    document.getElementById("sidebar-backdrop")?.classList.remove("visible");
  }

  app.addEventListener("click", event => {
    if (!event.target.closest(".top-search-container")) closeSearchResults();
    if (!event.target.closest(".notification-wrap")) closeNotifications();
    handleClick(event);
  });
  app.addEventListener("submit", event => { handleSubmit(event); });
  modalRoot.addEventListener("click", event => { handleClick(event); });
  modalRoot.addEventListener("submit", event => { handleSubmit(event); });
  app.addEventListener("input", event => {
    if (event.target.matches("[data-filter-input]")) {
      state.search = event.target.value;
      applyFilters();
      updateSearchResults(state.search);
    }
    if (event.target.id === "settings-custom-currency") syncCurrencyControls();
    if (event.target.id === "settings-sidebar-color") {
      event.target.nextElementSibling.textContent = event.target.value.toUpperCase();
      applySidebarAppearance(event.target.value);
    }
    if (event.target.id === "settings-theme-color") {
      event.target.nextElementSibling.textContent = event.target.value.toUpperCase();
      applyWebsiteTheme(event.target.value);
    }
  });
  app.addEventListener("change", async event => {
    if (event.target.id === "status-filter") {
      state.status = event.target.value;
      applyFilters();
    }
    if (event.target.matches("[data-room-status]")) changeRoomStatus(event.target.dataset.roomStatus, event.target.value);
    if (["settings-currency", "settings-custom-currency", "settings-currency-mode"].includes(event.target.id)) syncCurrencyControls();
    if (event.target.id === "hotel-photo-input") await uploadHotelPhotos(event.target.files);
  });
  window.addEventListener("popstate", () => {
    const route = navigateForUser();
    if (state.user && routes[route]) {
      state.page = route;
      state.search = "";
      render();
    } else if (state.user && ["login", "signup"].includes(route)) {
      go("dashboard", true);
    } else {
      renderAuth(route === "signup");
    }
  });
  window.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      hideModal();
      closeSidebar();
      closeSearchResults();
      closeNotifications();
    }
  });
  app.addEventListener("keydown", event => {
    if (event.key === "Enter" && event.target.matches("[data-filter-input]")) {
      const result = globalSearchResults(event.target.value)[0];
      if (result) {
        event.preventDefault();
        navigateToSearchResult(result.route, result.query);
      }
    }
  });

  function render() {
    if (!state.user || !state.data) {
      renderAuth(navigateForUser() === "signup");
      return;
    }
    renderShell();
  }

  bootstrap();
})();
