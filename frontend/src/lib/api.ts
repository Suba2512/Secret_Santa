import type {
  AnonymousMessage,
  Assignment,
  AuthUser,
  Exchange,
  ExclusionRule,
  GiftStatus,
  Participant,
  SongDedication,
  WishlistItem,
} from '../types';
import { getAccessToken, IS_COGNITO_ACTIVE } from './auth';
import { getSafeMessageByCode, SafeError, toSafeError } from './errors';
import { solveAssignments } from './matching';

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');
const USE_REMOTE_API = IS_COGNITO_ACTIVE && Boolean(API_BASE);
const REQUEST_TIMEOUT_MS = 12_000;
const LOCAL_DB_KEY = 'sss_local_kingdom_db_v1';

interface LocalExchangeRecord extends Exchange {
  organiserId: string;
}

interface LocalAssignmentRecord {
  exchangeId: string;
  giverId: string;
  receiverId: string;
  giftId: string;
  giftStatus: GiftStatus;
  updatedAt: string;
}

interface LocalDb {
  exchanges: LocalExchangeRecord[];
  members: Array<{ exchangeId: string; userId: string; name: string; role: 'organiser' | 'participant'; joinedAt: string }>;
  exclusions: Record<string, ExclusionRule[]>;
  wishlists: Record<string, WishlistItem[]>; // key: `${exchangeId}:${userId}`
  assignments: LocalAssignmentRecord[];
  messages: Array<{ id: string; exchangeId: string; senderId: string; recipientId: string; body: string; sentAt: string }>;
  dedications: Array<{ id: string; exchangeId: string; senderId: string; recipientId: string; title: string; artist: string; url: string; provider: string; note: string; createdAt: string }>;
}

const ALLOWED_GIFT_TRANSITIONS: Record<GiftStatus, GiftStatus[]> = {
  planning: ['acquired'],
  acquired: ['planning', 'wrapped'],
  wrapped: ['acquired', 'delivered'],
  delivered: [],
};

function readLocalDb(): LocalDb {
  try {
    const raw = localStorage.getItem(LOCAL_DB_KEY);
    if (raw) return JSON.parse(raw) as LocalDb;
  } catch {
    // Fall through to clean initial state.
  }
  return {
    exchanges: [],
    members: [],
    exclusions: {},
    wishlists: {},
    assignments: [],
    messages: [],
    dedications: [],
  };
}

function writeLocalDb(db: LocalDb): void {
  localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(db));
}

function makeInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

async function simulateNetworkDelay(ms = 260): Promise<void> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new SafeError(
      'OFFLINE',
      "No connection to the kingdom. Your changes are safe on this device. We'll reconnect when the network returns.",
      { status: 0 },
    );
  }
  await new Promise((r) => setTimeout(r, ms));
}

async function remoteRequest<T>(
  path: string,
  options: { method?: string; body?: unknown; timeoutMs?: number } = {},
): Promise<T> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new SafeError('OFFLINE', getSafeMessageByCode('OFFLINE'), { status: 0 });
  }

  const token = await getAccessToken();
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), options.timeoutMs ?? REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(`${API_BASE}${path}`, {
      method: options.method ?? 'GET',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });

    let data: Record<string, unknown> = {};
    try {
      data = (await res.json()) as Record<string, unknown>;
    } catch {
      data = {};
    }

    if (!res.ok) {
      const apiErr = (data.error ?? {}) as {
        code?: string;
        message?: string;
        fieldErrors?: Record<string, string>;
      };
      const code = apiErr.code ?? (res.status === 401 ? 'UNAUTHORIZED' : 'SERVICE_UNAVAILABLE');
      throw new SafeError(
        code,
        apiErr.message ?? getSafeMessageByCode(code),
        { status: res.status, fieldErrors: apiErr.fieldErrors },
      );
    }

    return data as T;
  } catch (err) {
    throw toSafeError(err);
  } finally {
    window.clearTimeout(timer);
  }
}

