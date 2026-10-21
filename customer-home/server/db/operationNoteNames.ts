import { buildUserNameMap } from "./userNameLookup.js";

export const UNREGISTERED_STAFF_NAME = "이름 미등록 직원";

export interface NoteWithAuthorAndAck {
  authorId: string;
  acknowledgedBy?: string | null;
  authorName?: string;
  acknowledgedByName?: string | null;
}

export async function attachNoteNames<T extends NoteWithAuthorAndAck>(
  items: T[]
): Promise<Array<T & { authorName: string; acknowledgedByName?: string | null }>> {
  if (!items || items.length === 0) {
    return [];
  }

  const ids: string[] = [];
  for (const item of items) {
    if (typeof item.authorId === "string" && item.authorId.trim().length > 0) {
      ids.push(item.authorId);
    }
    if (typeof item.acknowledgedBy === "string" && item.acknowledgedBy.trim().length > 0) {
      ids.push(item.acknowledgedBy);
    }
  }

  let nameMap = new Map<string, string>();
  try {
    nameMap = await buildUserNameMap(ids, { nameOnly: true });
  } catch {
    // 조회가 실패하면 목록은 그대로 돌려주고 이름만 미등록 문구(목록 전체가 실패하면 안 된다).
    nameMap = new Map<string, string>();
  }

  return items.map((item) => {
    const rawAuthorName = nameMap.get(item.authorId);
    const authorName = (typeof rawAuthorName === "string" && rawAuthorName.trim().length > 0)
      ? rawAuthorName
      : UNREGISTERED_STAFF_NAME;

    let acknowledgedByName: string | undefined = undefined;
    if (typeof item.acknowledgedBy === "string" && item.acknowledgedBy.trim().length > 0) {
      const rawAckName = nameMap.get(item.acknowledgedBy);
      acknowledgedByName = (typeof rawAckName === "string" && rawAckName.trim().length > 0)
        ? rawAckName
        : UNREGISTERED_STAFF_NAME;
    }

    const res: T & { authorName: string; acknowledgedByName?: string | null } = {
      ...item,
      authorName,
    };
    if (acknowledgedByName !== undefined) {
      res.acknowledgedByName = acknowledgedByName;
    } else {
      delete (res as unknown as { acknowledgedByName?: string | null }).acknowledgedByName;
    }
    return res;
  });
}
