import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
  collection,
  query,
  where,
  onSnapshot,
  setDoc,
  updateDoc,
  limit,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

// Initialize Firebase App
export const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
export const auth = getAuth(app);

// Initialize Firestore with configured databaseId
export const firestore = getFirestore(
  app,
  firebaseConfig.firestoreDatabaseId || '(default)'
);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Connection test on boot as required by Firestore integration standards
export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(firestore, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firestore is running in offline/cached mode. Check configuration if network issues persist.');
    }
    return false;
  }
}

// Automatically test connection asynchronously
testFirestoreConnection().catch(() => {});

export interface FirestoreNotification {
  id: string;
  recipient_id: string;
  recipient_role: 'STUDENT' | 'MENTOR' | 'BDE' | 'ADMIN' | 'SUPER_ADMIN' | 'ALL';
  title: string;
  message: string;
  type:
    | 'STUDENT_PROGRESS'
    | 'MENTOR_FEEDBACK'
    | 'ADMIN_ANNOUNCEMENT'
    | 'ASSIGNMENT'
    | 'MEETING'
    | 'COURSE_UPDATE'
    | 'ACADEMIC'
    | 'PAYMENT'
    | 'SYSTEM'
    | 'LEAD_ASSIGNED'
    | 'PENDING_REVIEW'
    | 'OFFER_LETTER';
  link?: string;
  is_read: boolean;
  priority?: 'NORMAL' | 'HIGH' | 'URGENT';
  created_at: string;
  sender_name?: string;
  metadata?: any;
}

export interface FirestoreActivity {
  id: string;
  user_id: string;
  user_name: string;
  user_role?: string;
  activity_type:
    | 'MODULE_COMPLETED'
    | 'ASSIGNMENT_SUBMITTED'
    | 'QUIZ_PASSED'
    | 'LEETCODE_SOLVED'
    | 'MEETING_SCHEDULED'
    | 'DEADLINE_ALERT'
    | 'STREAK_MILESTONE';
  title: string;
  description: string;
  course_id?: string;
  xp_awarded?: number;
  timestamp: string;
}

/**
 * Real-time listener for user and role-specific notifications with new alert detector
 */
export function subscribeToNotifications(
  userId: string,
  userRole: string,
  onUpdate: (notifications: FirestoreNotification[]) => void,
  onNewAlert?: (alert: FirestoreNotification) => void,
  onError?: (err: Error) => void
) {
  if (!auth.currentUser) {
    return () => {};
  }
  const path = 'notifications';
  try {
    const notifsRef = collection(firestore, path);
    // Must strictly match firestore.rules allow list: recipient_id == request.auth.uid || recipient_id == 'ALL'
    const allowedRecipients = Array.from(new Set([auth.currentUser.uid, 'ALL'].filter(Boolean)));

    const q = query(
      notifsRef,
      where('recipient_id', 'in', allowedRecipients)
    );

    let isInitialLoad = true;
    const knownIds = new Set<string>();

    return onSnapshot(
      q,
      (snapshot) => {
        const items: FirestoreNotification[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as any;
          const notif: FirestoreNotification = { id: docSnap.id, ...data };
          items.push(notif);

          if (!isInitialLoad && !knownIds.has(notif.id) && !notif.is_read) {
            if (onNewAlert) {
              onNewAlert(notif);
            }
          }
          knownIds.add(notif.id);
        });

        isInitialLoad = false;
        items.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        onUpdate(items);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, path);
        } catch (wrappedErr: any) {
          if (onError) onError(wrappedErr);
        }
      }
    );
  } catch (err: any) {
    console.warn('Firestore query error:', err.message);
    return () => {};
  }
}

/**
 * Publish a new notification to Firestore
 */
