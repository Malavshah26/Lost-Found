export type Kind = "lost" | "found";
export type Status = "open" | "returned" | "archived" | "removed";
export type Role = "member" | "moderator" | "admin";

export type Item = {
  id: string;
  ticket: string;
  kind: Kind;
  status: Status;
  title: string;
  category: string;
  location: string;
  spot: string | null;
  event_date: string;
  description: string | null;
  photo_path: string | null;
  kept_at: string | null;
  verify_question: string | null;
  reward: string | null;
  contact: string;
  owner_id: string;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
};

export const ITEM_COLUMNS =
  "id,ticket,kind,status,title,category,location,spot,event_date,description,photo_path,kept_at,verify_question,reward,contact,owner_id,created_at,updated_at,resolved_at";

export type ReplyMeta = { id: string; item_id: string; author_id: string; created_at: string };
export type Reply = ReplyMeta & { type: "mine" | "seen"; note: string; contact: string; removed_at: string | null };
export const REPLY_COLUMNS = "id,item_id,author_id,type,note,contact,created_at,removed_at";

export type Lists = { category: string[]; location: string[]; kept_at: string[] };

export type Me = {
  id: string;
  name: string;
  role: Role;
  phone: string | null;
  hostel_room: string | null;
};

export type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; error: string; field?: string | null };
