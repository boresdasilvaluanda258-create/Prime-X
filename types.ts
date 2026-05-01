export enum UserRole {
  GUEST = 'guest',
  CUSTOMER = 'customer',
  VENDOR = 'vendor',
  MODERATOR = 'moderator',
  SUPPORT = 'support',
  ADMIN = 'admin',
  SUPER_ADMIN = 'super_admin'
}

export enum UserStatus {
  ACTIVE = 'active',
  SUSPENDED = 'suspended',
  BANNED = 'banned'
}

export enum ProductCategory {
  SOFTWARE = 'Software',
  COURSE = 'Curso',
  EBOOK = 'Ebook',
  TEMPLATES = 'Templates',
  OTHERS = 'Outros'
}

export enum VendorLevel {
  BEGINNER = 'Iniciante',
  PREMIUM = 'Premium',
  VERIFIED = 'Verificado'
}

export enum UserAccountType {
  CLIENT = 'client',
  VENDOR = 'vendor',
  AFFILIATE = 'affiliate'
}

export enum KYCStatus {
  NOT_SUBMITTED = 'not_submitted',
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected'
}

export enum Currency {
  MZN = 'MZN',
  USD = 'USD',
  EUR = 'EUR',
  BRL = 'BRL'
}

export interface RegionalPricing {
  countryCode: string;
  adjustmentFactor: number; // e.g., 0.9 for -10%, 1.2 for +20%
  currency: Currency;
  label: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar: string;
  balance: number;
  status: UserStatus;
  vendorLevel?: VendorLevel;
  joinedAt: string;
  lastActive: string;
  phone?: string;
  location?: {
    address?: string;
    city?: string;
    country?: string;
    postalCode?: string;
  };
  bankingData?: {
    paypalEmail?: string;
    mpesaNumber?: string;
    emolaNumber?: string;
    paypalVerified?: boolean;
    mpesaVerified?: boolean;
    emolaVerified?: boolean;
  };
  isProfileComplete?: boolean;
  ipAddress?: string;
  lastLogin?: string;
  twoFactorEnabled?: boolean;
  accountType?: UserAccountType;
  kycStatus?: KYCStatus;
  kycDocuments?: {
    idFront?: string;
    idBack?: string;
    selfie?: string;
    proofOfAddress?: string;
  };
  storeData?: {
    name?: string;
    category?: string;
    description?: string;
  };
  verificationStatus?: {
    email: boolean;
    phone: boolean;
    payment: boolean;
    kyc: boolean;
  };
  fcmToken?: string;
  preferredCurrency?: Currency;
}

export enum ProductNiche {
  MARKETING = 'Marketing',
  PROGRAMMING = 'Programação',
  FINANCE = 'Finanças',
  EDUCATION = 'Educação',
  DESIGN = 'Design',
  HEALTH = 'Saúde',
  BUSINESS = 'Negócios'
}

export interface ProductModule {
  title: string;
  files: {
    name: string;
    size: number;
    type: string;
    url: string;
  }[];
}

export interface Product {
  id: string;
  title: string;
  description: string;
  price: number;
  promoPrice?: number | null;
  category: ProductCategory | string;
  vendorId: string;
  vendorName: string;
  image: string;
  rating: number;
  sales: number;
  commissionRate: number;
  affiliateCommissionRate?: number;
  status: 'pending' | 'approved' | 'rejected' | 'active';
  verified?: boolean;
  isFeatured: boolean;
  stock: number;
  createdAt: any;
  niches?: string[];
  paymentMethods?: string[];
  modules?: ProductModule[];
  affiliateConfig?: {
    requiresApproval: boolean;
    terms?: string;
  };
  security?: {
    downloadLimit: number;
    linkExpiryHours: number;
    requirePayment: boolean;
  };
}

export interface CartItem extends Product {
  quantity: number;
}

export interface Sale {
  id: string;
  productId: string;
  productName: string;
  amount: number;
  date: string;
  commission: number; // Platform fee
  affiliateCommission?: number;
  affiliateId?: string;
}

export enum PaymentStatus {
  PENDING = 'pending',
  WAITING_VERIFICATION = 'waiting_verification',
  AUTO_APPROVED = 'auto_approved',
  MANUAL_REVIEW = 'manual_review',
  PAID = 'paid',
  REJECTED = 'rejected'
}

export enum PaymentMethod {
  MPESA = 'M-Pesa',
  EMOLA = 'e-Mola',
  PAYPAL = 'PayPal',
  PIX = 'PIX'
}

