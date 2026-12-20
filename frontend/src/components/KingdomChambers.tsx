import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Feather,
  Gift,
  KeyRound,
  Loader2,
  Lock,
  Music2,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  UserPlus,
} from 'lucide-react';
import type {
  AnonymousMessage,
  Assignment,
  AuthUser,
  DestinationId,
  Exchange,
  ExclusionRule,
  GiftStatus,
  Participant,
  SongDedication,
  WishlistItem,
} from '../types';
import {
  addDemoGuestLocal,
  createDedication,
  createExchange,
  drawMatches,
  getMyAssignment,
  getMyWishlist,
  joinByInviteCode,
  listDedications,
  listMessages,
  listParticipants,
  saveExclusions,
  saveMyWishlist,
  sendMessage,
  updateGiftStatus,
  USE_REMOTE_API,
} from '../lib/api';
import { toSafeError } from '../lib/errors';
import {
  validateBudget,
  validateFutureDate,
  validateInviteCode,
  validateOptionalUrl,
  validateSongUrl,
} from '../lib/validation';

interface ChamberProps {
  destination: Exclude<DestinationId, 'overview'>;
  user: AuthUser;
  exchanges: Exchange[];
  activeExchange: Exchange | null;
  onSelectExchange: (exchangeId: string) => void;
  onExchangesChanged: (selectId?: string) => Promise<void>;
  onClose: () => void;
  onNavigate: (dest: DestinationId) => void;
  onNotify: (tone: 'success' | 'info' | 'warning' | 'error', message: string) => void;
  onCelebrate: (eyebrow: string, title: string, message: string) => void;
}

const CHAMBER_META: Record<
  Exclude<DestinationId, 'overview'>,
  { eyebrow: string; title: string; subtitle: string }
> = {
  citadel: {
    eyebrow: 'The Citadel · Great Hall',
    title: 'Gather Your Circle',
    subtitle: 'Create an exchange, welcome guests, set exclusions, and seal the Secret Santa draw.',
  },
  wishlist: {
    eyebrow: 'Wishlist Atelier',
    title: 'Leaves of Wishing',
    subtitle: 'Inscribe thoughtful hints so your hidden Santa can gift with quiet precision.',
  },
  vault: {
    eyebrow: 'The Sealed Vault',
    title: 'Your Private Match',
    subtitle: 'Only your own wax-sealed assignment is ever summoned inside this chamber.',
  },
  tower: {
    eyebrow: "Messenger's Tower",
    title: 'Anonymous Whispers',
    subtitle: 'Send gentle clues or warm wishes without ever revealing your true name.',
  },
  conservatory: {
    eyebrow: 'Starlight Conservatory',
    title: 'Secret Serenade',
    subtitle: 'Dedicate a song from Spotify, Apple Music, or YouTube to your assigned giftee.',
  },
  workshop: {
    eyebrow: "Sleighwright's Workshop",
    title: 'Gift Chronicle',
    subtitle: 'Track your chosen present from first idea to ribbon-bound delivery.',
  },
};

const GIFT_STEPS: Array<{ id: GiftStatus; label: string; hint: string }> = [
  { id: 'planning', label: 'Planning', hint: 'Browsing wishes & gathering ideas' },
  { id: 'acquired', label: 'Acquired', hint: 'The gift is safely in hand' },
  { id: 'wrapped', label: 'Wrapped', hint: 'Ribboned and tagged beneath the boughs' },
  { id: 'delivered', label: 'Delivered', hint: 'Sent on its way to the celebration' },
];

