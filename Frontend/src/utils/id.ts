// Объект, у которого id может называться "_id" или "id"
export type WithId = { _id: string } | { id: string };


export function getId(o: WithId): string {
  return "_id" in o ? o._id : o.id;
}

/** Возвращает id или null (если вдруг поля нет) */
export function tryGetId(o: unknown): string | null {
  if (o && typeof o === "object") {
    const obj = o as Record<string, unknown>;
    if (typeof obj._id === "string") return obj._id;
    if (typeof obj.id === "string") return obj.id;
  }
  return null;
}

/** Проверка на Mongo ObjectId */
export function isObjectId(v: string): boolean {
  return /^[a-f\d]{24}$/i.test(v);
}
