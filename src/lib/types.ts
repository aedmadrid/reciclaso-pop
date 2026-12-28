/**
 * Formas que devuelve la API de ReciclASO POP. Se mantienen aparte de
 * `api.ts` para que la lógica pura (karma, URLs) se pueda probar con Node.
 */

export type ItemStatus = "disponible" | "regalado" | "borrado";

export interface Karma {
  initial: number;
  given: number;
  received: number;
  total: number;
}

export interface TopKarmaUser extends Karma {
  username: string;
}

export interface Photo {
  id: string;
  w: number;
  h: number;
}

/** Autor de un item. Solo llega con sesión; sin sesión el servidor manda null. */
export interface Author {
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
}

export interface Item {
  id: string;
  title: string;
  description: string;
  status: ItemStatus;
  created_at: string;
  photos: Photo[];
  author: Author | null;
  views_count?: number;
  favorites_count?: number;
  /** Solo llega para admins de VerificASO. */
  reports_count?: number;
}

export interface FeedPage {
  items: Item[];
  nextCursor: string | null;
}

export interface Me {
  sub: string;
  is_admin?: boolean;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  karma: Karma;
  items: Item[];
  myItems: Item[];
}

export interface Person {
  username: string | null;
  karma: Karma;
  items: Item[];
  isMe: boolean;
  display_name?: string | null;
  avatar_url?: string | null;
}

export interface GiftResult {
  item: Item;
  karma: Karma;
}
