/** A calendar day as "YYYY-MM-DD". Used instead of timestamps to avoid time zone bugs. */
export type IsoDate = string;

/** Firestore Timestamp, re-exported so feature code does not import firebase just for the type. */
export type { Timestamp } from 'firebase/firestore';

/** A document as stored, without its id (the id is the Firestore document id). */
export type WithoutId<T> = Omit<T, 'id'>;
