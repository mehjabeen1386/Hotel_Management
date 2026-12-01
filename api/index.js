import { pbkdf2Sync, randomBytes, timingSafeEqual, createHash, randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import { neon } from "@neondatabase/serverless";
import { del, put } from "@vercel/blob";

const SESSION_COOKIE = "veyra_session";
const SESSION_HOURS = 24;
const PASSWORD_ITERATIONS = 210000;
let schemaPromise;

export const config = {
  api: {
    bodyParser: { sizeLimit: "2mb" }
  }
};

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function getSql() {
  const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!connectionString) throw new Error("The Vercel project needs a connected PostgreSQL database.");
  return neon(connectionString);
}

function requirePhotoStorage() {
  const hasOidcCredentials = process.env.VERCEL_OIDC_TOKEN && process.env.BLOB_STORE_ID;
  if (!hasOidcCredentials && !process.env.BLOB_READ_WRITE_TOKEN) {
    throw new ApiError(503, "Hotel photo storage is not connected. Connect a public Vercel Blob store to this project's Production environment, then redeploy.");
  }
}

async function initializeDatabase(sql) {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      await sql`CREATE TABLE IF NOT EXISTS hotel_accounts (
        id text PRIMARY KEY,
        email text NOT NULL UNIQUE,
        password_salt text NOT NULL,
        password_hash text NOT NULL,
        profile jsonb NOT NULL,
        data jsonb NOT NULL,
        version integer NOT NULL DEFAULT 1
      )`;
      await sql`CREATE TABLE IF NOT EXISTS hotel_sessions (
        token text PRIMARY KEY,
        user_id text NOT NULL REFERENCES hotel_accounts(id) ON DELETE CASCADE,
        expires_at timestamptz NOT NULL
      )`;
      await sql`CREATE INDEX IF NOT EXISTS hotel_sessions_expiry_idx ON hotel_sessions (expires_at)`;
      await sql`CREATE TABLE IF NOT EXISTS hotel_login_attempts (
        attempt_key text PRIMARY KEY,
        attempts integer NOT NULL DEFAULT 0,
        window_started_at timestamptz NOT NULL
      )`;
    })().catch(error => {
      schemaPromise = null;
      throw error;
    });
  }
  await schemaPromise;
}

function sendJson(response, status, value) {
  response.statusCode = status;
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  response.setHeader("Cache-Control", "no-store");
  response.end(JSON.stringify(value));
}

function sendError(response, status, message) {
  sendJson(response, status, { error: message });
}

function parseBody(request) {
  if (request.body && typeof request.body === "object") return request.body;
  if (typeof request.body === "string") {
    try { return JSON.parse(request.body); } catch { throw new ApiError(400, "Please send a valid JSON request."); }
  }
  return {};
}

function newId() {
  return randomUUID().replace(/-/g, "");
}

function newSessionToken() {
  return randomBytes(32).toString("base64url");
}

function hashPassword(password, salt) {
  return pbkdf2Sync(password, Buffer.from(salt, "base64"), PASSWORD_ITERATIONS, 32, "sha256").toString("base64");
}

