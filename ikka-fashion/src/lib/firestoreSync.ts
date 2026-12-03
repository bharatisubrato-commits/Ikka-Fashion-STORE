import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { AuthUser, Order, Product, Review } from '../types/shop.ts';
import { auth, db, handleFirestoreError, OperationType } from './firebase.ts';

export async function syncFirebaseUserProfile(uid: string, name: string, email: string): Promise<void> {
  if (!auth.currentUser) return;
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        name: name.slice(0, 120),
        email: email.slice(0, 160),
        phone: '',
        role: 'customer',
        addresses: [],
        wishlist: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function persistOrderToFirestore(order: Order): Promise<void> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) return;
  const orderPath = `orders/${order.id}`;
  try {
    await setDoc(doc(db, 'orders', order.id), {
      id: order.id,
      orderNumber: order.orderNumber,
      userId: auth.currentUser.uid,
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      customerPhone: order.customerPhone,
      shippingAddress: order.shippingAddress,
      items: order.items,
      subtotal: order.subtotal,
      discount: order.discount,
      couponCode: order.couponCode,
      gstAmount: order.gstAmount,
      shippingFee: order.shippingFee,
      total: order.total,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      razorpayOrderId: order.razorpayOrderId || '',
      razorpayPaymentId: order.razorpayPaymentId || '',
      status: 'Placed',
      courierName: order.courierName || '',
      trackingNumber: order.trackingNumber || '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'order_tracking', order.orderNumber), {
      orderNumber: order.orderNumber,
      userId: auth.currentUser.uid,
      status: 'Placed',
      courierName: order.courierName || 'Delhivery Express',
      trackingNumber: order.trackingNumber || '',
      destinationCity: `${order.shippingAddress.city}, ${order.shippingAddress.state}`,
      estimatedDelivery: order.estimatedDelivery || '3–5 business days',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, orderPath);
  }
}

export async function fetchUserOrdersFromFirestore(uid: string): Promise<Order[]> {
  if (!auth.currentUser) return [];
  const path = 'orders';
  try {
    const q = query(collection(db, path), where('userId', '==', uid));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Order);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitNewsletterToFirestore(email: string): Promise<void> {
  const id = `sub_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `newsletter/${id}`;
  try {
    await setDoc(doc(db, 'newsletter', id), {
      email: email.trim().slice(0, 160),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function submitInquiryToFirestore(payload: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<void> {
  const id = `inq_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `inquiries/${id}`;
  try {
    await setDoc(doc(db, 'inquiries', id), {
      name: payload.name.trim().slice(0, 100),
      email: payload.email.trim().slice(0, 160),
      subject: payload.subject.trim().slice(0, 140),
      message: payload.message.trim().slice(0, 1500),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function submitReviewToFirestore(review: Review): Promise<void> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) return;
  const path = `reviews/${review.id}`;
  try {
    await setDoc(doc(db, 'reviews', review.id), {
      id: review.id,
      productId: review.productId,
      userId: auth.currentUser.uid,
      authorName: review.authorName.slice(0, 80),
      rating: review.rating,
      comment: review.comment.slice(0, 600),
      city: review.city.slice(0, 60),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function adminUpsertProductToFirestore(product: Product): Promise<void> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) return;
  const path = `products/${product.id}`;
  try {
    const ref = doc(db, 'products', product.id);
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        ...product,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: product.name,
        slug: product.slug,
        category: product.category,
        subCategory: product.subCategory,
        description: product.description,
        highlights: product.highlights,
        mrp: product.mrp,
        price: product.price,
        discountPercent: product.discountPercent,
        sizes: product.sizes,
        colors: product.colors,
        stock: product.stock,
        rating: product.rating,
        reviewCount: product.reviewCount,
        badge: product.badge,
        images: product.images,
        visualVariant: product.visualVariant,
        sku: product.sku,
        gstRate: product.gstRate,
        featured: product.featured,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export type { AuthUser };
