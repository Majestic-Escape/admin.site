"use client";
import Link from "next/link";
import * as React from "react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Sidebar } from "@/components/sidebar";
import { Button } from "@/components/ui/button";
import Image from "next/image";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Bell, Search, Settings, HelpCircle, LogOut, UserRound } from "lucide-react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { useEffect } from "react";
import AdminBottomNavigation from "@/components/bottom-navigation";
import { SessionKeepAlive } from "@/components/session-keep-alive";
import { useAuth } from "@/contexts/AuthContext";
import { adminFullName, adminInitials, useAdminProfile } from "@/hooks/use-admin-profile";

import { useRouter } from "next/navigation";
export default function DashboardLayout({ children }) {
  const [isAuth, setIsAuth] = useState(false);
  const [loading, setLoading] = useState(true);

  const { user, logout } = useAuth();
  const router = useRouter();
  // The signed-in admin (GET /admin/me). Until it loads — or if it fails —
  // the avatar is a neutral icon and the menu shows no name: never a
  // placeholder that looks like someone's identity.
  const { data: profile } = useAdminProfile();
  const profileName = adminFullName(profile);
  const initials = adminInitials(profile);

  const auth = () => {
    // Presence check only (the API enforces auth). `loading` used to stay
    // true forever without a token → endless spinner when logged out; a
    // corrupt token value used to throw.
    let hasToken = false;
    try {
      const raw = localStorage.getItem("token");
      hasToken = !!raw && (raw.startsWith('"') ? !!JSON.parse(raw) : true);
    } catch {
      hasToken = false;
    }
    setIsAuth(hasToken);
    setLoading(false);
  };

  useEffect(() => {
    auth();
  }, []);
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="h-20 w-20 animate-spin rounded-full border-b-2 border-current"></div>
      </div>
    );
  }
  if (!isAuth) {
    return (
      <>
        <div className="min-h-screen flex items-center justify-center font-poppins pt-24">
          You are not authorized to access this page. &nbsp;{" "}
          <Link href="/">
            <u>
              <b>Click Here</b>
            </u>
          </Link>
          &nbsp; to log in now to access.
        </div>
      </>
    );
  }

  return (
    <SidebarProvider>
      <SessionKeepAlive />
      <div className="flex min-h-screen overflow-hidden w-screen">
        <Sidebar />
        <div className="flex flex-col flex-1 overflow-hidden w-full">
          {/* Mobile header. The SidebarTrigger is load-bearing: below `md` the
              shadcn sidebar renders as a Sheet that has no other way to open,
              so without a trigger every sidebar-only page (Support Chat,
              Settings, Users, Properties…) was unreachable on a phone. */}
          <header className=" md:hidden flex h-14 lg:h-[60px] w-full items-center gap-3 border-b bg-muted/40 px-4">
            <SidebarTrigger className="-ml-1" />
            <Image
              src="/logo.svg"
              width={100}
              height={100}
              className="h-9 w-9"
              alt="Majestic Escape"
            />
          </header>
          <header className="hidden md:block flex h-14 lg:h-[60px] w-full items-center gap-4 border-b bg-muted/40 px-6 py-2">
            <div className="flex flex-1 items-center justify-end gap-4 md:ml-auto md:gap-2 lg:gap-4">
              <form className="flex-1 sm:flex-initial">
                {/* <div className="relative">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    type="search"
                    placeholder="Search..."
                    className="pl-8 sm:w-[300px] md:w-[200px] lg:w-[300px]"
                  />
                </div> */}
              </form>
              <Button size="icon" variant="ghost">
                <Bell className="h-4 w-4" />
                <span className="sr-only">Notifications</span>
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    className="relative h-8 w-8 rounded-full"
                    aria-label={profileName ? `Account menu for ${profileName}` : "Account menu"}
                    data-testid="header-account"
                  >
                    <Avatar className="h-8 w-8">
                      <AvatarFallback>
                        {profile && initials ? (
                          <span data-testid="header-initials">{initials}</span>
                        ) : (
                          <UserRound className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                        )}
                      </AvatarFallback>
                    </Avatar>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56" align="end" forceMount>
                  {profile ? (
                    <>
                      <DropdownMenuLabel className="font-normal">
                        <div className="flex flex-col space-y-1">
                          <p className="text-sm font-medium leading-none break-words" data-testid="header-name">
                            {profileName || "—"}
                          </p>
                          {profile.email ? (
                            <p className="text-xs leading-none text-muted-foreground break-all">
                              {profile.email}
                            </p>
                          ) : null}
                        </div>
                      </DropdownMenuLabel>
                      <DropdownMenuSeparator />
                    </>
                  ) : null}
                  {/* <DropdownMenuItem>
                    <Settings className="mr-2 h-4 w-4" />
                    <span>Settings</span>
                  </DropdownMenuItem> */}
                  {/* <DropdownMenuItem>
                    <HelpCircle className="mr-2 h-4 w-4" />
                    <span>Help</span>
                  </DropdownMenuItem> */}
                  <DropdownMenuItem
                    onClick={() => {
                      logout();

                      localStorage.clear();
                      router.push("/");
                    }}
                  >
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>Log out</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </header>
          <main className="flex-1 overflow-y-auto">{children}</main>
          {/* Was a literal <bottom> element — not valid HTML, so React logged
              "The tag <bottom> is unrecognized in this browser" on every admin
              page load. The nav inside is `fixed bottom-0`, so the wrapper's
              display has no layout effect. */}
          <div>
            <AdminBottomNavigation />
          </div>
        </div>
      </div>
    </SidebarProvider>
  );
}
