import { Link, useRouterState } from '@tanstack/react-router'
import { BrandMark } from '@/components/brand/brand-mark'
import {
  BellIcon,
  CreditCardIcon,
  LayoutDashboardIcon,
  MessageSquareIcon,
  PlusIcon,
  SettingsIcon,
  ShieldCheckIcon,
  ShieldIcon,
  StoreIcon,
  UserIcon,
} from 'lucide-react'
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from '@/components/ui/sidebar'
import { appConfig } from '@/config/app'
import { isAdminRecord } from '@/lib/admin'
import { useAuthStore } from '@/stores/auth-store'

export function AppSidebar() {
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const record = useAuthStore((state) => state.record)

  const navGroups = [
    {
      label: 'Marketplace',
      items: [
        { title: 'Browse listings', to: '/listings', icon: StoreIcon, exact: false },
      ],
    },
    {
      label: 'Seller',
      items: [
        { title: 'My listings', to: '/dashboard', icon: LayoutDashboardIcon, exact: true },
        { title: 'New listing', to: '/dashboard/new', icon: PlusIcon, exact: false },
        { title: 'Messages', to: '/dashboard/messages', icon: MessageSquareIcon, exact: false },
        { title: 'Notifications', to: '/dashboard/notifications', icon: BellIcon, exact: false },
      ],
    },
    {
      label: 'Trust & Billing',
      items: [
        { title: 'Verification', to: '/dashboard/verification', icon: ShieldCheckIcon, exact: false },
        { title: 'Plans & billing', to: '/dashboard/billing', icon: CreditCardIcon, exact: false },
      ],
    },
    {
      label: 'Settings',
      items: [
        { title: 'Developer profile', to: '/dashboard/profile', icon: UserIcon, exact: false },
        { title: 'Account', to: '/dashboard/account', icon: SettingsIcon, exact: false },
      ],
    },
    ...(isAdminRecord(record)
      ? [
          {
            label: 'Moderation',
            items: [{ title: 'Admin console', to: '/admin', icon: ShieldIcon, exact: false }],
          },
        ]
      : []),
  ]

  const isActive = (to: string, exact: boolean) =>
    exact ? pathname === to : pathname === to || pathname.startsWith(`${to}/`)

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<Link to="/" />}>
              <div className="flex aspect-square size-8 items-center justify-center">
                <BrandMark className="size-7" />
              </div>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-semibold">{appConfig.name}</span>
                <span className="truncate text-xs text-muted-foreground">
                  Buyer &amp; seller hub
                </span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        {navGroups.map((group) => (
          <SidebarGroup key={group.label}>
            <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => (
                  <SidebarMenuItem key={item.to}>
                    <SidebarMenuButton
                      isActive={isActive(item.to, item.exact)}
                      tooltip={item.title}
                      render={<Link to={item.to} />}
                    >
                      <item.icon />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  )
}
