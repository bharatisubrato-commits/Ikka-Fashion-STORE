export type ProductCategory =
  | 'Ethnic Wear'
  | 'Festive & Bridal'
  | 'Handloom Sarees'
  | 'Botanical Skincare'
  | 'Clean Makeup';

export interface ProductColor {
  name: string;
  hex: string;
  image?: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  category: ProductCategory;
  subCategory: string;
  description: string;
  highlights: string[];
  mrp: number;
  price: number;
  discountPercent: number;
  sizes: string[];
  colors: ProductColor[];
  stock: number;
  rating: number;
  reviewCount: number;
  badge: '' | 'Best Seller' | 'New Arrival' | 'Limited Run';
  images: string[];
  visualVariant: string;
  sku: string;
  gstRate: number;
  featured: boolean;
}

export interface CartItem {
  productId: string;
  slug: string;
  name: string;
  image: string;
  price: number;
  mrp: number;
  gstRate: number;
  size: string;
  color: string;
  quantity: number;
}

export interface Address {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  isDefault?: boolean;
}

export type OrderStatus = 'Placed' | 'Confirmed' | 'Packed' | 'Shipped' | 'Delivered';

export type PaymentMethod =
  | 'RAZORPAY_UPI'
  | 'RAZORPAY_CARD'
  | 'RAZORPAY_NETBANKING'
  | 'COD';

export type PaymentStatus = 'Pending' | 'Paid' | 'COD_Pending' | 'Failed';

export interface OrderItem {
  productId: string;
  name: string;
  size: string;
  color: string;
  quantity: number;
  unitPrice: number;
  gstRate: number;
  image: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: Address;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  couponCode: string;
  gstAmount: number;
  shippingFee: number;
  total: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  status: OrderStatus;
  courierName?: string;
  trackingNumber?: string;
  estimatedDelivery?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Coupon {
  code: string;
  discountType: 'PERCENT' | 'FLAT';
  discountValue: number;
  minOrderAmount: number;
  maxDiscount?: number;
  active: boolean;
  description: string;
}

export interface Review {
  id: string;
  productId: string;
  userId: string;
  authorName: string;
  rating: number;
  comment: string;
  city: string;
  createdAt: string;
}

export interface AuthUser {
  uid: string;
  name: string;
  email: string;
  phone?: string;
  role: 'customer' | 'admin';
  provider: 'password' | 'google';
  addresses: Address[];
  wishlist: string[];
}
