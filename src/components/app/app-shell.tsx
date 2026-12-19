import type { CSSProperties, ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  BarChart3,
  Building2,
  FilePlus2,
  LayoutDashboard,
  Lock,
  ReceiptText,
  Settings,
  Users,
  Wallet,
} from "lucide-react";

import logo from "@/assets/cinna-crown.png";
import napping from "@/assets/cinna-sleep.png";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { useStore } from "@/data/store";

const pages = [
  { title: "Dashboard", to: "/", icon: LayoutDashboard },
  { title: "New Bill", to: "/new-bill", icon: FilePlus2 },
  { title: "Bills", to: "/bills", icon: ReceiptText },
  { title: "Units", to: "/units", icon: Building2 },
  { title: "Tenants", to: "/tenants", icon: Users },
  { title: "Expenses", to: "/expenses", icon: Wallet },
  { title: "Reports", to: "/reports", icon: BarChart3 },
  { title: "Settings", to: "/settings", icon: Settings },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const { data, lock } = useStore();
  const path = useRouterState({ select: (s) => s.location.pathname });

  return (
    <SidebarProvider style={{ "--sidebar-width": "15.5rem" } as CSSProperties}>
      <div className="flex min-h-screen w-full">
        <Sidebar collapsible="icon">
          <SidebarHeader className="border-b">
            <div className="flex items-center gap-2 px-1 py-1">
              <img src={logo} alt="" className="h-8 w-auto shrink-0 group-data-[collapsible=icon]:h-5" />
              <div className="min-w-0 group-data-[collapsible=icon]:hidden">
                <p className="truncate text-lg font-extrabold leading-tight text-primary">AMS Apartment</p>
                <p className="text-xs text-muted-foreground">Rent & utility billing</p>
              </div>
            </div>
          </SidebarHeader>
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupContent>
                <SidebarMenu className="gap-1">
                  {pages.map((page) => (
                    <SidebarMenuItem key={page.to}>
                      <SidebarMenuButton
                        asChild
                        size="lg"
                        isActive={path === page.to}
                        tooltip={page.title}
                        className="group-data-[collapsible=icon]:justify-center"
                      >
                        <Link to={page.to}>
                          <page.icon />
                          <span className="group-data-[collapsible=icon]:hidden">{page.title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>
          <SidebarFooter className="border-t">
            <img
              src={napping}
              alt=""
              className="mx-auto h-16 w-auto opacity-90 group-data-[collapsible=icon]:hidden"
            />
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  size="lg"
                  tooltip="Lock app"
                  onClick={lock}
                  className="group-data-[collapsible=icon]:justify-center"
                >
                  <Lock />
                  <span className="group-data-[collapsible=icon]:hidden">Lock app</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarFooter>
        </Sidebar>

        <SidebarInset className="min-w-0 bg-background">
          <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b bg-card/90 pl-4 pr-44 backdrop-blur-sm">
            <SidebarTrigger className="h-10 w-10" />
            <p className="min-w-0 flex-1 truncate text-lg font-extrabold text-foreground">
              {data.settings.businessName}
            </p>
          </header>
          <main className="mx-auto w-full max-w-[1500px] flex-1 p-5 lg:p-6">{children}</main>
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}
