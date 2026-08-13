import { requireEmailCommunicationModuleEnabled } from "@/lib/communication/feature";

type CommunicationLayoutProps = Readonly<{
  children: React.ReactNode;
}>;

export default function CommunicationLayout({
  children,
}: CommunicationLayoutProps) {
  requireEmailCommunicationModuleEnabled();

  return children;
}