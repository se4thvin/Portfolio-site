import { MeshStandardMaterial, type Group } from "three";

export type StudyFrame = {
  time: number;
  selection: number;
  inspection: number;
};

export type StudyModel = {
  group: Group;
  update: (frame: StudyFrame) => void;
};

export class StudyResources {
  private readonly resources = new Set<{ dispose: () => void }>();

  track<T extends { dispose: () => void }>(resource: T): T {
    this.resources.add(resource);
    return resource;
  }

  dispose() {
    this.resources.forEach((resource) => resource.dispose());
    this.resources.clear();
  }
}

export function studyMaterials(resources: StudyResources) {
  return {
    silver: resources.track(new MeshStandardMaterial({ color: 0xcbd1d3, metalness: 0.92, roughness: 0.25 })),
    dark: resources.track(new MeshStandardMaterial({ color: 0x687781, metalness: 0.8, roughness: 0.32 })),
    porcelain: resources.track(new MeshStandardMaterial({ color: 0xedeee9, metalness: 0.4, roughness: 0.35 })),
    blue: resources.track(new MeshStandardMaterial({
      color: 0x2948f3, metalness: 0.35, roughness: 0.25, emissive: 0x1537c9, emissiveIntensity: 0.12,
    })),
  };
}
