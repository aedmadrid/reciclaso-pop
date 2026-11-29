/** Fila de `users`: caché de directorio, no login. La identidad la da VerificASO. */
export interface UserRow {
  sub: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  updated_at: Date;
}

export type ItemStatus = "disponible" | "regalado" | "borrado";

export interface ItemRow {
  id: string;
  author_sub: string;
  title: string;
  description: string;
  status: ItemStatus;
  receiver_sub: string | null;
  gifted_at: Date | null;
  deleted_at: Date | null;
  created_at: Date;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
}

export interface PhotoRow {
  id: string;
  item_id: string;
  position: number;
  file: string;
  bytes: number;
  width: number;
  height: number;
}