export async function publishNotification(notif: Omit<FirestoreNotification, 'id'>): Promise<string> {
  const id = `notif_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  if (!auth.currentUser || !auth.currentUser.emailVerified) {
    return id;
  }
  const path = `notifications/${id}`;
  try {
    const docRef = doc(firestore, 'notifications', id);
    const payload: Record<string, any> = {
      id,
      recipient_id: String(notif.recipient_id || auth.currentUser.uid).slice(0, 128),
      recipient_role: notif.recipient_role || 'ALL',
      title: String(notif.title || 'Notification').slice(0, 200),
      message: String(notif.message || '').slice(0, 2000),
      type: notif.type || 'SYSTEM',
      is_read: false,
      priority: notif.priority || 'NORMAL',
      created_at: notif.created_at || new Date().toISOString(),
    };
    if (notif.link) payload.link = String(notif.link).slice(0, 512);
    if (notif.sender_name) payload.sender_name = String(notif.sender_name).slice(0, 120);
    if (notif.metadata !== undefined && notif.metadata !== null) {
      payload.metadata = (typeof notif.metadata === 'string'
        ? notif.metadata
        : JSON.stringify(notif.metadata)
      ).slice(0, 2048);
    }
    await setDoc(docRef, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
  return id;
}

/**
 * Push an alert directly to BDEs regarding a newly assigned lead
 */
export async function pushBdeLeadAssignmentAlert(leadName: string, courseInterest: string, bdeId?: string) {
  return publishNotification({
    recipient_id: bdeId || 'BDE',
    recipient_role: 'BDE',
    title: 'New Lead Assignment: ' + leadName,
    message: `${leadName} expressed interest in ${courseInterest}. Check your Leads Pipeline to initiate WhatsApp consultation.`,
    type: 'LEAD_ASSIGNED',
    link: '/bde/leads',
    is_read: false,
    priority: 'HIGH',
    created_at: new Date().toISOString(),
    sender_name: 'Admissions Routing Engine'
  });
}

/**
 * Push an alert directly to Mentors regarding pending student code reviews
 */
export async function pushMentorPendingReviewAlert(studentName: string, assignmentTitle: string, mentorId?: string) {
  return publishNotification({
    recipient_id: mentorId || 'MENTOR',
    recipient_role: 'MENTOR',
    title: 'Pending Review: ' + assignmentTitle,
    message: `${studentName} submitted their Capstone PR for evaluation. Please review code architecture and approve.`,
    type: 'PENDING_REVIEW',
    link: '/mentor/reviews',
    is_read: false,
    priority: 'HIGH',
    created_at: new Date().toISOString(),
    sender_name: 'Code Review Evaluator'
  });
}

/**
 * Push an alert directly to Admin regarding student admission or payment
 */
export async function pushAdminEnrollmentAlert(studentName: string, courseTitle: string) {
  return publishNotification({
    recipient_id: 'ADMIN',
    recipient_role: 'ADMIN',
    title: 'Admissions Update: ' + studentName,
    message: `Payment verified for ${studentName} in ${courseTitle}. Offer letter is ready to be shared.`,
    type: 'OFFER_LETTER',
    link: '/admin/offer-letters',
    is_read: false,
    priority: 'HIGH',
    created_at: new Date().toISOString(),
    sender_name: 'Payment Ledger Gateway'
  });
}

/**
 * Push a real-time alert directly to Super Admin when a BDE submits a post-payment lead
 */
export async function pushSuperAdminLeadAlert(
  studentName: string,
  courseTitle: string,
  amountPaid: number,
  bdeName?: string
) {
  return publishNotification({
    recipient_id: 'SUPER_ADMIN',
    recipient_role: 'SUPER_ADMIN',
    title: `Post-Payment Lead Ready: ${studentName}`,
    message: `${bdeName || 'BDE'} submitted paid admission for ${studentName} (${courseTitle}, ₹${Number(amountPaid || 0).toLocaleString()}). Ready to approve & issue ID/Password.`,
    type: 'PAYMENT',
    link: '/super-admin/approvals',
    is_read: false,
    priority: 'URGENT',
    created_at: new Date().toISOString(),
    sender_name: bdeName || 'BDE Sales Desk',
  });
}

/**
 * Push a real-time alert when Super Admin directly issues Student ID & Password (90-day validity)
 */
export async function pushStudentCredentialsActivatedAlert(
  studentUserId: string,
  studentName: string,
  deplorixId: string,
  courseTitle: string,
  validUntil: string
) {
  return publishNotification({
    recipient_id: studentUserId || 'STUDENT',
    recipient_role: 'STUDENT',
    title: `Access Activated: ${deplorixId}`,
    message: `Welcome ${studentName}! Your ${courseTitle} portal is active until ${new Date(validUntil).toLocaleDateString()} (90 days).`,
    type: 'ACADEMIC',
    link: '/student/dashboard',
    is_read: false,
    priority: 'HIGH',
    created_at: new Date().toISOString(),
    sender_name: 'Super Admin Admissions',
  });
}

/**
 * Mark notification as read in Firestore
 */
export async function markNotificationReadInFirestore(notificationId: string): Promise<void> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) return;
  const path = `notifications/${notificationId}`;
  try {
    const docRef = doc(firestore, 'notifications', notificationId);
    await updateDoc(docRef, { is_read: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

/**
 * Real-time listener for student learning activity feed & upcoming deadlines
 */
export function subscribeToActivityFeed(
  userId: string,
  courseId: string | undefined,
  onUpdate: (activities: FirestoreActivity[]) => void,
  onError?: (err: Error) => void
) {
  if (!auth.currentUser) {
    return () => {};
  }
  const path = 'activities';
  try {
    const actRef = collection(firestore, path);
    const q = query(actRef, where('user_id', '==', auth.currentUser.uid), limit(30));

    return onSnapshot(
      q,
      (snapshot) => {
        const items: FirestoreActivity[] = [];
        snapshot.forEach((docSnap) => {
          items.push({ id: docSnap.id, ...(docSnap.data() as any) });
        });
        items.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
        onUpdate(items);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, path);
        } catch (wrappedErr: any) {
          if (onError) onError(wrappedErr);
        }
      }
    );
  } catch (err: any) {
    console.warn('Firestore activity feed error:', err.message);
    return () => {};
  }
}

/**
 * Publish a new activity event to Firestore
 */
export async function publishActivity(activity: Omit<FirestoreActivity, 'id'>): Promise<string> {
  const id = `act_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  if (!auth.currentUser || !auth.currentUser.emailVerified) {
    return id;
  }
  const path = `activities/${id}`;
  try {
    const docRef = doc(firestore, 'activities', id);
    const payload: Record<string, any> = {
      id,
      user_id: auth.currentUser.uid,
      user_name: String(activity.user_name || 'Student').slice(0, 120),
      activity_type: activity.activity_type || 'MODULE_COMPLETED',
      title: String(activity.title || 'Learning Activity').slice(0, 200),
      timestamp: activity.timestamp || new Date().toISOString(),
    };
    if (activity.user_role) payload.user_role = String(activity.user_role).slice(0, 40);
    if (activity.description) payload.description = String(activity.description).slice(0, 1000);
    if (activity.course_id) payload.course_id = String(activity.course_id).slice(0, 128);
    if (typeof activity.xp_awarded === 'number' && activity.xp_awarded >= 0) {
      payload.xp_awarded = Math.min(10000, Math.round(activity.xp_awarded));
    }
    await setDoc(docRef, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
  return id;
}
