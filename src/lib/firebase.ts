import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  serverTimestamp,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { BonfireId, PlayerSaveData, SpellId } from '../game/types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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
  path: string | null,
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

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export { onAuthStateChanged, type User };

export async function signInWithGoogle(): Promise<User | null> {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (error) {
    console.warn('Google sign-in cancelled or failed:', error);
    return null;
  }
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

const ALLOWED_BONFIRES: BonfireId[] = ['bridge_overlook', 'arbiters_gate'];
const ALLOWED_SPELLS: SpellId[] = ['cinder_bolt', 'ashen_ward', 'ember_wave'];

function clampInt(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function clampNum(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, Math.round(n * 10) / 10));
}

function sanitizeDisplayName(raw: string | null | undefined): string {
  const cleaned = (raw ?? 'Ashen Wanderer').trim().slice(0, 60);
  return cleaned.length > 0 ? cleaned : 'Ashen Wanderer';
}

export function sanitizeSaveData(raw: PlayerSaveData): PlayerSaveData {
  const estusMax = clampInt(raw.estusMax, 3, 10);
  const estusCount = clampInt(raw.estusCount, 0, estusMax);
  const bonfireId: BonfireId = ALLOWED_BONFIRES.includes(raw.bonfireId)
    ? raw.bonfireId
    : 'bridge_overlook';
  const attunedSpell: SpellId = ALLOWED_SPELLS.includes(raw.attunedSpell)
    ? raw.attunedSpell
    : 'cinder_bolt';
  const litSet = new Set<BonfireId>();
  for (const id of raw.litBonfires) {
    if (ALLOWED_BONFIRES.includes(id)) litSet.add(id);
  }
  const litBonfires = Array.from(litSet).slice(0, 10);

  return {
    souls: clampInt(raw.souls, 0, 99999999),
    level: clampInt(raw.level, 1, 999),
    vigor: clampInt(raw.vigor, 1, 99),
    endurance: clampInt(raw.endurance, 1, 99),
    strength: clampInt(raw.strength, 1, 99),
    mind: clampInt(raw.mind, 1, 99),
    estusCount,
    estusMax,
    estusLevel: clampInt(raw.estusLevel, 0, 5),
    attunedSpell,
    bonfireId,
    litBonfires,
    shortcutUnlocked: Boolean(raw.shortcutUnlocked),
    bossDefeated: Boolean(raw.bossDefeated),
    soulCacheClaimed: Boolean(raw.soulCacheClaimed),
    hasDroppedSouls: Boolean(raw.hasDroppedSouls),
    droppedSoulsAmount: clampInt(raw.droppedSoulsAmount, 0, 99999999),
    droppedSoulsX: clampNum(raw.droppedSoulsX, 0, 20000),
    droppedSoulsY: clampNum(raw.droppedSoulsY, -2000, 4000),
    deaths: clampInt(raw.deaths, 0, 99999),
  };
}

interface FirestorePlayerDoc extends PlayerSaveData {
  userId: string;
  displayName: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export async function loadPlayerSave(userId: string): Promise<PlayerSaveData | null> {
  const path = `players/${userId}`;
  try {
    const snap = await getDoc(doc(db, 'players', userId));
    if (!snap.exists()) return null;
    const data = snap.data() as Partial<FirestorePlayerDoc>;
    return sanitizeSaveData({
      souls: Number(data.souls ?? 0),
      level: Number(data.level ?? 1),
      vigor: Number(data.vigor ?? 10),
      endurance: Number(data.endurance ?? 10),
      strength: Number(data.strength ?? 10),
      mind: Number(data.mind ?? 10),
      estusCount: Number(data.estusCount ?? 3),
      estusMax: Number(data.estusMax ?? 3),
      estusLevel: Number(data.estusLevel ?? 0),
      attunedSpell: (data.attunedSpell as SpellId) ?? 'cinder_bolt',
      bonfireId: (data.bonfireId as BonfireId) ?? 'bridge_overlook',
      litBonfires: Array.isArray(data.litBonfires) ? (data.litBonfires as BonfireId[]) : [],
      shortcutUnlocked: Boolean(data.shortcutUnlocked),
      bossDefeated: Boolean(data.bossDefeated),
      soulCacheClaimed: Boolean(data.soulCacheClaimed),
      hasDroppedSouls: Boolean(data.hasDroppedSouls),
      droppedSoulsAmount: Number(data.droppedSoulsAmount ?? 0),
      droppedSoulsX: Number(data.droppedSoulsX ?? 0),
      droppedSoulsY: Number(data.droppedSoulsY ?? 0),
      deaths: Number(data.deaths ?? 0),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function upsertPlayerSave(
  user: User,
  save: PlayerSaveData,
): Promise<void> {
  if (!user.emailVerified) return;
  const path = `players/${user.uid}`;
  const clean = sanitizeSaveData(save);
  const displayName = sanitizeDisplayName(user.displayName || user.email?.split('@')[0]);

  try {
    const ref = doc(db, 'players', user.uid);
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        userId: user.uid,
        displayName,
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        ref,
        {
          displayName,
          ...clean,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