export async function listExchanges(user: AuthUser): Promise<Exchange[]> {
  if (USE_REMOTE_API) {
    const data = await remoteRequest<{ exchanges: Exchange[] }>('/exchanges');
    return data.exchanges;
  }
  await simulateNetworkDelay(180);
  const db = readLocalDb();
  const myMemberships = db.members.filter((m) => m.userId === user.userId);
  return myMemberships
    .map((m) => {
      const ex = db.exchanges.find((e) => e.id === m.exchangeId);
      return ex ? { ...ex, role: m.role } : null;
    })
    .filter((e): e is LocalExchangeRecord => Boolean(e))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function createExchange(
  user: AuthUser,
  input: { name: string; description: string; budget: number; currency: string; exchangeDate: string; maxParticipants: number },
): Promise<Exchange> {
  if (USE_REMOTE_API) {
    const data = await remoteRequest<{ exchange: Exchange }>('/exchanges', {
      method: 'POST',
      body: input,
    });
    return data.exchange;
  }
  await simulateNetworkDelay(420);
  const db = readLocalDb();
  const id = `ex_${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();
  const record: LocalExchangeRecord = {
    id,
    name: input.name.trim(),
    description: input.description.trim(),
    budget: input.budget,
    currency: input.currency,
    exchangeDate: input.exchangeDate,
    status: 'open',
    maxParticipants: input.maxParticipants,
    inviteCode: makeInviteCode(),
    role: 'organiser',
    organiserId: user.userId,
    createdAt: now,
  };
  db.exchanges.push(record);
  db.members.push({
    exchangeId: id,
    userId: user.userId,
    name: user.name,
    role: 'organiser',
    joinedAt: now,
  });
  writeLocalDb(db);
  return record;
}

export async function joinByInviteCode(user: AuthUser, inviteCode: string): Promise<Exchange> {
  const cleaned = inviteCode.trim().toUpperCase().replace(/[-\s]/g, '');
  if (USE_REMOTE_API) {
    const data = await remoteRequest<{ exchange: Exchange }>('/exchanges/join-by-code', {
      method: 'POST',
      body: { inviteCode: cleaned },
    });
    return data.exchange;
  }
  await simulateNetworkDelay(360);
  const db = readLocalDb();
  const ex = db.exchanges.find((e) => e.inviteCode === cleaned);
  if (!ex) {
    throw new SafeError('INVALID_INVITE', getSafeMessageByCode('INVALID_INVITE'), { status: 404 });
  }
  if (ex.status === 'completed') {
    throw new SafeError('EXCHANGE_COMPLETED', getSafeMessageByCode('EXCHANGE_COMPLETED'), { status: 409 });
  }
  if (ex.status !== 'open') {
    throw new SafeError('EXCHANGE_CLOSED', getSafeMessageByCode('EXCHANGE_CLOSED'), { status: 409 });
  }
  if (db.members.some((m) => m.exchangeId === ex.id && m.userId === user.userId)) {
    throw new SafeError('ALREADY_JOINED', getSafeMessageByCode('ALREADY_JOINED'), { status: 409 });
  }
  const currentCount = db.members.filter((m) => m.exchangeId === ex.id).length;
  if (currentCount >= ex.maxParticipants) {
    throw new SafeError('EXCHANGE_FULL', getSafeMessageByCode('EXCHANGE_FULL'), { status: 409 });
  }
  db.members.push({
    exchangeId: ex.id,
    userId: user.userId,
    name: user.name,
    role: 'participant',
    joinedAt: new Date().toISOString(),
  });
  writeLocalDb(db);
  return { ...ex, role: 'participant' };
}

export async function listParticipants(exchangeId: string): Promise<Participant[]> {
  if (USE_REMOTE_API) {
    const data = await remoteRequest<{ participants: Participant[] }>(
      `/exchanges/${exchangeId}/participants`,
    );
    return data.participants;
  }
  await simulateNetworkDelay(160);
  const db = readLocalDb();
  return db.members
    .filter((m) => m.exchangeId === exchangeId)
    .map(({ userId, name, role, joinedAt }) => ({ userId, name, role, joinedAt }));
}

export async function addDemoGuestLocal(exchangeId: string, name: string): Promise<Participant> {
  const db = readLocalDb();
  const ex = db.exchanges.find((e) => e.id === exchangeId);
  if (!ex || ex.status !== 'open') {
    throw new SafeError('EXCHANGE_CLOSED', getSafeMessageByCode('EXCHANGE_CLOSED'), { status: 409 });
  }
  const guestId = `guest_${crypto.randomUUID().slice(0, 8)}`;
  const entry = {
    exchangeId,
    userId: guestId,
    name: name.trim(),
    role: 'participant' as const,
    joinedAt: new Date().toISOString(),
  };
  db.members.push(entry);
  // Seed a thoughtful sample wish so the reveal feels alive in local testing.
  db.wishlists[`${exchangeId}:${guestId}`] = [
    {
      id: `w_${crypto.randomUUID().slice(0, 6)}`,
      title: 'A warm wool scarf or spiced loose-leaf tea',
      note: 'Deep forest green, burgundy, or winter blends.',
      url: '',
    },
  ];
  writeLocalDb(db);
  return { userId: entry.userId, name: entry.name, role: entry.role, joinedAt: entry.joinedAt };
}

export async function saveExclusions(exchangeId: string, rules: ExclusionRule[]): Promise<ExclusionRule[]> {
  if (USE_REMOTE_API) {
    const data = await remoteRequest<{ rules: ExclusionRule[] }>(
      `/exchanges/${exchangeId}/exclusions`,
      { method: 'PUT', body: { rules } },
    );
    return data.rules;
  }
  await simulateNetworkDelay(220);
  const db = readLocalDb();
  db.exclusions[exchangeId] = rules;
  writeLocalDb(db);
  return rules;
}

export async function drawMatches(exchangeId: string): Promise<{ drawnAt: string }> {
  if (USE_REMOTE_API) {
    return remoteRequest<{ drawnAt: string }>(`/exchanges/${exchangeId}/draw`, {
      method: 'POST',
    });
  }
  await simulateNetworkDelay(1400); // Deliberate suspenseful wax-seal animation duration.
  const db = readLocalDb();
  const ex = db.exchanges.find((e) => e.id === exchangeId);
  if (!ex) throw new SafeError('NOT_FOUND', getSafeMessageByCode('NOT_FOUND'), { status: 404 });
  if (ex.status === 'drawn') {
    throw new SafeError('ALREADY_DRAWN', getSafeMessageByCode('ALREADY_DRAWN'), { status: 409 });
  }
  const members = db.members.filter((m) => m.exchangeId === exchangeId);
  const rules = db.exclusions[exchangeId] ?? [];
  const map = solveAssignments(
    members.map((m) => m.userId),
    rules,
  );
  const now = new Date().toISOString();
  for (const [giverId, receiverId] of Object.entries(map)) {
    db.assignments.push({
      exchangeId,
      giverId,
      receiverId,
      giftId: `gift_${crypto.randomUUID().slice(0, 8)}`,
      giftStatus: 'planning',
      updatedAt: now,
    });
  }
  ex.status = 'drawn';
  ex.drawnAt = now;
  writeLocalDb(db);
  return { drawnAt: now };
}

export async function getMyAssignment(user: AuthUser, exchangeId: string): Promise<Assignment | null> {
  if (USE_REMOTE_API) {
    const data = await remoteRequest<{ assignment: Assignment | null }>(
      `/exchanges/${exchangeId}/my-assignment`,
    );
    return data.assignment;
  }
  await simulateNetworkDelay(500);
  const db = readLocalDb();
  const rec = db.assignments.find((a) => a.exchangeId === exchangeId && a.giverId === user.userId);
  if (!rec) return null;
  const receiver = db.members.find((m) => m.exchangeId === exchangeId && m.userId === rec.receiverId);
  return {
    receiverName: receiver?.name ?? 'Fellow Guest',
    receiverWishlist: db.wishlists[`${exchangeId}:${rec.receiverId}`] ?? [],
    giftId: rec.giftId,
    giftStatus: rec.giftStatus,
    updatedAt: rec.updatedAt,
  };
}

export async function getMyWishlist(user: AuthUser, exchangeId: string): Promise<WishlistItem[]> {
  if (USE_REMOTE_API) {
    const data = await remoteRequest<{ items: WishlistItem[] }>(
      `/exchanges/${exchangeId}/wishlist`,
    );
    return data.items;
  }
  await simulateNetworkDelay(160);
  const db = readLocalDb();
  return db.wishlists[`${exchangeId}:${user.userId}`] ?? [];
}

export async function saveMyWishlist(
  user: AuthUser,
  exchangeId: string,
  items: WishlistItem[],
): Promise<WishlistItem[]> {
  if (USE_REMOTE_API) {
    const data = await remoteRequest<{ items: WishlistItem[] }>(
      `/exchanges/${exchangeId}/wishlist`,
      { method: 'POST', body: { items } },
    );
    return data.items;
  }
  await simulateNetworkDelay(260);
  const db = readLocalDb();
  db.wishlists[`${exchangeId}:${user.userId}`] = items;
  writeLocalDb(db);
  return items;
}

export async function listMessages(user: AuthUser, exchangeId: string): Promise<AnonymousMessage[]> {
  if (USE_REMOTE_API) {
    const data = await remoteRequest<{ messages: AnonymousMessage[] }>(
      `/messages?exchangeId=${encodeURIComponent(exchangeId)}`,
    );
    return data.messages;
  }
  await simulateNetworkDelay(180);
  const db = readLocalDb();
  return db.messages
    .filter(
      (m) =>
        m.exchangeId === exchangeId &&
        (m.senderId === user.userId || m.recipientId === user.userId),
    )
    .map((m) => ({
      id: m.id,
      direction: m.senderId === user.userId ? 'sent' : 'received',
      body: m.body,
      sentAt: m.sentAt,
    }));
}

export async function sendMessage(
  user: AuthUser,
  exchangeId: string,
  body: string,
): Promise<AnonymousMessage> {
  if (USE_REMOTE_API) {
    const data = await remoteRequest<{ message: AnonymousMessage }>('/messages', {
      method: 'POST',
      body: { exchangeId, body },
    });
    return data.message;
  }
  await simulateNetworkDelay(300);
  const db = readLocalDb();
  const assign = db.assignments.find((a) => a.exchangeId === exchangeId && a.giverId === user.userId);
  if (!assign) {
    throw new SafeError('NO_ASSIGNMENT', getSafeMessageByCode('NO_ASSIGNMENT'), { status: 409 });
  }
  const msg = {
    id: `msg_${crypto.randomUUID().slice(0, 8)}`,
    exchangeId,
    senderId: user.userId,
    recipientId: assign.receiverId,
    body: body.trim(),
    sentAt: new Date().toISOString(),
  };
  db.messages.push(msg);
  writeLocalDb(db);
  return { id: msg.id, direction: 'sent', body: msg.body, sentAt: msg.sentAt };
}

export async function listDedications(user: AuthUser, exchangeId: string): Promise<SongDedication[]> {
  if (USE_REMOTE_API) {
    const data = await remoteRequest<{ dedications: SongDedication[] }>(
      `/dedications?exchangeId=${encodeURIComponent(exchangeId)}`,
    );
    return data.dedications;
  }
  await simulateNetworkDelay(180);
  const db = readLocalDb();
  return db.dedications
    .filter(
      (s) =>
        s.exchangeId === exchangeId &&
        (s.senderId === user.userId || s.recipientId === user.userId),
    )
    .map((s) => ({
      id: s.id,
      title: s.title,
      artist: s.artist,
      url: s.url,
      provider: s.provider,
      note: s.note,
      isMine: s.senderId === user.userId,
      createdAt: s.createdAt,
    }));
}

export async function createDedication(
  user: AuthUser,
  input: { exchangeId: string; title: string; artist: string; songUrl: string; provider: string; note: string },
): Promise<SongDedication> {
  if (USE_REMOTE_API) {
    const data = await remoteRequest<{ dedication: SongDedication }>('/dedications', {
      method: 'POST',
      body: input,
    });
    return data.dedication;
  }
  await simulateNetworkDelay(340);
  const db = readLocalDb();
  const existing = db.dedications.find(
    (s) => s.exchangeId === input.exchangeId && s.senderId === user.userId,
  );
  if (existing) {
    throw new SafeError('DEDICATION_EXISTS', getSafeMessageByCode('DEDICATION_EXISTS'), {
      status: 409,
    });
  }
  const assign = db.assignments.find(
    (a) => a.exchangeId === input.exchangeId && a.giverId === user.userId,
  );
  if (!assign) {
    throw new SafeError('NO_ASSIGNMENT', getSafeMessageByCode('NO_ASSIGNMENT'), { status: 409 });
  }
  const record = {
    id: `song_${crypto.randomUUID().slice(0, 8)}`,
    exchangeId: input.exchangeId,
    senderId: user.userId,
    recipientId: assign.receiverId,
    title: input.title.trim(),
    artist: input.artist.trim(),
    url: input.songUrl.trim(),
    provider: input.provider,
    note: input.note.trim(),
    createdAt: new Date().toISOString(),
  };
  db.dedications.push(record);
  writeLocalDb(db);
  return {
    id: record.id,
    title: record.title,
    artist: record.artist,
    url: record.url,
    provider: record.provider,
    note: record.note,
    isMine: true,
    createdAt: record.createdAt,
  };
}

export async function updateGiftStatus(giftId: string, target: GiftStatus): Promise<GiftStatus> {
  if (USE_REMOTE_API) {
    const data = await remoteRequest<{ status: GiftStatus }>(`/gifts/${giftId}/status`, {
      method: 'PATCH',
      body: { status: target },
    });
    return data.status;
  }
  await simulateNetworkDelay(260);
  const db = readLocalDb();
  const assign = db.assignments.find((a) => a.giftId === giftId);
  if (!assign) throw new SafeError('NOT_FOUND', getSafeMessageByCode('NOT_FOUND'), { status: 404 });
  if (assign.giftStatus !== target && !ALLOWED_GIFT_TRANSITIONS[assign.giftStatus].includes(target)) {
    throw new SafeError(
      'INVALID_STATUS_TRANSITION',
      getSafeMessageByCode('INVALID_STATUS_TRANSITION'),
      { status: 409 },
    );
  }
  assign.giftStatus = target;
  assign.updatedAt = new Date().toISOString();
  writeLocalDb(db);
  return target;
}

export { USE_REMOTE_API };
