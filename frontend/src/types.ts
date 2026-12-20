export type Role = 'organiser' | 'participant';

export type ExchangeStatus = 'open' | 'drawn' | 'completed';

export type GiftStatus = 'planning' | 'acquired' | 'wrapped' | 'delivered';

export type DestinationId =
  | 'overview'
  | 'citadel'
  | 'wishlist'
  | 'vault'
  | 'tower'
  | 'conservatory'
  | 'workshop';

export interface AuthUser {
  userId: string;
  email: string;
  name: string;
  mode: 'cognito' | 'local';
}

export interface Exchange {
  id: string;
  name: string;
  description: string;
  budget: number;
  currency: string;
  exchangeDate: string;
  status: ExchangeStatus;
  maxParticipants: number;
  inviteCode: string | null;
  role: Role;
  createdAt: string;
  drawnAt?: string | null;
}

export interface Participant {
  userId: string;
  name: string;
  role: Role;
  joinedAt: string;
}

export interface ExclusionRule {
  giverId: string;
  receiverId: string;
}

export interface WishlistItem {
  id: string;
  title: string;
  note: string;
  url: string;
}

export interface Assignment {
  receiverName: string;
  receiverWishlist: WishlistItem[];
  giftId: string;
  giftStatus: GiftStatus;
  updatedAt?: string;
}

export interface AnonymousMessage {
  id: string;
  direction: 'sent' | 'received';
  body: string;
  sentAt: string;
}

export interface SongDedication {
  id: string;
  title: string;
  artist: string;
  url: string;
  provider: string;
  note: string;
  isMine: boolean;
  createdAt: string;
}
