import { StudyView } from "./studies/StudyView";

export function NetworkStudy() {
  return <StudyView kind="network" />;
}

export function SystemsStudy() {
  return <StudyView kind="systems" />;
}

export function SignalStudy() {
  return <StudyView kind="signal" />;
}

export function GestureStudy() {
  return <StudyView kind="gesture" />;
}
