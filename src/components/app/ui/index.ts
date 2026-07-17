/**
 * @deprecated Legacy "App*" primitive barrel — superseded by
 * `@/components/canvas` (RC3 Visual Language).
 *
 * Do NOT import from here in new code. Every entry below has a canonical
 * replacement in the canvas system:
 *
 *   AppCard / AppMetricCard / AppPanel  → <Surface> or <ActionCard>
 *   AppSection / AppPageShell            → <Section> / <PageCanvas>
 *   AppPageHeader                        → <PageHero>
 *   AppPrimaryButton / AppPrimaryLink    → <PrimaryButton>
 *   AppSecondaryLink                     → <GhostButton>
 *   AppEmptyState                        → <EmptyState>
 *   AppLoadingState                      → <CanvasSkeleton>
 *   AppStatGrid                          → grid of <Surface tone="tinted">
 *   AppBadge                             → <Chip>
 *
 * Existing consumers keep rendering. New pages MUST compose from
 * `@/components/canvas`. See `src/components/canvas/README.md`.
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
