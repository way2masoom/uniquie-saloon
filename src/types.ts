export interface HairstyleImage {
  src: string;
  angle: string;
  /** A paired source photograph can be shown as an overview or one panel. */
  panel?: string;
  fit?: string;
}
export interface Hairstyle {
  id: string;
  collection?: "men" | "women" | "beards" | "colours";
  shape?: string;
  family?: string;
  aliases?: string[];
  name: string;
  category: string;
  tags: string[];
  description: string;
  barberNotes: string;
  length: string;
  texture: string;
  maintenance: string;
  badge: string;
  images: HairstyleImage[];
  source: { name: string; url: string; credit: string; kind: string };
}