export interface PaymentDetails {
  id?: string;
  orderId: string;
  reference: string;
  method: PaymentMethod;
  transactionCode: string;
  senderPhone: string;
  proofImage?: string;
  amountExpected: number;
  score: number; // 0-100 fraud score
  status: PaymentStatus;
  createdAt: string;
  verifiedAt?: string;
  verifiedBy?: string;
  rejectionReason?: string;
  fraudAlerts?: string[];
}

export enum OrderStatus {
  PENDING = 'Pendente',
  PAID = 'Pago',
  SHIPPED = 'Enviado',
  DELIVERED = 'Entregue',
  CANCELLED = 'Cancelado',
  REFUNDED = 'Reembolsado'
}

export interface Order {
  id: string;
  userId: string;
  userName: string;
  items: CartItem[];
  total: number;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  reference: string;
  createdAt: string;
  expiresAt: string;
  trackingNumber?: string;
  affiliateId?: string;
}

export interface ActivityLog {
  id: string;
  userId: string;
  userName: string;
  action: string;
  details: string;
  timestamp: string;
  ipAddress?: string;
}

export interface MarketplaceSettings {
  defaultCommissionRate: number;
  currency: string;
  language: string;
  allowManualPayments: boolean;
  allowPaypal: boolean;
  maintenanceMode: boolean;
  maintenanceMessage?: string;
  maintenanceCountdown?: string; // ISO date string
  minWithdrawal: number;
  minWithdrawalAmount: number;
  maxWithdrawalAmount: number;
  autoApproveProducts: boolean;
  securityAlertsEmail: string;
  exchangeRates: {
    USD: number;
    EUR: number;
    BRL: number;
  };
  footerLinks?: {
    termsOfUse?: string;
    privacyPolicy?: string;
    faq?: string;
    support?: string;
    contactEmail?: string;
    contactPhone?: string;
    usefulLinks?: { title: string; url: string }[];
  };
  paymentMethodsConfig?: {
    emola: { number: string; accountHolder: string; logoUrl?: string };
    mpesa: { number: string; accountHolder: string; logoUrl?: string };
    paypal?: { logoUrl?: string };
  };
  logoUrl?: string;
  faviconUrl?: string;
}

export interface Transaction {
  id: string;
  userId: string;
  type: 'sale' | 'withdrawal' | 'refund' | 'commission';
  amount: number;
  status: 'pending' | 'completed' | 'failed';
  description: string;
  reference?: string;
  createdAt: string;
}

export interface Withdrawal {
  id: string;
  userId: string;
  userName: string;
  amount: number;
  method: PaymentMethod;
  accountDetails: string;
  status: 'pending' | 'processing' | 'completed' | 'rejected';
  createdAt: string;
  processedAt?: string;
}

export interface SystemLog {
  id: string;
  userId: string;
  userName: string;
  action: string;
  details: string;
  category: 'auth' | 'finance' | 'moderation' | 'system';
  ipAddress?: string;
  timestamp: string;
}

export interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  isRead: boolean;
  link?: string;
  createdAt: string;
}

export interface AdminTask {
  id: string;
  assignedToId: string;
  assignedToName: string;
  assignedById: string;
  title: string;
  description: string;
  status: 'pending' | 'in_progress' | 'completed' | 'rejected';
  priority: 'low' | 'medium' | 'high';
  dueDate: string;
  createdAt: string;
  productId?: string;
  targetUserId?: string;
}

export interface WishlistItem {
  id: string;
  userId: string;
  productId: string;
  productTitle: string;
  productImage: string;
  productPrice: number;
  addedAt: string;
}

export interface AffiliateRequest {
  id: string;
  productId: string;
  productTitle: string;
  vendorId: string;
  requesterId: string;
  requesterName: string;
  requesterEmail: string;
  requesterProfile?: {
    avatar?: string;
    phone?: string;
    location?: string;
    joinedAt?: string;
    vendorLevel?: string;
    isProfileComplete?: boolean;
  };
  promotionPlan: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  processedAt?: string;
  rejectionReason?: string;
}

export interface ProductComment {
  id: string;
  productId: string;
  productTitle?: string;
  vendorId: string;
  userId: string;
  userName: string;
  userAvatar: string;
  content: string;
  rating: number;
  status: 'pending' | 'approved' | 'rejected' | 'flagged';
  createdAt: string;
  replies?: {
    id: string;
    userId: string;
    userName: string;
    content: string;
    createdAt: string;
  }[];
}
