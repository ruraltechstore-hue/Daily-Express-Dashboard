import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  type ColumnDef,
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  useReactTable,
} from '@tanstack/react-table';
import { Eye, Truck, Search, Ban, CheckCircle, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { PageHeader, EmptyState, ConfirmDialog } from '@/components/shared';
import {
  useDeliveryBoys,
  useToggleDeliveryBoyStatus,
  useDeliveryPartnerApplications,
} from '@/features/delivery-boys/hooks/use-delivery-boys';
import { formatDate } from '@/lib/utils';
import { useDebounce } from '@/hooks/use-debounce';
import type { DeliveryPartnerWithProfile, DeliveryPartnerStatus } from '@/types/database';
import { ReviewApplicationDialog } from '@/features/delivery-boys/components/review-application-dialog';

export function DeliveryBoysPage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'fleet' | 'applications'>('fleet');

  // Fleet pagination & search
  const [fleetPage, setFleetPage] = useState(1);
  const [pageSize] = useState(10);
  const [fleetSearch, setFleetSearch] = useState('');
  const debouncedFleetSearch = useDebounce(fleetSearch, 500);

  // Applications pagination, search & filter
  const [appPage, setAppPage] = useState(1);
  const [appSearch, setAppSearch] = useState('');
  const debouncedAppSearch = useDebounce(appSearch, 500);
  const [appStatus, setAppStatus] = useState<DeliveryPartnerStatus | 'all'>('all');

  // Selected application for review
  const [selectedApplication, setSelectedApplication] = useState<DeliveryPartnerWithProfile | null>(null);
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false);

  // Status toggle confirmation
  const [confirmToggleTarget, setConfirmToggleTarget] = useState<{
    id: string;
    name: string;
    willBeActive: boolean;
  } | null>(null);

  // Queries
  const { data: fleetData, isLoading: fleetLoading } = useDeliveryBoys(
    fleetPage,
    pageSize,
    debouncedFleetSearch
  );

  const { data: appData, isLoading: appLoading } = useDeliveryPartnerApplications({
    page: appPage,
    pageSize,
    status: appStatus,
    search: debouncedAppSearch,
  });

  const toggleStatusMutation = useToggleDeliveryBoyStatus();

  const handleOpenReview = (app: DeliveryPartnerWithProfile) => {
    setSelectedApplication(app);
    setReviewDialogOpen(true);
  };

  // Fleet Columns
  const fleetColumns: ColumnDef<any>[] = [
    {
      id: 'avatar',
      header: '',
      cell: ({ row }) => {
        const url = row.original.avatar_url;
        const name = row.original.full_name;
        return (
          <div className="h-10 w-10 rounded-full bg-secondary text-primary flex items-center justify-center font-semibold overflow-hidden shrink-0">
            {url ? <img src={url} alt={name} className="h-full w-full object-cover" /> : name?.charAt(0) || 'D'}
          </div>
        );
      },
      size: 50,
    },
    {
      accessorKey: 'full_name',
      header: 'Delivery Boy',
      cell: ({ row }) => (
        <div>
          <p className="font-medium">{row.original.full_name}</p>
          <p className="text-xs text-text-muted">{row.original.phone}</p>
        </div>
      ),
    },
    {
      accessorKey: 'orders.count',
      header: 'Total Orders Handled',
      cell: ({ row }) => (
        <span className="font-medium">{row.original.orders?.[0]?.count ?? 0}</span>
      ),
    },
    {
      accessorKey: 'is_active',
      header: 'Status',
      cell: ({ row }) => (
        <Badge variant={row.original.is_active ? 'success' : 'destructive'}>
          {row.original.is_active ? 'Active' : 'Inactive'}
        </Badge>
      ),
    },
    {
      accessorKey: 'created_at',
      header: 'Joined',
      cell: ({ row }) => (
        <span className="text-sm text-text-muted">{formatDate(row.original.created_at)}</span>
      ),
    },
    {
      id: 'actions',
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => navigate(`/delivery-boys/${row.original.id}`)}>
            <Eye className="h-4 w-4 mr-2" />
            View
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className={row.original.is_active ? 'text-error' : 'text-success'}
            onClick={() =>
              setConfirmToggleTarget({
                id: row.original.id,
                name: row.original.full_name,
                willBeActive: !row.original.is_active,
              })
            }
          >
            {row.original.is_active ? <Ban className="h-4 w-4" /> : <CheckCircle className="h-4 w-4" />}
          </Button>
        </div>
      ),
    },
  ];

  // Applications Columns
  const appColumns: ColumnDef<DeliveryPartnerWithProfile>[] = [
    {
      id: 'avatar',
      header: '',
      cell: ({ row }) => {
        const url = row.original.profile?.avatar_url;
        const name = row.original.profile?.full_name;
        return (
          <div className="h-10 w-10 rounded-full bg-secondary text-primary flex items-center justify-center font-semibold overflow-hidden shrink-0">
            {url ? <img src={url} alt={name} className="h-full w-full object-cover" /> : name?.charAt(0) || 'D'}
          </div>
        );
      },
      size: 50,
    },
    {
      id: 'applicant',
      header: 'Applicant',
      cell: ({ row }) => (
        <div>
          <p className="font-medium">{row.original.profile?.full_name || 'Applicant'}</p>
          <p className="text-xs text-text-muted">{row.original.profile?.phone || 'No phone'}</p>
        </div>
      ),
    },
    {
      id: 'vehicle',
      header: 'Vehicle',
      cell: ({ row }) => (
        <div>
          <p className="font-medium font-mono">{row.original.vehicle_number || 'N/A'}</p>
          <p className="text-xs text-text-muted capitalize">{row.original.vehicle_type || 'Vehicle'}</p>
        </div>
      ),
    },
    {
      accessorKey: 'driving_license',
      header: 'Driving License',
      cell: ({ row }) => (
        <span className="font-mono text-sm">{row.original.driving_license || 'N/A'}</span>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => {
        const st = row.original.status;
        return (
          <Badge
            variant={
              st === 'approved' ? 'success' : st === 'rejected' ? 'destructive' : 'outline'
            }
          >
            {st.toUpperCase()}
          </Badge>
        );
      },
    },
    {
      accessorKey: 'created_at',
      header: 'Applied',
      cell: ({ row }) => (
        <span className="text-sm text-text-muted">{formatDate(row.original.created_at)}</span>
      ),
    },
    {
      id: 'actions',
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => handleOpenReview(row.original)}>
            <Eye className="h-4 w-4 mr-2" />
            Review
          </Button>
        </div>
      ),
    },
  ];

  const fleetTable = useReactTable({
    data: fleetData?.data ?? [],
    columns: fleetColumns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    manualPagination: true,
    pageCount: Math.ceil((fleetData?.count ?? 0) / pageSize),
  });

  const appTable = useReactTable({
    data: appData?.data ?? [],
    columns: appColumns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    manualPagination: true,
    pageCount: Math.ceil((appData?.count ?? 0) / pageSize),
  });

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <PageHeader
        title="Delivery Boys"
        description="Manage your delivery fleet"
        action={{
          label: 'Add Delivery Boy',
          onClick: () => navigate('/delivery-boys/new'),
          icon: UserPlus,
        }}
      />

      <Tabs
        value={activeTab}
        onValueChange={(val) => {
          setActiveTab(val as 'fleet' | 'applications');
        }}
        className="space-y-6"
      >
        <TabsList>
          <TabsTrigger value="fleet">All Delivery Boys</TabsTrigger>
          <TabsTrigger value="applications">Applications</TabsTrigger>
        </TabsList>

        {/* Fleet Tab */}
        <TabsContent value="fleet" className="space-y-6 mt-0">
          {/* Toolbar */}
          <div className="flex items-center gap-4 w-full sm:w-80">
            <div className="relative w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" />
              <Input
                placeholder="Search by name or phone..."
                value={fleetSearch}
                onChange={(e) => {
                  setFleetSearch(e.target.value);
                  setFleetPage(1);
                }}
                className="pl-10"
              />
            </div>
          </div>

          {/* Table */}
          <div className="rounded-[20px] border border-border bg-white overflow-hidden">
            {fleetLoading ? (
              <div className="p-6 space-y-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="h-14 rounded-[12px]" />
                ))}
              </div>
            ) : !fleetData?.data.length ? (
              <EmptyState
                icon={Truck}
                title="No delivery boys found"
                description="We couldn't find any delivery boys matching your criteria."
              />
            ) : (
              <>
                <Table>
                  <TableHeader>
                    {fleetTable.getHeaderGroups().map((headerGroup) => (
                      <TableRow key={headerGroup.id}>
                        {headerGroup.headers.map((header) => (
                          <TableHead key={header.id}>
                            {header.isPlaceholder
                              ? null
                              : flexRender(header.column.columnDef.header, header.getContext())}
                          </TableHead>
                        ))}
                      </TableRow>
                    ))}
                  </TableHeader>
                  <TableBody>
                    {fleetTable.getRowModel().rows.map((row) => (
                      <TableRow key={row.id}>
                        {row.getVisibleCells().map((cell) => (
                          <TableCell key={cell.id}>
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>

                <div className="flex items-center justify-between p-4 border-t border-border">
                  <p className="text-sm text-text-muted">
                    Total {fleetData.count} delivery boys
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setFleetPage((p) => Math.max(1, p - 1))}
                      disabled={fleetPage === 1}
                    >
                      Previous
                    </Button>
                    <span className="text-sm text-text-muted">
                      Page {fleetPage} of {Math.ceil(fleetData.count / pageSize) || 1}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setFleetPage((p) => p + 1)}
                      disabled={fleetPage >= Math.ceil(fleetData.count / pageSize)}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              </>
            )}
          </div>
        </TabsContent>

        {/* Applications Tab */}
        <TabsContent value="applications" className="space-y-6 mt-0">
          {/* Toolbar */}
          <div className="flex items-center justify-between gap-4">
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" />
              <Input
                placeholder="Search by name, phone or vehicle..."
                value={appSearch}
                onChange={(e) => {
                  setAppSearch(e.target.value);
                  setAppPage(1);
                }}
                className="pl-10"
              />
            </div>

            <Select
              value={appStatus}
              onValueChange={(val) => {
                setAppStatus(val as DeliveryPartnerStatus | 'all');
                setAppPage(1);
              }}
            >
              <SelectTrigger className="w-44">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Table */}
          <div className="rounded-[20px] border border-border bg-white overflow-hidden">
            {appLoading ? (
              <div className="p-6 space-y-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="h-14 rounded-[12px]" />
                ))}
              </div>
            ) : !appData?.data.length ? (
              <EmptyState
                icon={Truck}
                title="No applications found"
                description="We couldn't find any partner applications matching your criteria."
              />
            ) : (
              <>
                <Table>
                  <TableHeader>
                    {appTable.getHeaderGroups().map((headerGroup) => (
                      <TableRow key={headerGroup.id}>
                        {headerGroup.headers.map((header) => (
                          <TableHead key={header.id}>
                            {header.isPlaceholder
                              ? null
                              : flexRender(header.column.columnDef.header, header.getContext())}
                          </TableHead>
                        ))}
                      </TableRow>
                    ))}
                  </TableHeader>
                  <TableBody>
                    {appTable.getRowModel().rows.map((row) => (
                      <TableRow key={row.id}>
                        {row.getVisibleCells().map((cell) => (
                          <TableCell key={cell.id}>
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>

                <div className="flex items-center justify-between p-4 border-t border-border">
                  <p className="text-sm text-text-muted">
                    Total {appData.count} applications
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setAppPage((p) => Math.max(1, p - 1))}
                      disabled={appPage === 1}
                    >
                      Previous
                    </Button>
                    <span className="text-sm text-text-muted">
                      Page {appPage} of {Math.ceil(appData.count / pageSize) || 1}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setAppPage((p) => p + 1)}
                      disabled={appPage >= Math.ceil(appData.count / pageSize)}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              </>
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* Review Dialog */}
      <ReviewApplicationDialog
        application={selectedApplication}
        open={reviewDialogOpen}
        onOpenChange={setReviewDialogOpen}
      />

      {/* Status Toggle Confirm */}
      <ConfirmDialog
        open={!!confirmToggleTarget}
        onOpenChange={() => setConfirmToggleTarget(null)}
        title={confirmToggleTarget?.willBeActive ? 'Activate Delivery Boy' : 'Deactivate Delivery Boy'}
        description={`Are you sure you want to ${confirmToggleTarget?.willBeActive ? 'activate' : 'deactivate'} ${confirmToggleTarget?.name}?`}
        confirmLabel={confirmToggleTarget?.willBeActive ? 'Activate' : 'Deactivate'}
        destructive={!confirmToggleTarget?.willBeActive}
        loading={toggleStatusMutation.isPending}
        onConfirm={() => {
          if (confirmToggleTarget) {
            toggleStatusMutation.mutate(
              { id: confirmToggleTarget.id, isActive: confirmToggleTarget.willBeActive },
              {
                onSettled: () => setConfirmToggleTarget(null),
              }
            );
          }
        }}
      />
    </motion.div>
  );
}
