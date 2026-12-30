import { LinkTabs } from "@/components/admin/tabs";

const tabs = [
  { id: "open", name: "To answer", href: "/admin/inbox" },
  { id: "answered", name: "Answered", href: "/admin/inbox?show=answered" },
  { id: "newsletter", name: "Newsletter", href: "/admin/inbox/newsletter" },
];

export function InboxTabs({ current }) {
  return (
    <LinkTabs
      label="Inbox"
      tabs={tabs.map(({ id, name, href }) => ({ name, href, current: id === current }))}
    />
  );
}
