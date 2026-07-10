/**
 * App design system — Phase 3.
 *
 * Canonical primitive surface for the authenticated workspace. Every app
 * page should import from here rather than reaching directly into
 * `@/components/ui/*` for surfaces, toolbars and states. Existing shadcn
 * primitives that already fit are re-exported under `App*` aliases so
 * consumers get a single, discoverable import path without a rewrite.
 *
 * Zero visual regression for current pages: existing consumers keep
 * importing from `@/components/ui/*` and continue rendering identically.
 * New / migrated pages consume this barrel.
 */

// Additive premium primitives
export { AppCard, type AppCardProps } from "./app-card";
export { AppMetricCard, type AppMetricCardProps } from "./app-metric-card";
export { AppStatGrid, type AppStatGridProps } from "./app-stat-grid";
export { AppToolbar, type AppToolbarProps } from "./app-toolbar";
export { AppSearch, type AppSearchProps } from "./app-search";
export { AppFilters, type AppFilterOption, type AppFiltersProps } from "./app-filters";
export { AppPanel, type AppPanelProps } from "./app-panel";
export { AppEmptyState, type AppEmptyStateProps } from "./app-empty-state";

// Aliases over existing app / shadcn primitives
export {
  PageShell as AppPageShell,
  PageHeader as AppPageHeader,
  Section as AppSection,
  PrimaryAction as AppPrimaryButton,
  PrimaryActionLink as AppPrimaryLink,
  SecondaryAction as AppSecondaryLink,
  Disclosure as AppDisclosure,
  ListRow as AppListRow,
} from "@/components/ui/page-primitives";

export { LoadingState as AppLoadingState, ErrorState as AppErrorState } from "@/components/ui/state";
export { Button as AppButton, buttonVariants as appButtonVariants } from "@/components/ui/button";
export { Input as AppInput } from "@/components/ui/input";
export { Textarea as AppTextarea } from "@/components/ui/textarea";
export { Skeleton as AppSkeleton } from "@/components/ui/skeleton";
export { Badge as AppBadge, badgeVariants as appBadgeVariants } from "@/components/ui/badge";
export {
  Table as AppTable,
  TableHeader as AppTableHeader,
  TableBody as AppTableBody,
  TableRow as AppTableRow,
  TableHead as AppTableHeadCell,
  TableCell as AppTableCell,
  TableCaption as AppTableCaption,
} from "@/components/ui/table";
export {
  Dialog as AppDialog,
  DialogTrigger as AppDialogTrigger,
  DialogContent as AppDialogContent,
  DialogHeader as AppDialogHeader,
  DialogFooter as AppDialogFooter,
  DialogTitle as AppDialogTitle,
  DialogDescription as AppDialogDescription,
} from "@/components/ui/dialog";
export {
  Drawer as AppDrawer,
  DrawerTrigger as AppDrawerTrigger,
  DrawerContent as AppDrawerContent,
  DrawerHeader as AppDrawerHeader,
  DrawerFooter as AppDrawerFooter,
  DrawerTitle as AppDrawerTitle,
  DrawerDescription as AppDrawerDescription,
} from "@/components/ui/drawer";
export {
  Tabs as AppTabs,
  TabsList as AppTabsList,
  TabsTrigger as AppTabsTrigger,
  TabsContent as AppTabsContent,
} from "@/components/ui/tabs";
