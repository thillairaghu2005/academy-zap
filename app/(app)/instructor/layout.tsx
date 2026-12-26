import { StudioGate } from "@/components/instructor/studio-gate";

export default function InstructorLayout({ children }: { children: React.ReactNode }) {
  return <StudioGate>{children}</StudioGate>;
}
