import { firestore } from "../_core/firestore.js";

export const CONSULTATIONS = "consultationRequests" as const;
export const ACTIVITIES = "activities" as const;

export const consultationDoc = (id: string) => firestore.collection(CONSULTATIONS).doc(id);
export const activitiesOf = (id: string) => consultationDoc(id).collection(ACTIVITIES);
