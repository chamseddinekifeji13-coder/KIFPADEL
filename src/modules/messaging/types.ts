export type InboxThread = {
  id: string; kind: "direct" | "announcement"; scope: string | null; title: string;
  peer_id: string | null; blocked_by_me: boolean; blocked: boolean; club_name: string;
  unread: number; latest_id: string; updated_at: string;
};
export type Inbox = { unread: number; superAdmin: boolean; threads: InboxThread[]; clubs: { id: string; name: string }[] };
export type Person = { id: string; display_name: string; role: "player" | "admin" | "super_admin" };
export type PrivateMessage = { id: string; sender_id: string; sender_name: string; body: string; created_at: string };
export type BlockedPerson = { id: string; display_name: string };
export type MessageReport = { id: string; body_snapshot: string; reason: string; sender_name: string; created_at: string };
