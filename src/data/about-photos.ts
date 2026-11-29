export type AboutPhoto = {
  id: string;
  src: string | null;
  alt: string;
  left: number;
  top: number;
  width: number;
  angle: number;
};

// A src of null renders an empty frame. Photos are pre-cropped squares in public/.
export const ABOUT_PHOTOS: readonly AboutPhoto[] = [
  { id: "portrait", src: "/me.jpeg", alt: "Sethvin Nanayakkara", left: 3, top: 1, width: 47, angle: -7 },
  { id: "photo-2", src: "/about-robot-arm.jpg", alt: "A 3D-printed robot arm with a camera head, built on a desk", left: 31, top: 34, width: 38, angle: -2 },
  { id: "photo-3", src: "/about-palais-royal.jpg", alt: "Sethvin standing on a striped column at the Palais-Royal in Paris", left: 52, top: 5, width: 42, angle: 8 },
  { id: "photo-4", src: "/about-dog.jpg", alt: "A black and white dog sitting on a porch", left: 1, top: 53, width: 40, angle: -9 },
  { id: "photo-5", src: "/about-eiffel.jpg", alt: "Sethvin and friends looking down into the camera from beneath the Eiffel Tower", left: 57, top: 55, width: 40, angle: 7 },
];
