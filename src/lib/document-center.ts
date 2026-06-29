export type DocumentLibraryItem = {
  id: string;
  title: string;
  category: string;
  description: string;
  location: string;
  href?: string;
  requiresAuth?: boolean;
  actionHref?: string;
  actionLabel?: string;
};

export const DOCUMENT_LIBRARY: DocumentLibraryItem[] = [
  {
    id: "customer-leave-behind",
    title: "Customer Leave-Behind",
    category: "Customer / Marketing",
    description: "Generated customer handoff sheet used in work packets and customer document emails.",
    location: "Office template",
    href: "/api/office-documents/customer-leave-behind",
    requiresAuth: true,
    actionLabel: "Open PDF",
  },
  {
    id: "subcontractor-agreement",
    title: "Subcontractor Agreement",
    category: "Installer Template",
    description: "Blank agreement for a crew to sign before the signed copy is uploaded to the installer profile.",
    location: "Office template",
    href: "/api/office-documents/subcontractor-agreement",
    requiresAuth: true,
    actionLabel: "Open PDF",
  },
  {
    id: "logo",
    title: "Next Step Logo",
    category: "Brand / Marketing",
    description: "Primary logo used on work orders, leave-behinds, and office-generated packet pages.",
    location: "Public asset",
    href: "/next-step-logo.png",
    actionLabel: "Open Asset",
  },
  {
    id: "website-qr",
    title: "Website QR",
    category: "Brand / Marketing",
    description: "QR used on the customer leave-behind so customers can jump to the website directly.",
    location: "Public asset",
    href: "/website-qr.png",
    actionLabel: "Open Asset",
  },
  {
    id: "installer-agreements",
    title: "Installer Documents",
    category: "Operational Storage",
    description:
      "Insurance, license, W9, agreement, and other installer documents are managed from each installer profile.",
    location: "Installer profiles",
    actionHref: "/installers",
    actionLabel: "Open Installers",
  },
  {
    id: "job-packet-docs",
    title: "Job Packet Documents",
    category: "Operational Storage",
    description:
      "Floor plans, packet attachments, waivers, and job-specific files live on the job record and can be marked into the packet.",
    location: "Job documents",
    actionHref: "/jobs?view=open",
    actionLabel: "Open Jobs",
  },
];