export function KingdomChambers({
  destination,
  user,
  exchanges,
  activeExchange,
  onSelectExchange,
  onExchangesChanged,
  onClose,
  onNavigate,
  onNotify,
  onCelebrate,
}: ChamberProps) {
  const meta = CHAMBER_META[destination];

  return (
    <section className="chamber-overlay" aria-label={meta.title}>
      <div className="chamber-stage">
        <header className="chamber-header">
          <div className="chamber-header-top">
            <button type="button" className="link-quiet" onClick={onClose}>
              ← Return to Kingdom
            </button>

            {exchanges.length > 0 && (
              <label className="exchange-picker">
                <span>Exchange</span>
                <select
                  value={activeExchange?.id ?? ''}
                  onChange={(e) => onSelectExchange(e.target.value)}
                >
                  {exchanges.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          <div className="ornament-rule" aria-hidden="true" />
          <p className="eyebrow">{meta.eyebrow}</p>
          <h2 className="chamber-title">{meta.title}</h2>
          <p className="chamber-copy">{meta.subtitle}</p>
        </header>

        <div className="chamber-body">
          {destination === 'citadel' && (
            <CitadelView
              user={user}
              activeExchange={activeExchange}
              exchangesCount={exchanges.length}
              onExchangesChanged={onExchangesChanged}
              onNavigate={onNavigate}
              onNotify={onNotify}
              onCelebrate={onCelebrate}
            />
          )}
          {destination === 'wishlist' && (
            <WishlistView
              user={user}
              exchange={activeExchange}
              onNavigate={onNavigate}
              onNotify={onNotify}
            />
          )}
          {destination === 'vault' && (
            <VaultView
              user={user}
              exchange={activeExchange}
              onNavigate={onNavigate}
              onNotify={onNotify}
              onCelebrate={onCelebrate}
            />
          )}
          {destination === 'tower' && (
            <TowerView
              user={user}
              exchange={activeExchange}
              onNavigate={onNavigate}
              onNotify={onNotify}
              onCelebrate={onCelebrate}
            />
          )}
          {destination === 'conservatory' && (
            <ConservatoryView
              user={user}
              exchange={activeExchange}
              onNavigate={onNavigate}
              onNotify={onNotify}
              onCelebrate={onCelebrate}
            />
          )}
          {destination === 'workshop' && (
            <WorkshopView
              user={user}
              exchange={activeExchange}
              onNavigate={onNavigate}
              onNotify={onNotify}
              onCelebrate={onCelebrate}
            />
          )}
        </div>
      </div>
    </section>
  );
}

function NoExchangeState({ onGoCitadel }: { onGoCitadel: () => void }) {
  return (
    <div className="empty-state">
      <p className="empty-title">No exchange chosen yet.</p>
      <p className="empty-copy">
        Enter the Citadel to forge your first Secret Santa circle or join one with an invitation code.
      </p>
      <button type="button" className="btn-gold" onClick={onGoCitadel}>
        Open the Citadel
      </button>
    </div>
  );
}

function CitadelView({
  user,
  activeExchange,
  exchangesCount,
  onExchangesChanged,
  onNavigate,
  onNotify,
  onCelebrate,
}: {
  user: AuthUser;
  activeExchange: Exchange | null;
  exchangesCount: number;
  onExchangesChanged: (selectId?: string) => Promise<void>;
  onNavigate: (d: DestinationId) => void;
  onNotify: (t: 'success' | 'info' | 'warning' | 'error', m: string) => void;
  onCelebrate: (eyebrow: string, title: string, message: string) => void;
}) {
  const [tab, setTab] = useState<'manage' | 'create' | 'join'>(
    exchangesCount === 0 ? 'create' : 'manage',
  );
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [drawError, setDrawError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Create form state
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [budget, setBudget] = useState('1500');
  const [currency, setCurrency] = useState('INR');
  const [exchangeDate, setExchangeDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  });
  const [creating, setCreating] = useState(false);
  const [createErr, setCreateErr] = useState<Record<string, string>>({});

  // Join form state
  const [inviteCode, setInviteCode] = useState('');
  const [joining, setJoining] = useState(false);
  const [joinErr, setJoinErr] = useState<string | null>(null);

  // Exclusions & local demo guest
  const [exclusions, setExclusions] = useState<ExclusionRule[]>([]);
  const [exGiver, setExGiver] = useState('');
  const [exReceiver, setExReceiver] = useState('');
  const [demoGuestName, setDemoGuestName] = useState('');

  const loadParticipants = async () => {
    if (!activeExchange) return;
    setLoadingList(true);
    setListError(null);
    try {
      const list = await listParticipants(activeExchange.id);
      setParticipants(list);
    } catch (raw) {
      setListError(toSafeError(raw).message);
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    if (activeExchange && tab === 'manage') {
      void loadParticipants();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeExchange?.id, tab]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!name.trim()) errs.name = 'Give your exchange a memorable name.';
    const bErr = validateBudget(budget);
    if (bErr) errs.budget = bErr;
    const dErr = validateFutureDate(exchangeDate);
    if (dErr) errs.exchangeDate = dErr;
    setCreateErr(errs);
    if (Object.keys(errs).length) return;

    setCreating(true);
    try {
      const ex = await createExchange(user, {
        name,
        description,
        budget: Number(budget),
        currency,
        exchangeDate,
        maxParticipants: 30,
      });
      setName('');
      setDescription('');
      await onExchangesChanged(ex.id);
      setTab('manage');
      onCelebrate(
        'The Citadel Rings',
        `"${ex.name}" Is Born`,
        'Your winter exchange is ready. Share your invitation code so guests can gather.',
      );
    } catch (raw) {
      const err = toSafeError(raw);
      onNotify('error', err.message);
    } finally {
      setCreating(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    const codeErr = validateInviteCode(inviteCode);
    if (codeErr) {
      setJoinErr(codeErr);
      return;
    }
    setJoining(true);
    setJoinErr(null);
    try {
      const ex = await joinByInviteCode(user, inviteCode);
      setInviteCode('');
      await onExchangesChanged(ex.id);
      setTab('manage');
      onNotify('success', `You have joined "${ex.name}".`);
    } catch (raw) {
      setJoinErr(toSafeError(raw).message);
    } finally {
      setJoining(false);
    }
  };

  const handleAddDemoGuest = async () => {
    if (!activeExchange || !demoGuestName.trim()) return;
    try {
      await addDemoGuestLocal(activeExchange.id, demoGuestName);
      setDemoGuestName('');
      await loadParticipants();
      onNotify('info', 'Sample guest added for local testing.');
    } catch (raw) {
      onNotify('error', toSafeError(raw).message);
    }
  };

  const handleAddExclusion = async () => {
    if (!activeExchange || !exGiver || !exReceiver || exGiver === exReceiver) {
      onNotify('warning', 'Choose two different guests for an exclusion rule.');
      return;
    }
    if (exclusions.some((r) => r.giverId === exGiver && r.receiverId === exReceiver)) {
      onNotify('info', 'That exclusion rule is already listed.');
      return;
    }
    const next = [...exclusions, { giverId: exGiver, receiverId: exReceiver }];
    try {
      await saveExclusions(activeExchange.id, next);
      setExclusions(next);
      onNotify('success', 'Matching restriction saved.');
    } catch (raw) {
      onNotify('error', toSafeError(raw).message);
    }
  };

  const handleDraw = async () => {
    if (!activeExchange) return;
    setDrawing(true);
    setDrawError(null);
    try {
      await drawMatches(activeExchange.id);
      await onExchangesChanged(activeExchange.id);
      onCelebrate(
        'Envelopes Sealed',
        'The Secret Santa Circle Is Woven',
        'Every match respects your rules. Open the Sealed Vault to discover your private recipient.',
      );
    } catch (raw) {
      setDrawError(toSafeError(raw).message);
    } finally {
      setDrawing(false);
    }
  };

  const copyCode = async () => {
    if (!activeExchange?.inviteCode) return;
    try {
      await navigator.clipboard.writeText(activeExchange.inviteCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
      onNotify('info', 'Invitation code copied.');
    } catch {
      onNotify('warning', 'Select and copy the invitation code manually.');
    }
  };

  return (
    <div>
      <nav className="chamber-tabs" aria-label="Citadel actions">
        <button
          type="button"
          className={tab === 'manage' ? 'tab active' : 'tab'}
          onClick={() => setTab('manage')}
        >
          Current Circle
        </button>
        <button
          type="button"
          className={tab === 'create' ? 'tab active' : 'tab'}
          onClick={() => setTab('create')}
        >
          Create Exchange
        </button>
        <button
          type="button"
          className={tab === 'join' ? 'tab active' : 'tab'}
          onClick={() => setTab('join')}
        >
          Join by Code
        </button>
      </nav>

      {tab === 'create' && (
        <form onSubmit={handleCreate} noValidate className="fantasy-form">
          <label className="field">
            <span>Exchange Name</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Solstice Circle 2026"
              disabled={creating}
            />
            {createErr.name && <small className="field-error">{createErr.name}</small>}
          </label>
          <label className="field">
            <span>Short Note (optional)</span>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Handmade or cozy winter gifts encouraged."
              disabled={creating}
            />
          </label>
          <div className="field-row">
            <label className="field">
              <span>Gift Budget</span>
              <input
                type="number"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                min="1"
                disabled={creating}
              />
              {createErr.budget && <small className="field-error">{createErr.budget}</small>}
            </label>
            <label className="field">
              <span>Currency</span>
              <select value={currency} onChange={(e) => setCurrency(e.target.value)} disabled={creating}>
                <option value="INR">INR</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
              </select>
            </label>
          </div>
          <label className="field">
            <span>Exchange Date</span>
            <input
              type="date"
              value={exchangeDate}
              onChange={(e) => setExchangeDate(e.target.value)}
              disabled={creating}
            />
            {createErr.exchangeDate && <small className="field-error">{createErr.exchangeDate}</small>}
          </label>
          <div className="form-actions">
            <button type="submit" className="btn-gold" disabled={creating}>
              {creating ? <Loader2 size={15} className="spin" /> : <Crown size={15} strokeWidth={1.6} />}
              {creating ? 'Founding Exchange…' : 'Found Exchange'}
            </button>
          </div>
        </form>
      )}

      {tab === 'join' && (
        <form onSubmit={handleJoin} noValidate className="fantasy-form">
          <p className="chamber-copy">
            Enter the 6-character invitation code shared by your exchange organiser.
          </p>
          <label className="field">
            <span>Invitation Code</span>
            <input
              type="text"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
              placeholder="e.g. WNTR42"
              disabled={joining}
            />
            {joinErr && <small className="field-error">{joinErr}</small>}
          </label>
          <div className="form-actions">
            <button type="submit" className="btn-gold" disabled={joining}>
              {joining ? <Loader2 size={15} className="spin" /> : <KeyRound size={15} />}
              {joining ? 'Checking Seal…' : 'Join Exchange'}
            </button>
          </div>
        </form>
      )}

      {tab === 'manage' && !activeExchange && (
        <div className="empty-state">
          <p className="empty-title">The Great Hall awaits its first gathering.</p>
          <p className="empty-copy">Create an exchange or enter an invitation code to begin.</p>
          <div className="hero-actions">
            <button type="button" className="btn-gold" onClick={() => setTab('create')}>
              Create Exchange
            </button>
            <button type="button" className="btn-ghost" onClick={() => setTab('join')}>
              Join by Code
            </button>
          </div>
        </div>
      )}

      {tab === 'manage' && activeExchange && (
        <div className="manage-flow">
          <div className="meta-strip">
            <div>
              <span className="meta-label">Status</span>
              <span className="meta-value">
                {activeExchange.status === 'open'
                  ? 'Gathering Guests'
                  : activeExchange.status === 'drawn'
                    ? 'Matches Sealed'
                    : 'Concluded'}
              </span>
            </div>
            <div>
              <span className="meta-label">Budget</span>
              <span className="meta-value">
                {activeExchange.currency} {activeExchange.budget}
              </span>
            </div>
            <div>
              <span className="meta-label">Date</span>
              <span className="meta-value">{activeExchange.exchangeDate}</span>
            </div>
            <div>
              <span className="meta-label">Your Role</span>
              <span className="meta-value">{activeExchange.role}</span>
            </div>
          </div>

          {activeExchange.inviteCode && activeExchange.status === 'open' && (
            <div className="invite-band">
              <div>
                <span className="meta-label">Invitation Code</span>
                <strong className="invite-code">{activeExchange.inviteCode}</strong>
              </div>
              <button type="button" className="btn-ghost" onClick={copyCode}>
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? 'Copied' : 'Copy Code'}
              </button>
            </div>
          )}

          <div className="ornament-rule subtle" aria-hidden="true" />
          <div className="section-head">
            <h3>Guests ({participants.length})</h3>
            <button type="button" className="link-quiet" onClick={() => void loadParticipants()}>
              <RefreshCw size={13} /> Refresh
            </button>
          </div>

          {loadingList && (
            <p className="loading-line">
              <Loader2 size={14} className="spin" /> Summoning the guest ledger…
            </p>
          )}
          {listError && (
            <div className="inline-notice tone-error">
              <span>{listError}</span>
              <button type="button" className="link-gold" onClick={() => void loadParticipants()}>
                Retry
              </button>
            </div>
          )}

          {!loadingList && !listError && participants.length === 0 && (
            <p className="empty-copy">No guests yet. Share your invitation code to invite friends.</p>
          )}

          <ul className="ledger-list">
            {participants.map((p) => (
              <li key={p.userId}>
                <span>{p.name}</span>
                <span className="ledger-tag">{p.role}</span>
              </li>
            ))}
          </ul>

          {!USE_REMOTE_API && activeExchange.role === 'organiser' && activeExchange.status === 'open' && (
            <div className="inline-add">
              <input
                type="text"
                value={demoGuestName}
                onChange={(e) => setDemoGuestName(e.target.value)}
                placeholder="Add sample guest for local testing (e.g. Arya)"
              />
              <button type="button" className="btn-ghost" onClick={() => void handleAddDemoGuest()}>
                <UserPlus size={14} /> Add Guest
              </button>
            </div>
          )}

          {activeExchange.role === 'organiser' && activeExchange.status === 'open' && (
            <>
              <div className="ornament-rule subtle" aria-hidden="true" />
              <h3>Matching Exclusions</h3>
              <p className="quiet-note">
                Optional: prevent specific pairings (for example, partners or siblings).
              </p>
              <div className="exclusion-row">
                <select value={exGiver} onChange={(e) => setExGiver(e.target.value)}>
                  <option value="">Guest…</option>
                  {participants.map((p) => (
                    <option key={p.userId} value={p.userId}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <span className="quiet-sep">cannot gift</span>
                <select value={exReceiver} onChange={(e) => setExReceiver(e.target.value)}>
                  <option value="">Guest…</option>
                  {participants.map((p) => (
                    <option key={p.userId} value={p.userId}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <button type="button" className="btn-ghost" onClick={() => void handleAddExclusion()}>
                  Add Rule
                </button>
              </div>
              {exclusions.length > 0 && (
                <ul className="ledger-list compact">
                  {exclusions.map((r, i) => {
                    const gName = participants.find((p) => p.userId === r.giverId)?.name ?? 'Guest';
                    const rName = participants.find((p) => p.userId === r.receiverId)?.name ?? 'Guest';
                    return (
                      <li key={`${r.giverId}-${r.receiverId}-${i}`}>
                        <span>
                          {gName} cannot gift {rName}
                        </span>
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label="Remove exclusion"
                          onClick={async () => {
                            const next = exclusions.filter((_, idx) => idx !== i);
                            await saveExclusions(activeExchange.id, next);
                            setExclusions(next);
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}

              {drawError && (
                <p className="inline-notice tone-error" role="alert">
                  {drawError}
                </p>
              )}

              <div className="form-actions">
                <button type="button" className="btn-gold" disabled={drawing} onClick={() => void handleDraw()}>
                  {drawing ? <Loader2 size={15} className="spin" /> : <Lock size={15} strokeWidth={1.6} />}
                  {drawing ? 'Weaving & Sealing Envelopes…' : 'Seal Secret Santa Draw'}
                </button>
              </div>
            </>
          )}

          {activeExchange.status === 'drawn' && (
            <div className="form-actions">
              <button type="button" className="btn-gold" onClick={() => onNavigate('vault')}>
                Open the Sealed Vault
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function WishlistView({
  user,
  exchange,
  onNavigate,
  onNotify,
}: {
  user: AuthUser;
  exchange: Exchange | null;
  onNavigate: (d: DestinationId) => void;
  onNotify: (t: 'success' | 'info' | 'warning' | 'error', m: string) => void;
}) {
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [url, setUrl] = useState('');
  const [errs, setErrs] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!exchange) return;
    setLoading(true);
    void getMyWishlist(user, exchange.id)
      .then(setItems)
      .catch((raw) => onNotify('error', toSafeError(raw).message))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exchange?.id]);

  if (!exchange) return <NoExchangeState onGoCitadel={() => onNavigate('citadel')} />;

  const persist = async (next: WishlistItem[], message: string) => {
    setSaving(true);
    try {
      await saveMyWishlist(user, exchange.id, next);
      setItems(next);
      onNotify('success', message);
    } catch (raw) {
      onNotify('error', toSafeError(raw).message);
    } finally {
      setSaving(false);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrs: Record<string, string> = {};
    if (!title.trim()) nextErrs.title = 'Describe what you would love to receive.';
    const urlErr = validateOptionalUrl(url);
    if (urlErr) nextErrs.url = urlErr;
    setErrs(nextErrs);
    if (Object.keys(nextErrs).length) return;

    const entry: WishlistItem = {
      id: `w_${crypto.randomUUID().slice(0, 8)}`,
      title: title.trim(),
      note: note.trim(),
      url: url.trim(),
    };
    await persist([...items, entry], 'Wish inscribed on your scroll.');
    setTitle('');
    setNote('');
    setUrl('');
  };

  return (
    <div>
      {loading ? (
        <p className="loading-line">
          <Loader2 size={14} className="spin" /> Unrolling your wishlist scroll…
        </p>
      ) : items.length === 0 ? (
        <p className="empty-copy">
          Your scroll is still blank. Add a book, scent, craft, or favorite treat to guide your Santa.
        </p>
      ) : (
        <ul className="ledger-list">
          {items.map((item) => (
            <li key={item.id} className="wish-row">
              <div>
                <strong>{item.title}</strong>
                {item.note && <p className="ledger-sub">{item.note}</p>}
                {item.url && (
                  <a href={item.url} target="_blank" rel="noreferrer" className="link-gold">
                    View reference link
                  </a>
                )}
              </div>
              <button
                type="button"
                className="icon-btn"
                disabled={saving}
                aria-label="Remove wish"
                onClick={() => void persist(items.filter((i) => i.id !== item.id), 'Wish removed.')}
              >
                <Trash2 size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="ornament-rule subtle" aria-hidden="true" />
      <form onSubmit={handleAdd} noValidate className="fantasy-form">
        <label className="field">
          <span>New Wish</span>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Hand-poured cedar candle or hardcover novel"
            disabled={saving}
          />
          {errs.title && <small className="field-error">{errs.title}</small>}
        </label>
        <label className="field">
          <span>Details or Preferences (optional)</span>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Sizes, colors, allergens, or favorite authors"
            disabled={saving}
          />
        </label>
        <label className="field">
          <span>Link (optional)</span>
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://..."
            disabled={saving}
          />
          {errs.url && <small className="field-error">{errs.url}</small>}
        </label>
        <div className="form-actions">
          <button type="submit" className="btn-gold" disabled={saving}>
            {saving ? <Loader2 size={15} className="spin" /> : <Plus size={15} />}
            {saving ? 'Saving Wish…' : 'Add to Wishlist'}
          </button>
        </div>
      </form>
    </div>
  );
}

function VaultView({
  user,
  exchange,
  onNavigate,
  onNotify,
  onCelebrate,
}: {
  user: AuthUser;
  exchange: Exchange | null;
  onNavigate: (d: DestinationId) => void;
  onNotify: (t: 'success' | 'info' | 'warning' | 'error', m: string) => void;
  onCelebrate: (eyebrow: string, title: string, message: string) => void;
}) {
  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [loading, setLoading] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [holdProgress, setHoldProgress] = useState(0);
  const holdTimerRef = useRef<number | null>(null);
  const holdStartRef = useRef<number>(0);

  const stopHold = () => {
    if (holdTimerRef.current !== null) {
      window.cancelAnimationFrame(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setHoldProgress(0);
  };

  useEffect(() => stopHold, []);

  const triggerReveal = (target: Assignment) => {
    stopHold();
    setRevealed(true);
    onCelebrate(
      'The Wax Seal Breaks',
      `You Have ${target.receiverName}!`,
      'Keep this joyful secret safe beneath the winter snow. Explore their wishes below.',
    );
    onNotify('info', 'Your seal is broken. Keep this secret safe.');
  };

  const startHold = (target: Assignment) => {
    if (holdTimerRef.current !== null) return;
    holdStartRef.current = performance.now();
    const duration = 1250;
    const tick = (now: number) => {
      const pct = Math.min(1, (now - holdStartRef.current) / duration);
      setHoldProgress(pct);
      if (pct >= 1) {
        triggerReveal(target);
        return;
      }
      holdTimerRef.current = window.requestAnimationFrame(tick);
    };
    holdTimerRef.current = window.requestAnimationFrame(tick);
  };

  const load = async () => {
    if (!exchange) return;
    setLoading(true);
    setError(null);
    try {
      const data = await getMyAssignment(user, exchange.id);
      setAssignment(data);
    } catch (raw) {
      setError(toSafeError(raw).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setRevealed(false);
    setAssignment(null);
    if (exchange?.status === 'drawn' || exchange?.status === 'completed') {
      void load();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exchange?.id, exchange?.status]);

  if (!exchange) return <NoExchangeState onGoCitadel={() => onNavigate('citadel')} />;

  if (exchange.status === 'open') {
    return (
      <div className="empty-state">
        <p className="empty-title">The vault remains sealed.</p>
        <p className="empty-copy">
          Once the organiser completes matching in the Citadel, your private assignment will appear here.
        </p>
        <button type="button" className="btn-ghost" onClick={() => onNavigate('citadel')}>
          Return to the Citadel
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <p className="loading-line">
        <Loader2 size={15} className="spin" /> Unsealing your private envelope…
      </p>
    );
  }

  if (error) {
    return (
      <div className="inline-notice tone-error">
        <span>{error}</span>
        <button type="button" className="link-gold" onClick={() => void load()}>
          Retry
        </button>
      </div>
    );
  }

  if (!assignment) {
    return (
      <div className="empty-state">
        <p className="empty-title">No envelope bears your name yet.</p>
        <p className="empty-copy">Ask your exchange organiser if the draw has been completed.</p>
      </div>
    );
  }

  if (!revealed) {
    const circumference = 2 * Math.PI * 52;
    const dashOffset = circumference * (1 - holdProgress);
    return (
      <div className="reveal-veil">
        <button
          type="button"
          className={holdProgress > 0 ? 'wax-seal-hold holding' : 'wax-seal-hold'}
          aria-label="Press and hold to melt the wax seal and reveal your Secret Santa match"
          onPointerDown={() => startHold(assignment)}
          onPointerUp={stopHold}
          onPointerLeave={stopHold}
          onPointerCancel={stopHold}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              triggerReveal(assignment);
            }
          }}
        >
          <svg className="wax-progress-ring" width="124" height="124" viewBox="0 0 124 124" aria-hidden="true">
            <circle className="ring-track" cx="62" cy="62" r="52" />
            <circle
              className="ring-fill"
              cx="62"
              cy="62"
              r="52"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
            />
          </svg>
          <span className="wax-seal-core">
            <Lock size={24} strokeWidth={1.45} />
          </span>
        </button>

        <p className="eyebrow seal-hint">
          {holdProgress > 0 ? 'Melting the Seal…' : 'Press & Hold to Break Seal'}
        </p>
        <p className="chamber-copy">
          Your private Secret Santa assignment is ready. Ensure no one is peeking over your shoulder.
        </p>
      </div>
    );
  }

  return (
    <div className="reveal-open">
      <p className="eyebrow">You Are Secret Santa For</p>
      <h3 className="reveal-name">{assignment.receiverName}</h3>
      <div className="ornament-rule subtle" aria-hidden="true" />
      <p className="meta-label">Their Wishlist</p>
      {assignment.receiverWishlist.length === 0 ? (
        <p className="empty-copy">
          They have not inscribed wishes yet — send an anonymous note from Messenger&apos;s Tower!
        </p>
      ) : (
        <ul className="ledger-list">
          {assignment.receiverWishlist.map((w) => (
            <li key={w.id}>
              <div>
                <strong>{w.title}</strong>
                {w.note && <p className="ledger-sub">{w.note}</p>}
              </div>
              {w.url && (
                <a href={w.url} target="_blank" rel="noreferrer" className="link-gold">
                  Link
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="form-actions">
        <button type="button" className="btn-gold" onClick={() => onNavigate('tower')}>
          Send Anonymous Note
        </button>
        <button type="button" className="btn-ghost" onClick={() => onNavigate('workshop')}>
          Track Gift Progress
        </button>
      </div>
    </div>
  );
}

function TowerView({
  user,
  exchange,
  onNavigate,
  onNotify,
  onCelebrate,
}: {
  user: AuthUser;
  exchange: Exchange | null;
  onNavigate: (d: DestinationId) => void;
  onNotify: (t: 'success' | 'info' | 'warning' | 'error', m: string) => void;
  onCelebrate: (eyebrow: string, title: string, message: string) => void;
}) {
  const [messages, setMessages] = useState<AnonymousMessage[]>([]);
  const [body, setBody] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!exchange) return;
    setLoading(true);
    void listMessages(user, exchange.id)
      .then(setMessages)
      .catch((raw) => onNotify('error', toSafeError(raw).message))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exchange?.id]);

  if (!exchange) return <NoExchangeState onGoCitadel={() => onNavigate('citadel')} />;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    setSending(true);
    try {
      const msg = await sendMessage(user, exchange.id, body);
      setMessages((prev) => [...prev, msg]);
      setBody('');
      onCelebrate(
        "Messenger's Tower",
        'Whisper Sent on the Wind',
        'Your anonymous note is on its way to your giftee without revealing your name.',
      );
    } catch (raw) {
      onNotify('error', toSafeError(raw).message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div>
      {loading ? (
        <p className="loading-line">
          <Loader2 size={14} className="spin" /> Listening at the tower window…
        </p>
      ) : messages.length === 0 ? (
        <div className="empty-state compact">
          <Feather size={20} strokeWidth={1.4} />
          <p className="empty-copy">
            The tower is quiet tonight. Send a gentle clue or warm greeting once matching is complete.
          </p>
        </div>
      ) : (
        <ul className="ledger-list">
          {messages.map((m) => (
            <li key={m.id} className="whisper-row">
              <div>
                <span className="ledger-tag">
                  {m.direction === 'sent' ? 'Sent to your giftee' : 'From your Secret Santa'}
                </span>
                <p className="whisper-body">{m.body}</p>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="ornament-rule subtle" aria-hidden="true" />
      <form onSubmit={handleSend} className="fantasy-form">
        <label className="field">
          <span>Anonymous Note to Your Giftee</span>
          <textarea
            rows={3}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="A small winter clue or question about sizes, flavors, or colors…"
            disabled={sending || exchange.status === 'open'}
          />
        </label>
        <div className="form-actions">
          <button
            type="submit"
            className="btn-gold"
            disabled={sending || !body.trim() || exchange.status === 'open'}
          >
            {sending ? <Loader2 size={15} className="spin" /> : <Send size={14} />}
            {sending ? 'Sending…' : 'Send Whisper'}
          </button>
        </div>
      </form>
    </div>
  );
}

function ConservatoryView({
  user,
  exchange,
  onNavigate,
  onNotify,
  onCelebrate,
}: {
  user: AuthUser;
  exchange: Exchange | null;
  onNavigate: (d: DestinationId) => void;
  onNotify: (t: 'success' | 'info' | 'warning' | 'error', m: string) => void;
  onCelebrate: (eyebrow: string, title: string, message: string) => void;
}) {
  const [dedications, setDedications] = useState<SongDedication[]>([]);
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [songUrl, setSongUrl] = useState('');
  const [note, setNote] = useState('');
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!exchange) return;
    setLoading(true);
    void listDedications(user, exchange.id)
      .then(setDedications)
      .catch((raw) => onNotify('error', toSafeError(raw).message))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exchange?.id]);

  if (!exchange) return <NoExchangeState onGoCitadel={() => onNavigate('citadel')} />;

  const alreadySent = dedications.some((d) => d.isMine);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrs: Record<string, string> = {};
    if (!title.trim()) nextErrs.title = 'Enter the song title.';
    const { error, provider } = validateSongUrl(songUrl);
    if (error) nextErrs.songUrl = error;
    setErrs(nextErrs);
    if (Object.keys(nextErrs).length) return;

    setSaving(true);
    try {
      const created = await createDedication(user, {
        exchangeId: exchange.id,
        title,
        artist,
        songUrl,
        provider,
        note,
      });
      setDedications((prev) => [...prev, created]);
      setTitle('');
      setArtist('');
      setSongUrl('');
      setNote('');
      onCelebrate(
        'Starlight Conservatory',
        'Song Dedication Sealed',
        `"${created.title}" is now resting softly under the conservatory dome for your giftee.`,
      );
    } catch (raw) {
      onNotify('error', toSafeError(raw).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      {loading ? (
        <p className="loading-line">
          <Loader2 size={14} className="spin" /> Tuning the conservatory…
        </p>
      ) : dedications.length === 0 ? (
        <div className="empty-state compact">
          <Music2 size={20} strokeWidth={1.4} />
          <p className="empty-copy">
            No song dedications yet. Seal one track from Spotify, Apple Music, or YouTube for your giftee.
          </p>
        </div>
      ) : (
        <ul className="ledger-list">
          {dedications.map((d) => (
            <li key={d.id}>
              <div>
                <span className="ledger-tag">{d.isMine ? 'Dedicated by you' : 'Dedicated to you'}</span>
                <p>
                  <strong>{d.title}</strong>
                  {d.artist ? ` — ${d.artist}` : ''}
                </p>
                {d.note && <p className="ledger-sub">{d.note}</p>}
              </div>
              <a href={d.url} target="_blank" rel="noreferrer" className="link-gold">
                {d.provider}
              </a>
            </li>
          ))}
        </ul>
      )}

      {!alreadySent && (
        <>
          <div className="ornament-rule subtle" aria-hidden="true" />
          <form onSubmit={handleSubmit} noValidate className="fantasy-form">
            <div className="field-row">
              <label className="field">
                <span>Song Title</span>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Winter Hymn"
                  disabled={saving || exchange.status === 'open'}
                />
                {errs.title && <small className="field-error">{errs.title}</small>}
              </label>
              <label className="field">
                <span>Artist (optional)</span>
                <input
                  type="text"
                  value={artist}
                  onChange={(e) => setArtist(e.target.value)}
                  placeholder="Artist name"
                  disabled={saving || exchange.status === 'open'}
                />
              </label>
            </div>
            <label className="field">
              <span>Music Link (Spotify, Apple Music, or YouTube)</span>
              <input
                type="url"
                value={songUrl}
                onChange={(e) => setSongUrl(e.target.value)}
                placeholder="https://open.spotify.com/track/..."
                disabled={saving || exchange.status === 'open'}
              />
              {errs.songUrl && <small className="field-error">{errs.songUrl}</small>}
            </label>
            <label className="field">
              <span>Dedication Note (optional)</span>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Thought this song matched your winter mood."
                disabled={saving || exchange.status === 'open'}
              />
            </label>
            <div className="form-actions">
              <button
                type="submit"
                className="btn-gold"
                disabled={saving || exchange.status === 'open'}
              >
                {saving ? <Loader2 size={15} className="spin" /> : <Music2 size={14} />}
                {saving ? 'Sealing Song…' : 'Seal Dedication'}
              </button>
            </div>
          </form>
        </>
      )}
    </div>
  );
}

function WorkshopView({
  user,
  exchange,
  onNavigate,
  onNotify,
  onCelebrate,
}: {
  user: AuthUser;
  exchange: Exchange | null;
  onNavigate: (d: DestinationId) => void;
  onNotify: (t: 'success' | 'info' | 'warning' | 'error', m: string) => void;
  onCelebrate: (eyebrow: string, title: string, message: string) => void;
}) {
  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [loading, setLoading] = useState(false);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    if (!exchange || exchange.status === 'open') return;
    setLoading(true);
    void getMyAssignment(user, exchange.id)
      .then(setAssignment)
      .catch((raw) => onNotify('error', toSafeError(raw).message))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exchange?.id, exchange?.status]);

  if (!exchange) return <NoExchangeState onGoCitadel={() => onNavigate('citadel')} />;

  if (exchange.status === 'open') {
    return (
      <div className="empty-state">
        <Gift size={22} strokeWidth={1.4} />
        <p className="empty-title">The workbench awaits the draw.</p>
        <p className="empty-copy">
          Return once Secret Santa assignments are sealed to track your gift progress.
        </p>
      </div>
    );
  }

  if (loading || !assignment) {
    return (
      <p className="loading-line">
        <Loader2 size={14} className="spin" /> Lighting the workshop hearth…
      </p>
    );
  }

  const currentIdx = GIFT_STEPS.findIndex((s) => s.id === assignment.giftStatus);

  const moveTo = async (status: GiftStatus) => {
    setUpdating(true);
    try {
      const updated = await updateGiftStatus(assignment.giftId, status);
      setAssignment((prev) => (prev ? { ...prev, giftStatus: updated } : prev));
      if (updated === 'delivered') {
        onCelebrate(
          "Sleighwright's Workshop",
          'Gift Delivered!',
          `Your winter gift for ${assignment.receiverName} has completed its journey.`,
        );
      } else {
        onCelebrate(
          "Sleighwright's Workshop",
          `Stage Complete: ${updated.charAt(0).toUpperCase() + updated.slice(1)}`,
          `Your gift chronicle for ${assignment.receiverName} moves gracefully forward.`,
        );
      }
    } catch (raw) {
      onNotify('error', toSafeError(raw).message);
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="workshop-flow">
      <p className="chamber-copy">
        Gift chronicle for <strong>{assignment.receiverName}</strong>
      </p>
      <ol className="timeline-track">
        {GIFT_STEPS.map((step, idx) => {
          const isCurrent = step.id === assignment.giftStatus;
          const isDone = idx < currentIdx;
          const isAdjacent = Math.abs(idx - currentIdx) === 1 && assignment.giftStatus !== 'delivered';
          return (
            <li key={step.id} className={`timeline-step ${isCurrent ? 'current' : isDone ? 'done' : ''}`}>
              <div className="step-dot">{isDone ? <Check size={12} /> : idx + 1}</div>
              <div className="step-text">
                <strong>{step.label}</strong>
                <span>{step.hint}</span>
              </div>
              {isAdjacent && (
                <button
                  type="button"
                  className="btn-ghost"
                  disabled={updating}
                  onClick={() => void moveTo(step.id)}
                >
                  Mark {step.label}
                </button>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
