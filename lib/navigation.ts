import type { LucideIcon } from "lucide-react";
import {
  Award,
  BookOpen,
  Briefcase,
  ClipboardList,
  CodeXml,
  FlaskConical,
  LayoutDashboard,
  Bookmark,
  CalendarDays,
  GraduationCap,
  Settings,
  StickyNote,
  ShoppingCart,
  Trophy,
  UserRound,
  Users,
  GitBranch,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

/** Side nav — full taxonomy, grouped by intent */
export const sideNavGroups: NavGroup[] = [
  {
    label: "Learn",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { href: "/courses", label: "Courses", icon: BookOpen },
      { href: "/learning-paths", label: "Learning Paths", icon: GitBranch },
    ],
  },
  {
    label: "Practice",
    items: [
      { href: "/judge", label: "Judge Engine", icon: CodeXml },
      { href: "/labs", label: "Virtual Labs", icon: FlaskConical },
      { href: "/challenges", label: "Challenges", icon: Trophy },
    ],
  },
  {
    label: "Career",
    items: [
      { href: "/internships", label: "Internships", icon: Briefcase },
      { href: "/assessments", label: "Assessments", icon: ClipboardList },
      { href: "/interviews", label: "Mock Interviews", icon: Users },
    ],
  },
  {
    label: "Personal",
    items: [
      { href: "/my-learning", label: "My learning", icon: GraduationCap },
      { href: "/saved", label: "Saved", icon: Bookmark },
      { href: "/notes", label: "Notes", icon: StickyNote },
      { href: "/calendar", label: "Calendar", icon: CalendarDays },
      { href: "/certificates", label: "Certificates", icon: Award },
    ],
  },
  {
    label: "Account",
    items: [
      { href: "/profile", label: "Profile & preferences", icon: UserRound },
      { href: "/settings", label: "Settings", icon: Settings },
    ],
  },
  {
    label: "Commerce",
    items: [
      { href: "/cart", label: "Cart", icon: ShoppingCart },
    ],
  },
];
