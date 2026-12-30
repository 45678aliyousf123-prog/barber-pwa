export type UserRole = 'customer' | 'barber';
export type LocationKey = 'homs' | 'qadmus';
export type AppointmentStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';

export interface NotificationPrefs {
  locationChanges: boolean;
  appointments: boolean;
  promotions: boolean;
  posts: boolean;
  messages: boolean;
  loyalty: boolean;
}

export interface SafeUser {
  id: string;
  username: string;
  role: UserRole;
  firstName: string;
  fatherName: string;
  lastName: string;
  fullName: string;
  location: LocationKey | null;
  avatarUrl: string | null;
  suspended: boolean;
  mustChangePassword: boolean;
  favoriteServiceIds: string[];
  notificationPrefs: NotificationPrefs;
  createdAt: string;
}

export interface BusinessLocation {
  key: LocationKey;
  label: string;
  shortLabel: string;
  address: string;
  latitude: number;
  longitude: number;
  notes: string;
}

export interface BarberProfile {
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  publicPhone: string;
  currentLocation: LocationKey;
  locationUpdatedAt: string;
  locations: Record<LocationKey, BusinessLocation>;
}

export interface Service {
  id: string;
  name: string;
  description: string;
  price: number;
  durationMinutes: number;
  imageUrl: string | null;
  active: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface WorkingDay {
  dayOfWeek: number; // 0=Sun..6=Sat
  dayLabel: string;
  enabled: boolean;
  openTime: string; // HH:MM
  closeTime: string; // HH:MM
  breakStart: string; // HH:MM or ''
  breakEnd: string; // HH:MM or ''
}

export interface BlockedSlot {
  id: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM (empty if fullDay)
  endTime: string; // HH:MM (empty if fullDay)
  fullDay: boolean;
  reason: string;
  createdAt: string;
}

export interface AppSettings {
  timezone: string;
  currency: string;
  slotIntervalMinutes: number;
  cancellationHoursLimit: number;
  loyaltyEnabled: boolean;
  loyaltyRequiredPoints: number;
  reminderMinutesBefore: number;
}

export interface Appointment {
  id: string;
  customerId: string;
  customerName: string;
  customerUsername: string;
  serviceId: string;
  serviceName: string;
  price: number;
  durationMinutes: number;
  location: LocationKey;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  status: AppointmentStatus;
  notes: string;
  loyaltyAwarded: boolean;
  discountPercent: number;
  finalPrice: number;
  promotionTitle: string | null;
  rating: number | null;
  review: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TimeSlot {
  startTime: string;
  endTime: string;
  available: boolean;
  reason?: string;
}

export interface LoyaltyCard {
  customerId: string;
  customerName: string;
  customerUsername: string;
  points: number;
  totalCompletedHaircuts: number;
  totalRewardsEarned: number;
  updatedAt: string;
}

export interface LoyaltyTransaction {
  id: string;
  customerId: string;
  customerName: string;
  delta: number;
  balanceAfter: number;
  type: 'appointment_completed' | 'manual_add' | 'manual_deduct' | 'reward_earned';
  reason: string;
  appointmentId: string | null;
  actorName: string;
  createdAt: string;
}

export interface Reward {
  id: string;
  customerId: string;
  customerName: string;
  customerUsername: string;
  title: string;
  status: 'earned' | 'redeemed';
  earnedAt: string;
  redeemedAt: string | null;
}

export interface Promotion {
  id: string;
  title: string;
  description: string;
  discountPercent: number;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  serviceIds: string[]; // empty = all services
  imageUrl: string | null;
  active: boolean;
  createdAt: string;
}

export interface PostComment {
  id: string;
  postId: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  content: string;
  createdAt: string;
}

export interface Post {
  id: string;
  authorName: string;
  authorAvatar: string | null;
  content: string;
  images: string[];
  videoUrl: string | null;
  likes: string[]; // user ids
  comments: PostComment[];
  createdAt: string;
  updatedAt: string;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  senderRole: UserRole;
  senderName: string;
  text: string;
  imageUrl: string | null;
  readByBarber: boolean;
  readByCustomer: boolean;
  createdAt: string;
}

export interface ConversationSummary {
  id: string;
  customerId: string;
  customerName: string;
  customerUsername: string;
  customerAvatar: string | null;
  lastMessageText: string;
  lastMessageAt: string;
  unreadCount: number;
}

export interface AppNotification {
  id: string;
  userId: string;
  category: 'location' | 'appointment' | 'promotion' | 'post' | 'message' | 'loyalty';
  title: string;
  body: string;
  read: boolean;
  dedupKey: string | null;
  createdAt: string;
}

export interface CustomerAdminRow extends SafeUser {
  loyaltyPoints: number;
  totalAppointments: number;
  completedAppointments: number;
  pendingRewards: number;
}

export interface DashboardStats {
  totalCustomers: number;
  todayAppointments: number;
  pendingAppointments: number;
  confirmedAppointments: number;
  completedAppointments: number;
  cancelledAppointments: number;
  totalRevenue: number;
  monthlyRevenue: number;
  monthlyCompleted: number;
  popularServices: Array<{ serviceName: string; count: number; revenue: number }>;
  monthlySeries: Array<{ month: string; revenue: number; completed: number }>;
}

export interface PublicBootstrap {
  barberSetupRequired: boolean;
  envBarberConfigured: boolean;
  barberProfile: BarberProfile;
  settings: AppSettings;
  workingHours: WorkingDay[];
  services: Service[];
}
