import type { ViewType } from "../types/homework";
import type { ReiconName, ReiconPreset } from "@/components/ui/reicon";

export type AppRole = "student" | "teacher" | "admin";

export type SettingsSection =
  | "profile"
  | "account"
  | "security"
  | "preferences"
  | "appearance"
  | "app";

export interface NavItem {
  id: ViewType;
  title: string;
  icon: ReiconName;
  preset?: ReiconPreset;
  badge?: number;
  glassColor?: string;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export interface PortalConfig {
  label: string;
  homeView: ViewType;
  groups: NavGroup[];
}

export const VIEW_GLASS_COLORS: Record<string, string> = {
  // Main student views
  today: "#10B981", // Emerald Green
  classwork: "#6366F1", // Electric Indigo
  requests: "#F43F5E", // Warm Rose
  messages: "#06B6D4", // Crisp Cyan
  circulars: "#F59E0B", // Amber Gold
  important: "#EF4444", // Crimson Red
  calendar: "#8B5CF6", // Purple Violet
  exams: "#F97316", // Sunset Orange
  recent: "#14B8A6", // Aqua Teal
  all: "#3B82F6", // Royal Blue
  attachments: "#D946EF", // Bright Fuchsia
  completed: "#22C55E", // Spring Green

  // Admin views
  "admin-overview": "#3B82F6",
  "admin-students": "#8B5CF6",
  "admin-teachers": "#F59E0B",
  "admin-moderation": "#EF4444",
  "admin-alerts": "#F97316",
  "admin-reports": "#EC4899",

  // Teacher views
  "teacher-overview": "#3B82F6",
  "teacher-assignments": "#A855F7",
  "teacher-attendance": "#10B981",
  "teacher-duties": "#06B6D4",
  "teacher-announcements": "#F59E0B",
  "teacher-parents": "#F43F5E",
  "teacher-students": "#6366F1",

  // Account views
  developers: "#A855F7",
  settings: "#6366F1",
};

export const PORTAL_CONFIG: Record<AppRole, PortalConfig> = {
  student: {
    label: "Student Portal",
    homeView: "today",
    groups: [
      {
        label: "Main",
        items: [
          { id: "today", title: "Today", icon: "calendar-check" },
          { id: "classwork", title: "Classwork", icon: "upload" },
          { id: "requests", title: "Requests", icon: "heart-handshake" },
          { id: "messages", title: "Messages", icon: "chat-line" },
        ],
      },
      {
        label: "School updates",
        items: [
          { id: "circulars", title: "Circulars", icon: "scroll-text" },
          { id: "important", title: "Important", icon: "megaphone" },
        ],
      },
      {
        label: "Planning",
        items: [
          { id: "calendar", title: "Calendar", icon: "calendar-days" },
          { id: "exams", title: "Exams", icon: "graduation-cap" },
        ],
      },
      {
        label: "Library",
        items: [
          { id: "recent", title: "Recent", icon: "clock" },
          { id: "all", title: "Search", icon: "search" },
          { id: "attachments", title: "Attachments", icon: "paperclip" },
          { id: "completed", title: "Completed", icon: "circle-check" },
        ],
      },
    ],
  },
  teacher: {
    label: "Faculty Portal",
    homeView: "teacher-overview",
    groups: [
      {
        label: "Teaching",
        items: [
          { id: "teacher-overview", title: "Overview", icon: "activity" },
          { id: "teacher-assignments", title: "Assignments", icon: "paperclip" },
          { id: "teacher-attendance", title: "Attendance", icon: "calendar-check" },
        ],
      },
      {
        label: "Class management",
        items: [
          { id: "teacher-duties", title: "Duties", icon: "shield-check" },
          { id: "teacher-announcements", title: "Announcements", icon: "bell" },
          { id: "teacher-parents", title: "Parent connections", icon: "chat-line" },
          { id: "teacher-students", title: "Student profiles", icon: "users" },
        ],
      },
    ],
  },
  admin: {
    label: "Admin Console",
    homeView: "admin-overview",
    groups: [
      {
        label: "Admin management",
        items: [
          { id: "admin-overview", title: "Overview", icon: "activity" },
          { id: "admin-students", title: "Students", icon: "users" },
          { id: "admin-teachers", title: "Teachers and staff", icon: "graduation-cap" },
          { id: "admin-moderation", title: "Moderation and mutes", icon: "volume-x" },
          { id: "admin-alerts", title: "Broadcast alerts", icon: "bell" },
          { id: "admin-reports", title: "Flagged reports", icon: "flag" },
        ],
      },
    ],
  },
};

export const ACCOUNT_NAV_GROUP: NavGroup = {
  label: "Account",
  items: [
    { id: "developers", title: "Meet the Developers", icon: "layers" },
    { id: "settings", title: "Settings", icon: "settings" },
  ],
};

export const SETTINGS_SECTION_TITLES: Record<SettingsSection, string> = {
  profile: "Profile",
  account: "Login & security",
  security: "Devices & security",
  preferences: "Notifications & updates",
  appearance: "Appearance",
  app: "MMSS Mohali app",
};

const HIDDEN_VIEW_META: Partial<Record<ViewType, { section: string | null; title: string }>> = {
  leave: { section: "Account", title: "Leave & absence" },
  "teacher-leave": { section: "Class management", title: "Leave approvals" },
};

function findInGroups(
  groups: NavGroup[],
  view: ViewType
): { section: string; title: string } | null {
  for (const group of groups) {
    const match = group.items.find((item) => item.id === view);
    if (match) {
      return { section: group.label, title: match.title };
    }
  }
  return null;
}

/**
 * Resolves the canonical navigation section and tab title for a view from the
 * same hierarchy rendered in AppSidebar, so breadcrumbs and sidebar stay in sync.
 */
export function resolveViewNavMeta(
  view: ViewType,
  role: AppRole
): { section: string | null; title: string } {
  const portal = PORTAL_CONFIG[role] ?? PORTAL_CONFIG.student;
  const inRolePortal = findInGroups([...portal.groups, ACCOUNT_NAV_GROUP], view);
  if (inRolePortal) {
    return inRolePortal;
  }

  // Teachers can open Messages via notifications/links, though it is not in the teacher sidebar.
  if (view === "messages" && role === "teacher") {
    return { section: null, title: "Messages" };
  }

  const hidden = HIDDEN_VIEW_META[view];
  if (hidden) {
    return hidden;
  }

  for (const otherPortal of Object.values(PORTAL_CONFIG)) {
    const inOtherPortal = findInGroups(otherPortal.groups, view);
    if (inOtherPortal) {
      return inOtherPortal;
    }
  }

  return { section: null, title: view };
}
