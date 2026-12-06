"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Sidebar as SidebarComponent,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  Home,
  Users,
  Building,
  Calendar,
  CalendarClock,
  UserCheck,
  DollarSign,
  BarChart2,
  MessageSquare,
  Headset,
  Settings,
  HelpCircle,
  ScrollText,
} from "lucide-react";
import { isSectionActive } from "@/lib/nav-active";

// Keeps the active nav link in view when the page changes (landscape phones
// show only a few rows). Rendered inside the list so it mounts together with
// it: on the mobile sheet that is each time the sheet opens, and while the
// sheet is closed there is no element, so the effect is a no-op. Keyed on the
// pathname only; the footer is a flex sibling of the scroller (not an overlay),
// so "nearest" already stops above it and scroll-py on the scroller adds air.
function ScrollActiveLinkIntoView({
  containerRef,
  pathname,
}: {
  containerRef: { current: HTMLElement | null };
  pathname: string;
}) {
  const { isMobile, state } = useSidebar();
  React.useEffect(() => {
    // Collapsed desktop sidebar is parked off-screen: do not scroll for it.
    if (!isMobile && state === "collapsed") return;
    // "bg-primaryGreen" is the activeClass below; links outside any section
    // (e.g. booking details) match nothing.
    const active = containerRef.current?.querySelector<HTMLElement>(
      "a.bg-primaryGreen",
    );
    active?.scrollIntoView({ block: "nearest", behavior: "auto" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);
  return null;
}

export function Sidebar() {
  const pathname = usePathname();
  const isActive = (href: string) => isSectionActive(pathname, href);
  const listRef = React.useRef<HTMLDivElement>(null);

  const activeClass = "bg-primaryGreen  text-white hover:bg-brightGreen";
  //bg-primary/10 text-primary font-medium";
  return (
    <SidebarComponent className="border-r">
      <SidebarHeader>
        <div className="w-full flex items-center gap-2 px-4 py-2">
          <Image
            width={200}
            height={100}
            src="/logo.svg"
            className="w-12 h-12"
            alt="Logo"
          />
          <span className="text-lg text-black font-medium">
            Majestic Escape
          </span>
        </div>
      </SidebarHeader>
      <SidebarContent ref={listRef} className="sidebar-scroll-cue scroll-py-2">
        <ScrollActiveLinkIntoView containerRef={listRef} pathname={pathname} />
        <SidebarMenu>
          <SidebarMenuItem>
            <Button variant="ghost" className="w-full justify-start" asChild>
              <Link
                href="/dashboard"
                className={`flex items-center w-full ${
                  isActive("/dashboard") ? activeClass : "text-muted-foreground"
                }`}
              >
                <Home className="mr-2 h-4 w-4" />
                Dashboard
              </Link>
            </Button>
          </SidebarMenuItem>

          <SidebarMenuItem>
            <Button variant="ghost" className="w-full justify-start" asChild>
              <Link
                href="/dashboard/guests"
                className={`flex items-center w-full ${
                  isActive("/dashboard/guests")
                    ? activeClass
                    : "text-muted-foreground"
                }`}
              >
                <Users className="mr-2 h-4 w-4" />
                Users
              </Link>
            </Button>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <Button variant="ghost" className="w-full justify-start" asChild>
              <Link
                href="/dashboard/properties"
                className={`flex items-center w-full ${
                  isActive("/dashboard/properties")
                    ? activeClass
                    : "text-muted-foreground"
                }`}
              >
                <Building className="mr-2 h-4 w-4" />
                Properties
              </Link>
            </Button>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <Button variant="ghost" className="w-full justify-start" asChild>
              <Link
                href="/dashboard/bookings"
                className={`flex items-center w-full ${
                  isActive("/dashboard/bookings")
                    ? activeClass
                    : "text-muted-foreground"
                }`}
              >
                <Calendar className="mr-2 h-4 w-4" />
                Bookings
              </Link>
            </Button>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <Button variant="ghost" className="w-full justify-start" asChild>
              <Link
                href="/dashboard/host-history"
                className={`flex items-center w-full ${
                  isActive("/dashboard/host-history")
                    ? activeClass
                    : "text-muted-foreground"
                }`}
              >
                <UserCheck className="mr-2 h-4 w-4" />
                Hosts
              </Link>
            </Button>
          </SidebarMenuItem>
          <SidebarMenuItem>
            {/* <Button variant="ghost" className="w-full justify-start" asChild>
              <Link href="/dashboard/financials" className={pathname === '/dashboard/financials' ? 'text-primary' : ''}>
                <DollarSign className="mr-2 h-4 w-4" />
                Financials
              </Link>
            </Button> */}
          </SidebarMenuItem>
          <SidebarMenuItem>
            <Button variant="ghost" className="w-full justify-start" asChild>
              <Link
                href="/dashboard/booking-history"
                className={`flex items-center w-full ${
                  isActive("/dashboard/booking-history")
                    ? activeClass
                    : "text-muted-foreground"
                }`}
              >
                <Calendar className="mr-2 h-4 w-4" />
                History
              </Link>
            </Button>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <Button variant="ghost" className="w-full justify-start" asChild>
              <Link
                href="/dashboard/calendar-sync"
                className={`flex items-center w-full ${
                  isActive("/dashboard/calendar-sync")
                    ? activeClass
                    : "text-muted-foreground"
                }`}
              >
                <CalendarClock className="mr-2 h-4 w-4" />
                Calendar sync
              </Link>
            </Button>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <Button variant="ghost" className="w-full justify-start" asChild>
              <Link
                href="/dashboard/transactions"
                className={`flex items-center w-full ${
                  isActive("/dashboard/transactions")
                    ? activeClass
                    : "text-muted-foreground"
                }`}
              >
                <DollarSign className="mr-2 h-4 w-4" />
                Transactions
              </Link>
            </Button>
          </SidebarMenuItem>

          <SidebarMenuItem>
            <Button variant="ghost" className="w-full justify-start" asChild>
              <Link
                href="/dashboard/analytics"
                className={`flex items-center w-full ${
                  isActive("/dashboard/analytics")
                    ? activeClass
                    : "text-muted-foreground"
                }`}
              >
                <BarChart2 className="mr-2 h-4 w-4" />
                Analytics
              </Link>
            </Button>
          </SidebarMenuItem>

          <SidebarMenuItem>
            <Button variant="ghost" className="w-full justify-start" asChild>
              <Link
                href="/dashboard/reviews"
                className={`flex items-center w-full ${
                  isActive("/dashboard/reviews")
                    ? activeClass
                    : "text-muted-foreground"
                }`}
              >
                <MessageSquare className="mr-2 h-4 w-4" />
                Reviews
              </Link>
            </Button>
          </SidebarMenuItem>

          <SidebarMenuItem>
            <Button variant="ghost" className="w-full justify-start" asChild>
              <Link
                href="/dashboard/support-chat"
                className={`flex items-center w-full ${
                  isActive("/dashboard/support-chat")
                    ? activeClass
                    : "text-muted-foreground"
                }`}
              >
                <Headset className="mr-2 h-4 w-4" />
                Support Chat
              </Link>
            </Button>
          </SidebarMenuItem>

          <SidebarMenuItem>
            <Button variant="ghost" className="w-full justify-start" asChild>
              <Link
                href="/dashboard/logs"
                className={`flex items-center w-full ${
                  isActive("/dashboard/logs")
                    ? activeClass
                    : "text-muted-foreground"
                }`}
              >
                <ScrollText className="mr-2 h-4 w-4" />
                Logs
              </Link>
            </Button>
          </SidebarMenuItem>

          {/* <SidebarMenuItem>
            <Button variant="ghost" className="w-full justify-start" asChild>
              <Link
                href="/dashboard/complaints"
                className={
                  pathname === "/dashboard/complaints" ? "text-primary" : ""
                }
              >
                <MessageSquare className="mr-2 h-4 w-4" />
                Complaints
              </Link>
            </Button>
          </SidebarMenuItem> */}

          {/* <SidebarMenuItem>
            <Button variant="ghost" className="w-full justify-start" asChild>
              <Link
                href="/dashboard/queries"
                className={
                  pathname === "/dashboard/queries" ? "text-primary" : ""
                }
              >
                <MessageSquare className="mr-2 h-4 w-4" />
                Queries
              </Link>
            </Button>
          </SidebarMenuItem> */}
        </SidebarMenu>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <Button variant="ghost" className="w-full justify-start" asChild>
              <Link
                href="/dashboard/settings"
                className={`flex items-center w-full ${
                  isActive("/dashboard/settings")
                    ? activeClass
                    : "text-muted-foreground"
                }`}
              >
                <Settings className="mr-2 h-4 w-4" />
                Settings
              </Link>
            </Button>
          </SidebarMenuItem>
          {/* <SidebarMenuItem>
            <Button variant="ghost" className="w-full justify-start" asChild>
              <Link
                href="/dashboard/help"
                className={pathname === "/dashboard/help" ? "text-primary" : ""}
              >
                <HelpCircle className="mr-2 h-4 w-4" />
                Help & Support
              </Link>
            </Button>
          </SidebarMenuItem> */}
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </SidebarComponent>
  );
}
