export interface User {
  id: number;
  email: string;
  first_name: string;
  birthday: string | null;
  partner_code: string;
  is_verified: boolean;
  onboarding_complete: boolean;
  created_at: string;
}

export interface AuthResponse {
  access: string;
  refresh: string;
  user: User;
  is_new_user: boolean;
}

export interface Streak {
  current_count: number;
  longest_count: number;
  last_completed_at: string | null;
}

export interface SpecialDate {
  id: number;
  title: string;
  date: string;
}

export interface Partnership {
  id: number;
  initiator: User;
  partner: User;
  status: 'pending' | 'active' | 'paused' | 'ended';
  relation: string;
  streak: Streak | null;
  stardust: number;
  started_at: string;
  ended_at: string | null;
  anniversary: string | null;
  special_dates: SpecialDate[];
}

export interface MoodPartner {
  user: number;
  mood: string;
  timestamp: string | null;
}

export interface MoodResponse {
  initiator: MoodPartner;
  partner: MoodPartner;
}

export type AffectionType = 'kiss' | 'hug' | 'gratitude' | 'poke' | 'bite' | 'tease';

export interface Affection {
  id: number;
  sender: number;
  partnership: number;
  type: AffectionType;
  read: boolean;
  timestamp: string;
}

export interface ActivityResponse {
  stardust: number;
  streak: Streak;
  streak_incremented: boolean;
}

export interface AffectionCooldownError {
  error: string;
  remaining_seconds: number;
}

export interface JournalQuestion {
  id: number;
  label: string;
  question_text: string;
}

export interface JournalAnswer {
  id: number;
  answer_text: string;
  created_at: string;
}

export interface JournalResponse {
  partnership_question_id: number;
  question: JournalQuestion;
  my_answer: JournalAnswer | null;
  partner_answer: JournalAnswer | null;
  both_answered: boolean;
  is_soulmate?: boolean;
  stardust?: number;
  streak?: Streak;
  streak_incremented?: boolean;
}

export interface CalendarInfo {
  google_calendar_id: string;
  calendar_summary: string;
  is_shared: boolean;
}

export interface CalendarEvent {
  id: string;
  title: string;
  start: string;
  end: string;
  is_all_day: boolean;
  calendar_name: string;
}

export interface PartnerEvents {
  partner_id: number;
  partner_name: string;
  color: string;
  events: CalendarEvent[];
}

export interface EventInvite {
  id: number;
  sender: number;
  sender_name: string;
  recipient: number;
  recipient_name: string;
  partnership: number;
  title: string;
  description: string;
  start_time: string;
  end_time: string;
  status: 'pending' | 'accepted' | 'declined';
  created_at: string;
  other_recipients: string[];
}

export type SkinSlot = 'base_color' | 'surface_texture' | 'atmosphere' | 'celestial_accessory';

export interface SkinDefinition {
  id: number;
  slot: SkinSlot;
  slug: string;
  name: string;
  description: string;
  price: number;
  visual_config: Record<string, any>;
  sort_order: number;
  is_owned: boolean;
  is_equipped: boolean;
}

export interface SkinCatalog {
  base_color: SkinDefinition[];
  surface_texture: SkinDefinition[];
  atmosphere: SkinDefinition[];
  celestial_accessory: SkinDefinition[];
}

export interface SkinLoadout {
  base_color: SkinDefinition | null;
  surface_texture: SkinDefinition | null;
  atmosphere: SkinDefinition | null;
  celestial_accessory: SkinDefinition | null;
}

export interface PurchaseResponse {
  owned_skin: SkinDefinition;
  stardust_balance: number;
}

// --- Pet types ---

export type PetStatus = 'happy' | 'hungry' | 'sad';
export type PetInteractionType = 'feed' | 'play' | 'pet';

export interface Pet {
  id: number;
  partnership: number;
  species: 'cat' | 'dog';
  name: string;
  fur: string;
  eyes: string;
  head_accessory: string | null;
  neck_accessory: string | null;
  status: PetStatus;
  last_fed_at: string | null;
  last_played_at: string | null;
  last_petted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PetCatalogItem {
  id: string;
  label: string;
  item_type: 'fur' | 'eyes' | 'head_accessory' | 'neck_accessory';
  price: number;
  is_owned: boolean;
  colors?: Record<string, string>;
}

export interface PetCatalog {
  fur: PetCatalogItem[];
  eyes: PetCatalogItem[];
  head_accessory: PetCatalogItem[];
  neck_accessory: PetCatalogItem[];
}

export interface PetPurchaseResponse {
  stardust_balance: number;
  item_type: string;
  item_id: string;
}

export interface ActivityLog {
  id: number;
  user: number;
  user_name: string;
  activity_type: string;
  description: string;
  stardust_earned: number;
  created_at: string;
}

export interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isNewUser: boolean;
  signIn: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, firstName: string) => Promise<void>;
  signOut: () => Promise<void>;
  completeOnboarding: (birthday: string, firstName?: string) => Promise<void>;
  updateUser: (user: User) => void;
}
