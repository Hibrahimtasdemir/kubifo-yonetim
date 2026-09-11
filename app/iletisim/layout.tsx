import type { ReactNode } from "react";
import { requireEmailCommunicationModuleEnabled } from "@/lib/communication/feature";

type CommunicationLayoutProps = Readonly<{
  children: ReactNode;
}>;

export default function CommunicationLayout({
  children,
}: CommunicationLayoutProps) {
  requireEmailCommunicationModuleEnabled();

  return (
    <div className="kubifo-final-route kubifo-communication-route">
      {children}
    </div>
  );
}
