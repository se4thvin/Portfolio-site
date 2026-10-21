export type AboutPhoto = {
  id: string;
  src: string | null;
  alt: string;
  left: number;
  top: number;
  width: number;
  angle: number;
};

// Replace the null sources with personal photos when they are supplied.
export const ABOUT_PHOTOS: readonly AboutPhoto[] = [
  { id: "portrait", src: "/me.jpeg", alt: "Sethvin Nanayakkara", left: 7, top: 5, width: 57, angle: -7 },
  { id: "photo-2", src: null, alt: "Empty photo frame 2", left: 49, top: 24, width: 42, angle: 8 },
  { id: "photo-3", src: null, alt: "Empty photo frame 3", left: 9, top: 49, width: 44, angle: -11 },
  { id: "photo-4", src: null, alt: "Empty photo frame 4", left: 44, top: 61, width: 46, angle: 5 },
];
