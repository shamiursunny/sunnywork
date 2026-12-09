import type { ComponentType, SVGProps } from "react";
import {
  BookOpen,
  Bot,
  Braces,
  Calendar,
  Check,
  CircleDot,
  CreditCard,
  Database,
  Folder,
  GitBranch,
  Globe,
  Hash,
  LayoutGrid,
  Mail,
  MessageCircle,
  Newspaper,
  Repeat,
  ShoppingBag,
  Split,
  Table2,
  Type,
  Webhook,
  Workflow,
} from "lucide-react";
import { cn } from "@/lib/utils";

type IconComp = ComponentType<SVGProps<SVGSVGElement> & { strokeWidth?: number }>;

function XMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
      <path d="M14.7 10.3 22 2h-2.2l-6.3 7.1L8.4 2H2l7.8 11.1L2 22h2.2l6.9-7.8L15.6 22H22l-7.3-11.7Z" />
    </svg>
  );
}

const ICONS: Record<string, IconComp> = {
  webhooks: Webhook,
  http: Globe,
  json: Braces,
  tools: Workflow,
  flow: Split,
  text: Type,
  datastore: Database,
  grok: Bot,
  slack: Hash,
  gmail: Mail,
  sheets: Table2,
  discord: MessageCircle,
  airtable: LayoutGrid,
  notion: BookOpen,
  github: GitBranch,
  stripe: CreditCard,
  hubspot: CircleDot,
  rss: Newspaper,
  telegram: MessageCircle,
  trello: LayoutGrid,
  gcal: Calendar,
  dropbox: Folder,
  shopify: ShoppingBag,
  typeform: Type,
  mailchimp: Mail,
  asana: Check,
  jira: GitBranch,
  x: XMark,
  salesforce: CircleDot,
};

const COLORS: Record<string, string> = {
  webhooks: "#2F80ED",
  http: "#1F2937",
  browser: "#0F766E",
  json: "#F59E0B",
  tools: "#6B7280",
  flow: "#c2410c",
  text: "#0EA5E9",
  csv: "#64748B",
  datastore: "#059669",
  grok: "#c05600",
  openai: "#10A37F",
  gemini: "#4285F4",
  llm: "#0F172A",
  agents: "#d97706",
  slack: "#4A154B",
  gmail: "#EA4335",
  sheets: "#0F9D58",
  discord: "#5865F2",
  airtable: "#18BFFF",
  notion: "#111111",
  monday: "#FF3D57",
  github: "#24292E",
  stripe: "#635BFF",
  hubspot: "#FF7A59",
  rss: "#F97316",
  telegram: "#229ED9",
  trello: "#0079BF",
  gcal: "#4285F4",
  dropbox: "#0061FF",
  shopify: "#96BF48",
  typeform: "#262627",
  mailchimp: "#FFE01B",
  asana: "#F06A6A",
  jira: "#0052CC",
  x: "#111111",
  salesforce: "#00A1E0",
};

export function AppIcon({
  appId,
  size = 28,
  className,
}: {
  appId: string;
  size?: number;
  className?: string;
}) {
  const Icon = ICONS[appId] ?? Repeat;
  const color = COLORS[appId] ?? "#c05600";
  const onYellow = color === "#FFE01B";
  const onDark = ["#111111", "#1F2937", "#24292E", "#4A154B", "#262627"].includes(color);
  return (
    <span
      className={cn("inline-flex items-center justify-center rounded-full shadow-sm", className)}
      style={{
        width: size,
        height: size,
        background: color,
        color: onYellow ? "#111111" : onDark ? "#ffffff" : "#ffffff",
      }}
    >
      <Icon style={{ width: size * 0.5, height: size * 0.5 }} strokeWidth={2} />
    </span>
  );
}