function validPassword(password, salt, expectedHash) {
  try {
    const actual = Buffer.from(hashPassword(password, salt), "base64");
    const expected = Buffer.from(expectedHash, "base64");
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

function validEmail(value) {
  return value.length <= 254 && /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(value);
}

function emptyData() {
  return { rooms: [], reservations: [], guests: [], team: [], trash: [], photos: [] };
}

function safeProfile(account) {
  const profile = account.profile || {};
  const currency = /^[A-Z]{3}$/.test(profile.currency || "") ? profile.currency : "USD";
  const currencyMode = ["display-only", "convert"].includes(profile.currencyMode) ? profile.currencyMode : "display-only";
  const sidebarColor = /^#[0-9a-f]{6}$/i.test(profile.sidebarColor || "") ? profile.sidebarColor : "#183c35";
  const themeColor = /^#[0-9a-f]{6}$/i.test(profile.themeColor || "") ? profile.themeColor : "#183c35";
  return {
    id: account.id,
    fullName: profile.fullName,
    hotelName: profile.hotelName,
    email: profile.email,
    createdAt: profile.createdAt,
    currency,
    currencyMode,
    sidebarColor,
    themeColor
  };
}

function safeAccountData(data) {
  return {
    ...data,
    photos: (data.photos || []).map(({ id, name, mimeType, createdAt }) => ({ id, name, mimeType, createdAt })),
    trash: (data.trash || []).map(item => {
      if (item.type !== "photo" || !item.record) return item;
      const { pathname, url, ...record } = item.record;
      return { ...item, record };
    })
  };
}

function getCookie(request, name) {
  const cookies = request.headers.cookie || "";
  const match = cookies.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return match ? match[1] : "";
}

function setSessionCookie(response, token) {
  response.setHeader("Set-Cookie", `${SESSION_COOKIE}=${token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${SESSION_HOURS * 60 * 60}`);
}

function clearSessionCookie(response) {
  response.setHeader("Set-Cookie", `${SESSION_COOKIE}=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0`);
}

async function getAccount(sql, request) {
  const token = getCookie(request, SESSION_COOKIE);
  if (!token) return null;
  const rows = await sql`
    SELECT a.id, a.email, a.password_salt, a.password_hash, a.profile, a.data, a.version
    FROM hotel_sessions s
    JOIN hotel_accounts a ON a.id = s.user_id
    WHERE s.token = ${token} AND s.expires_at > now()
    LIMIT 1
  `;
  if (!rows.length) return null;
  const account = rows[0];
  if (typeof account.profile === "string") account.profile = JSON.parse(account.profile);
  if (typeof account.data === "string") account.data = JSON.parse(account.data);
  return account;
}

async function createSession(sql, response, account) {
  const token = newSessionToken();
  await sql`INSERT INTO hotel_sessions (token, user_id, expires_at)
    VALUES (${token}, ${account.id}, now() + interval '24 hours')`;
  setSessionCookie(response, token);
}

async function saveAccount(sql, account, profile, data) {
  const rows = await sql`
    UPDATE hotel_accounts
    SET profile = ${JSON.stringify(profile)}::jsonb,
        data = ${JSON.stringify(data)}::jsonb,
        version = version + 1
    WHERE id = ${account.id} AND version = ${account.version}
    RETURNING version
  `;
  if (!rows.length) throw new ApiError(409, "This hotel changed in another session. Refresh and try again.");
  account.profile = profile;
  account.data = data;
  account.version = rows[0].version;
}

function requireText(value, min, max, message) {
  const text = String(value ?? "");
  if (text.trim().length < min || text.length > max) throw new ApiError(400, message);
  return text.trim();
}

function parseDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date;
}

function matchesReservationOverlap(records, roomId, checkIn, checkOut, excludeId = "") {
  return records.some(item =>
    item.id !== excludeId &&
    item.roomId === roomId &&
    !["Cancelled", "Checked out"].includes(item.status) &&
    item.checkIn < checkOut &&
    item.checkOut > checkIn
  );
}

function getCollection(data, type) {
  return ({
    reservation: "reservations",
    room: "rooms",
    guest: "guests",
    team: "team",
    photo: "photos"
  })[type] || "";
}

async function updateLoginAttempt(sql, key) {
  await sql`
    INSERT INTO hotel_login_attempts (attempt_key, attempts, window_started_at)
    VALUES (${key}, 1, now())
    ON CONFLICT (attempt_key) DO UPDATE SET
      attempts = CASE
        WHEN hotel_login_attempts.window_started_at < now() - interval '10 minutes' THEN 1
        ELSE hotel_login_attempts.attempts + 1
      END,
      window_started_at = CASE
        WHEN hotel_login_attempts.window_started_at < now() - interval '10 minutes' THEN now()
        ELSE hotel_login_attempts.window_started_at
      END
  `;
}

async function handleApi(request, response, sql) {
  const method = request.method || "GET";
  const url = new URL(request.url, "https://mehstay.invalid");
  const rewrittenPath = url.searchParams.get("__route");
  const pathname = rewrittenPath === null
    ? url.pathname
    : `/api/${rewrittenPath.replace(/^\/+/, "")}`;
  const body = ["POST", "PUT", "PATCH"].includes(method) ? parseBody(request) : {};

  if (method === "POST" && pathname === "/api/auth/register") {
    const fullName = requireText(body.fullName, 2, 80, "Enter your name (2-80 characters).");
    const hotelName = requireText(body.hotelName, 2, 100, "Enter your hotel name (2-100 characters).");
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    if (!validEmail(email)) throw new ApiError(400, "Enter a valid email address.");
    if (password.length < 12 || password.length > 128) throw new ApiError(400, "Your password must be between 12 and 128 characters.");
    const salt = randomBytes(16).toString("base64");
    const profile = {
      fullName,
      hotelName,
      email,
      createdAt: new Date().toISOString(),
      currency: "USD",
      currencyMode: "display-only",
      sidebarColor: "#183c35",
      themeColor: "#183c35"
    };
    const account = { id: newId(), profile, data: emptyData() };
    try {
      await sql`INSERT INTO hotel_accounts (id, email, password_salt, password_hash, profile, data)
        VALUES (${account.id}, ${email}, ${salt}, ${hashPassword(password, salt)}, ${JSON.stringify(profile)}::jsonb, ${JSON.stringify(account.data)}::jsonb)`;
    } catch (error) {
      if (error.code === "23505") throw new ApiError(409, "An account with this email already exists.");
      throw error;
    }
    await createSession(sql, response, account);
    sendJson(response, 201, { user: safeProfile(account), data: safeAccountData(account.data) });
    return;
  }

  if (method === "POST" && pathname === "/api/auth/login") {
    const email = String(body.email || "").trim().toLowerCase();
    const ip = String(request.headers["x-forwarded-for"] || request.socket?.remoteAddress || "unknown").split(",")[0].trim();
    const attemptKey = createHash("sha256").update(`${ip}:${email}`).digest("hex");
    const attempts = await sql`SELECT attempts, window_started_at FROM hotel_login_attempts WHERE attempt_key = ${attemptKey} LIMIT 1`;
    if (attempts.length && Number(attempts[0].attempts) >= 10 &&
        new Date(attempts[0].window_started_at).getTime() > Date.now() - 10 * 60 * 1000) {
      throw new ApiError(429, "Too many sign-in attempts. Please wait a few minutes and try again.");
    }
    const rows = await sql`SELECT id, email, password_salt, password_hash, profile, data, version
      FROM hotel_accounts WHERE email = ${email} LIMIT 1`;
    const account = rows[0];
    const password = String(body.password || "");
    if (!account || password.length > 128 || !validPassword(password, account.password_salt, account.password_hash)) {
      await updateLoginAttempt(sql, attemptKey);
      throw new ApiError(401, "That email and password combination does not match.");
    }
    if (typeof account.profile === "string") account.profile = JSON.parse(account.profile);
    if (typeof account.data === "string") account.data = JSON.parse(account.data);
    await sql`DELETE FROM hotel_login_attempts WHERE attempt_key = ${attemptKey}`;
    await createSession(sql, response, account);
    sendJson(response, 200, { user: safeProfile(account), data: safeAccountData(account.data) });
    return;
  }

  if (method === "POST" && pathname === "/api/auth/logout") {
    const token = getCookie(request, SESSION_COOKIE);
    if (token) await sql`DELETE FROM hotel_sessions WHERE token = ${token}`;
    clearSessionCookie(response);
    sendJson(response, 200, { ok: true });
    return;
  }

  if (method === "GET" && pathname === "/api/session") {
    const account = await getAccount(sql, request);
    sendJson(response, 200, { user: account ? safeProfile(account) : null });
    return;
  }

  const account = await getAccount(sql, request);
  if (!account) throw new ApiError(401, "Please sign in to continue.");
  const data = account.data || emptyData();
  const profile = account.profile || {};

  if (method === "GET" && pathname === "/api/me") {
    sendJson(response, 200, { user: safeProfile(account) });
    return;
  }
  if (method === "GET" && pathname === "/api/data") {
    sendJson(response, 200, safeAccountData(data));
    return;
  }

  if (method === "PUT" && pathname === "/api/profile") {
    const fullName = requireText(body.fullName, 2, 80, "Enter your name (2-80 characters).");
    const hotelName = requireText(body.hotelName, 2, 100, "Enter your hotel name (2-100 characters).");
    const currency = String(body.currency || "").trim().toUpperCase();
    const currencyMode = String(body.currencyMode || "");
    const sidebarColor = String(body.sidebarColor || profile.sidebarColor || "#183c35");
    const themeColor = String(body.themeColor || profile.themeColor || "#183c35");
    if (!/^[A-Z]{3}$/.test(currency)) throw new ApiError(400, "Enter a valid three-letter currency code.");
    if (!["display-only", "convert"].includes(currencyMode)) throw new ApiError(400, "Choose how currency changes should be handled.");
    if (!/^#[0-9A-Fa-f]{6}$/.test(sidebarColor)) throw new ApiError(400, "Choose a valid sidebar color.");
    if (!/^#[0-9A-Fa-f]{6}$/.test(themeColor)) throw new ApiError(400, "Choose a valid website accent color.");
    const updatedProfile = { ...profile, fullName, hotelName, currency, currencyMode, sidebarColor, themeColor };
    const updatedData = structuredClone(data);
    const currentCurrency = /^[A-Z]{3}$/.test(profile.currency || "") ? profile.currency : "USD";
    if (currency !== currentCurrency && currencyMode === "convert") {
      const exchangeRate = Number(body.exchangeRate);
      if (!Number.isFinite(exchangeRate) || exchangeRate <= 0 || exchangeRate > 1000000) {
        throw new ApiError(400, "Enter a valid exchange rate greater than 0 and no more than 1,000,000.");
      }
      for (const room of updatedData.rooms) room.rate = Math.round((Number(room.rate) * exchangeRate + Number.EPSILON) * 100) / 100;
      for (const reservation of updatedData.reservations) reservation.total = Math.round((Number(reservation.total) * exchangeRate + Number.EPSILON) * 100) / 100;
      for (const item of updatedData.trash) {
        if (item.type === "room") item.record.rate = Math.round((Number(item.record.rate) * exchangeRate + Number.EPSILON) * 100) / 100;
        if (item.type === "reservation") item.record.total = Math.round((Number(item.record.total) * exchangeRate + Number.EPSILON) * 100) / 100;
      }
    }
    await saveAccount(sql, account, updatedProfile, updatedData);
    sendJson(response, 200, { user: safeProfile(account) });
    return;
  }

  if (method === "POST" && pathname === "/api/team") {
    const name = requireText(body.name, 2, 100, "Enter a team member name (2-100 characters).");
    const role = requireText(body.role, 2, 80, "Enter their role (2-80 characters).");
    const email = String(body.email || "").trim().toLowerCase();
    if (!validEmail(email)) throw new ApiError(400, "Enter a valid team member email address.");
    if (data.team.some(person => person.email === email)) throw new ApiError(409, "That email is already in your team directory.");
    const member = {
      id: newId(),
      name,
      role,
      email,
      initials: name.split(/\s+/).slice(0, 2).map(word => word[0]).join("").toUpperCase()
    };
    const updatedData = structuredClone(data);
    updatedData.team.push(member);
    await saveAccount(sql, account, profile, updatedData);
    sendJson(response, 201, { member });
    return;
  }

  if (method === "POST" && pathname === "/api/rooms") {
    const number = String(body.number || "");
    const type = String(body.type || "").trim();
    const rate = Number(body.rate);
    if (!/^[A-Za-z0-9-]{1,12}$/.test(number)) throw new ApiError(400, "Enter a valid room number (up to 12 letters, numbers, or hyphens).");
    if (type.length < 2 || type.length > 80) throw new ApiError(400, "Enter a room type between 2 and 80 characters.");
    if (!Number.isFinite(rate) || rate < 0.01 || rate > 1000000) throw new ApiError(400, "Enter a nightly rate between 0.01 and 1,000,000.");
    if (data.rooms.some(room => room.number === number)) throw new ApiError(409, "That room number already exists at your property.");
    const room = { id: newId(), number, type, rate, status: "Available" };
    const updatedData = structuredClone(data);
    updatedData.rooms.push(room);
    await saveAccount(sql, account, profile, updatedData);
    sendJson(response, 201, { room });
    return;
  }

  const roomMatch = pathname.match(/^\/api\/rooms\/([a-fA-F0-9]{32})$/);
  if (roomMatch && method === "PATCH") {
    const room = data.rooms.find(item => item.id === roomMatch[1]);
    if (!room) throw new ApiError(404, "Room not found.");
    const status = String(body.status || "");
    if (!["Available", "Cleaning", "Maintenance"].includes(status)) throw new ApiError(400, "Choose Available, Cleaning, or Maintenance.");
    if (room.status === "Occupied") throw new ApiError(409, "An occupied room status changes when its guest checks out.");
    const updatedData = structuredClone(data);
    const updatedRoom = updatedData.rooms.find(item => item.id === roomMatch[1]);
    updatedRoom.status = status;
    await saveAccount(sql, account, profile, updatedData);
    sendJson(response, 200, { room: updatedRoom });
    return;
  }

  if (method === "POST" && pathname === "/api/reservations") {
    const guestName = requireText(body.guestName, 2, 100, "Enter the guest name.");
    const guestEmail = String(body.guestEmail || "").trim().toLowerCase();
    if (!validEmail(guestEmail)) throw new ApiError(400, "Enter a valid guest email address.");
    const room = data.rooms.find(item => item.id === body.roomId);
    if (!room) throw new ApiError(400, "Choose a room from your hotel.");
    const checkInDate = parseDate(body.checkIn);
    const checkOutDate = parseDate(body.checkOut);
    if (!checkInDate || !checkOutDate) throw new ApiError(400, "Choose valid check-in and check-out dates.");
    const checkIn = String(body.checkIn);
    const checkOut = String(body.checkOut);
    if (checkIn < new Date().toISOString().slice(0, 10) || checkOut <= checkIn) {
      throw new ApiError(400, "Check-out must be after check-in, and check-in cannot be in the past.");
    }
    if (room.status === "Maintenance") throw new ApiError(409, "This room is currently under maintenance.");
    if (matchesReservationOverlap(data.reservations, room.id, checkIn, checkOut)) {
      throw new ApiError(409, "This room already has a reservation for those dates.");
    }
    const updatedData = structuredClone(data);
    let guest = updatedData.guests.find(item => item.email === guestEmail);
    if (!guest) {
      guest = { id: newId(), name: guestName, email: guestEmail, country: "", stays: 0 };
      updatedData.guests.push(guest);
    }
    const nights = Math.round((checkOutDate.getTime() - checkInDate.getTime()) / 86400000);
    const reservation = {
      id: newId(),
      guestId: guest.id,
      guestName,
      guestEmail,
      roomId: room.id,
      roomNumber: room.number,
      roomType: room.type,
      checkIn,
      checkOut,
      total: Math.round((Number(room.rate) * nights + Number.EPSILON) * 100) / 100,
      status: "Confirmed",
      createdAt: new Date().toISOString()
    };
    updatedData.reservations.push(reservation);
    await saveAccount(sql, account, profile, updatedData);
    sendJson(response, 201, { reservation });
    return;
  }

  const reservationMatch = pathname.match(/^\/api\/reservations\/([a-fA-F0-9]{32})$/);
  if (reservationMatch && method === "PATCH") {
    const current = data.reservations.find(item => item.id === reservationMatch[1]);
    if (!current) throw new ApiError(404, "Reservation not found.");
    const transitions = {
      Pending: ["Confirmed", "Cancelled"],
      Confirmed: ["Checked in", "Cancelled"],
      "Checked in": ["Checked out"],
      "Checked out": [],
      Cancelled: []
    };
    const status = String(body.status || "");
    if (!transitions[current.status]?.includes(status)) throw new ApiError(409, "That reservation status change is not allowed.");
    const updatedData = structuredClone(data);
    const reservation = updatedData.reservations.find(item => item.id === reservationMatch[1]);
    reservation.status = status;
    const room = updatedData.rooms.find(item => item.id === reservation.roomId);
    if (status === "Checked in" && room) room.status = "Occupied";
    if (status === "Checked out" && room) room.status = "Cleaning";
    await saveAccount(sql, account, profile, updatedData);
    sendJson(response, 200, { reservation });
    return;
  }

  if (method === "POST" && pathname === "/api/trash") {
    const type = String(body.type || "");
    const recordId = String(body.id || "");
    const collection = getCollection(data, type);
    if (!collection || !/^[a-fA-F0-9]{32}$/.test(recordId)) throw new ApiError(400, "Choose a valid record to move to the recycle bin.");
    const record = data[collection].find(item => item.id === recordId);
    if (!record) throw new ApiError(404, "That record was not found.");
    if (type === "reservation" && record.status === "Checked in") throw new ApiError(409, "A checked-in reservation cannot be moved to the recycle bin.");
    if (type === "room") {
      const active = data.reservations.some(item => item.roomId === record.id && !["Cancelled", "Checked out"].includes(item.status));
      if (record.status === "Occupied" || active) throw new ApiError(409, "A room with an active reservation cannot be moved to the recycle bin.");
    }
    const updatedData = structuredClone(data);
    updatedData[collection] = updatedData[collection].filter(item => item.id !== recordId);
    const trashedRecord = { id: newId(), type, record, deletedAt: new Date().toISOString() };
    updatedData.trash.push(trashedRecord);
    await saveAccount(sql, account, profile, updatedData);
    sendJson(response, 201, { item: trashedRecord });
    return;
  }

  if (method === "POST" && pathname === "/api/trash/restore") {
    const trashed = data.trash.find(item => item.id === body.id);
    if (!trashed) throw new ApiError(404, "That recycle bin item was not found.");
    const collection = getCollection(data, trashed.type);
    if (!collection) throw new ApiError(400, "That recycle bin item has an invalid record type.");
    const record = trashed.record;
    const records = data[collection];
    if (trashed.type === "room" && records.some(item => item.number === record.number)) {
      throw new ApiError(409, "A room with that number already exists. Rename or move it to the recycle bin before restoring.");
    }
    if (["guest", "team"].includes(trashed.type) && records.some(item => item.email === record.email)) {
      throw new ApiError(409, trashed.type === "guest" ? "A guest with that email already exists." : "A team member with that email already exists.");
    }
    if (trashed.type === "reservation") {
      if (!data.rooms.some(room => room.id === record.roomId)) throw new ApiError(409, "Restore the reservation’s room before restoring this stay.");
      if (matchesReservationOverlap(records, record.roomId, record.checkIn, record.checkOut, record.id)) {
        throw new ApiError(409, "The room has another reservation for those dates.");
      }
    }
    const updatedData = structuredClone(data);
    updatedData[collection].push(record);
    updatedData.trash = updatedData.trash.filter(item => item.id !== trashed.id);
    await saveAccount(sql, account, profile, updatedData);
    sendJson(response, 200, { restored: record });
    return;
  }

  const trashMatch = pathname.match(/^\/api\/trash\/([a-fA-F0-9]{32})$/);
  if (trashMatch && method === "DELETE") {
    const trashed = data.trash.find(item => item.id === trashMatch[1]);
    if (!trashed) throw new ApiError(404, "That recycle bin item was not found.");
    if (trashed.type === "photo" && (trashed.record.url || trashed.record.pathname)) {
      await del(trashed.record.url || trashed.record.pathname);
    }
    const updatedData = structuredClone(data);
    updatedData.trash = updatedData.trash.filter(item => item.id !== trashed.id);
    await saveAccount(sql, account, profile, updatedData);
    sendJson(response, 200, { ok: true });
    return;
  }

  if (method === "POST" && pathname === "/api/photos") {
    if (data.photos.length >= 6) throw new ApiError(409, "You can add up to 6 hotel photos.");
    const name = String(body.name || "").trim().split(/[\\/]/).pop();
    const base64 = String(body.data || "");
    if (!name || name.length > 120) throw new ApiError(400, "Give your photo a name under 120 characters.");
    if (base64.length > 1048576) throw new ApiError(413, "This photo is too large. Choose a smaller image.");
    if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(base64)) {
      throw new ApiError(400, "The uploaded photo data is invalid.");
    }
    const imageBytes = Buffer.from(base64, "base64");
    if (imageBytes.length < 4 || imageBytes.length > 786432 ||
        imageBytes[0] !== 0xff || imageBytes[1] !== 0xd8 || imageBytes[2] !== 0xff) {
      throw new ApiError(400, "Upload a JPEG photo smaller than 768 KB.");
    }
    requirePhotoStorage();
    const id = newId();
    let blob;
    try {
      blob = await put(`photos/${account.id}/${id}.jpg`, imageBytes, {
        access: "public",
        contentType: "image/jpeg",
        addRandomSuffix: false
      });
    } catch (error) {
      console.error("MehStay photo storage upload failed:", error?.message || "Unexpected Vercel Blob error");
      throw new ApiError(503, "Vercel could not store this photo. Check that this project is connected to a public Blob store for Production, then redeploy.");
    }
    const photo = { id, name, mimeType: "image/jpeg", createdAt: new Date().toISOString(), pathname: blob.pathname, url: blob.url };
    const updatedData = structuredClone(data);
    updatedData.photos.push(photo);
    try {
      await saveAccount(sql, account, profile, updatedData);
    } catch (error) {
      await del(blob.url || blob.pathname);
      throw error;
    }
    sendJson(response, 201, { photo: { id: photo.id, name: photo.name, mimeType: photo.mimeType, createdAt: photo.createdAt } });
    return;
  }

  const photoMatch = pathname.match(/^\/api\/photos\/([a-fA-F0-9]{32})$/);
  if (photoMatch && method === "GET") {
    const photo = data.photos.find(item => item.id === photoMatch[1]);
    if (!photo) throw new ApiError(404, "Photo not found.");
    if (!photo.url && !photo.pathname) throw new ApiError(404, "Photo file not found.");
    const blobUrl = photo.url || `https://${process.env.BLOB_STORE_ID}.public.blob.vercel-storage.com/${photo.pathname}`;
    const upstream = await fetch(blobUrl);
    if (!upstream.ok || !upstream.body) throw new ApiError(404, "Photo file not found.");
    response.statusCode = 200;
    response.setHeader("Content-Type", upstream.headers.get("content-type") || photo.mimeType || "image/jpeg");
    response.setHeader("Cache-Control", "private, no-store");
    response.setHeader("X-Content-Type-Options", "nosniff");
    Readable.fromWeb(upstream.body).pipe(response);
    return;
  }

  sendError(response, 404, "That API route does not exist.");
}

export default async function handler(request, response) {
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("X-Frame-Options", "DENY");
  response.setHeader("Referrer-Policy", "same-origin");
  response.setHeader("Content-Security-Policy", "default-src 'self'; img-src 'self' data: blob: https://*.public.blob.vercel-storage.com; style-src 'self' 'unsafe-inline'; font-src 'self'; script-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
  if (request.method === "OPTIONS") {
    response.statusCode = 204;
    response.end();
    return;
  }
  try {
    const sql = getSql();
    await initializeDatabase(sql);
    await handleApi(request, response, sql);
  } catch (error) {
    if (error instanceof ApiError) {
      sendError(response, error.status, error.message);
      return;
    }
    console.error("MehStay API request failed:", error?.message || "Unexpected error");
    sendError(response, 500, "Something went wrong while handling your request.");
  }
}