import { useQuery } from '@tanstack/react-query'
import { Link, useRouterState } from '@tanstack/react-router'
import {
  ArrowLeftIcon,
  AwardIcon,
  BarChart3Icon,
  CreditCardIcon,
  FlagIcon,
  HistoryIcon,
  LayersIcon,
  Link2Icon,
  PackageIcon,
  ShieldCheckIcon,
  ShieldIcon,
  StoreIcon,
  UsersIcon,
} from 'lucide-react'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from '@/components/ui/sidebar'
import { appConfig } from '@/config/app'
import { type AdminOverview, isAdminRecord } from '@/lib/admin'
import { api } from '@/lib/api'
import { useAuthStore } from '@/stores/auth-store'

export function AdminSidebar() {
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const record = useAuthStore((state) => state.record)

  const overviewQuery = useQuery({
    queryKey: ['admin', 'overview'],
    enabled: isAdminRecord(record),
    staleTime: 15_000,
    queryFn: async () => (await api.get<AdminOverview>('/api/dev-plaza/admin/overview')).data,
  })

  const stats = overviewQuery.data

  const navGroups = [
    {
      label: 'Overview',
      items: [
        { title: 'Analytics', to: '/admin', icon: BarChart3Icon, exact: true, count: 0 },
      ],
    },
    {
      label: 'Moderation',
      items: [
        {
          title: 'Verification',
          to: '/admin/verification',
          icon: ShieldCheckIcon,
          exact: false,
          count: stats?.pendingVerification ?? 0,
        },
        {
          title: 'Listings',
          to: '/admin/listings',
          icon: LayersIcon,
          exact: false,
          count: stats?.inReviewListings ?? 0,
        },
        {
          title: 'Badges',
          to: '/admin/badges',
          icon: AwardIcon,
          exact: false,
          count: stats?.pendingBadges ?? 0,
        },
        {
          title: 'Reports & appeals',
          to: '/admin/reports',
          icon: FlagIcon,
          exact: false,
          count: (stats?.openReports ?? 0) + (stats?.pendingAppeals ?? 0),
        },
      ],
    },
    {
      label: 'Operations',
      items: [
        { title: 'Users', to: '/admin/users', icon: UsersIcon, exact: false, count: 0 },
        { title: 'Plans', to: '/admin/plans', icon: PackageIcon, exact: false, count: 0 },
        { title: 'Billing & boosts', to: '/admin/billing', icon: CreditCardIcon, exact: false, count: 0 },
        { title: 'Link health', to: '/admin/links', icon: Link2Icon, exact: false, count: 0 },
      ],
    },
    {
      label: 'System',
      items: [
        { title: 'Audit log', to: '/admin/audit', icon: HistoryIcon, exact: false, count: 0 },
      ],
    },
  ]

  const isActive = (to: string, exact: boolean) =>
    exact ? pathname === to : pathname === to || pathname.startsWith(`${to}/`)

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<Link to="/admin" />}>
              <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sm font-semibold text-sidebar-primary-foreground">
                <ShieldIcon className="size-4" />
              </div>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-semibold">{appConfig.name}</span>
                <span className="truncate text-xs text-muted-foreground">
                  Admin console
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
                {group.items.map((item) => {
                  const Icon = item.icon
                  return (
                    <SidebarMenuItem key={item.to}>
                      <SidebarMenuButton
                        isActive={isActive(item.to, item.exact)}
                        tooltip={item.title}
                        render={<Link to={item.to} />}
                      >
                        <Icon />
                        <span>{item.title}</span>
                      </SidebarMenuButton>
                      {item.count > 0 && (
                        <SidebarMenuBadge className="tabular-nums">
                          {item.count > 99 ? '99+' : item.count}
                        </SidebarMenuBadge>
                      )}
                    </SidebarMenuItem>
                  )
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton tooltip="Seller dashboard" render={<Link to="/dashboard" />}>
              <ArrowLeftIcon />
              <span>Seller dashboard</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton tooltip="Marketplace" render={<Link to="/listings" />}>
              <StoreIcon />
              <span>Marketplace</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
