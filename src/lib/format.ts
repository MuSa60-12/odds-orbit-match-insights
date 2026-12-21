/** 45.2 → "%45,2" */
export const formatShare = (n: number) => `%${n.toFixed(1).replace(".", ",")}`;
/** 2.67 → "2,67" */
export const formatAvg = (n: number) => n.toFixed(2).replace(".", ",");
/** "2026-12-19" → "19.12.2026" */
export const formatDate = (iso: string) => iso.split("-").reverse().join(".");
