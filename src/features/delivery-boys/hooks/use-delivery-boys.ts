import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  fetchDeliveryBoys,
  fetchDeliveryBoy,
  fetchDeliveryPartnerApplications,
  fetchDeliveryPartnerStats,
  fetchPendingApplicationsCount,
  updateDeliveryPartnerStatus,
  toggleDeliveryBoyStatus,
  createDeliveryBoy,
  type DeliveryPartnerFilters,
} from '@/features/delivery-boys/api/delivery-boys.api';
import type { DeliveryPartnerStatus } from '@/types/database';

export const DELIVERY_BOYS_KEY = ['delivery-boys'];
export const DELIVERY_APPLICATIONS_KEY = ['delivery-partner-applications'];
export const DELIVERY_PARTNER_STATS_KEY = ['delivery-partner-stats'];
export const PENDING_APPLICATIONS_COUNT_KEY = ['pending-applications-count'];

export function useDeliveryBoys(page: number, pageSize: number, search: string) {
  return useQuery({
    queryKey: [...DELIVERY_BOYS_KEY, { page, pageSize, search }],
    queryFn: () => fetchDeliveryBoys(page, pageSize, search),
  });
}

export function useDeliveryBoy(id: string | undefined) {
  return useQuery({
    queryKey: [...DELIVERY_BOYS_KEY, id],
    queryFn: () => fetchDeliveryBoy(id!),
    enabled: !!id,
  });
}

export function useDeliveryPartnerApplications(filters: DeliveryPartnerFilters = {}) {
  return useQuery({
    queryKey: [...DELIVERY_APPLICATIONS_KEY, filters],
    queryFn: () => fetchDeliveryPartnerApplications(filters),
  });
}

export function useDeliveryPartnerStats() {
  return useQuery({
    queryKey: DELIVERY_PARTNER_STATS_KEY,
    queryFn: fetchDeliveryPartnerStats,
  });
}

export function usePendingApplicationsCount() {
  const { data } = useQuery({
    queryKey: PENDING_APPLICATIONS_COUNT_KEY,
    queryFn: fetchPendingApplicationsCount,
    refetchInterval: 30000, // Poll every 30s
  });

  return data ?? 0;
}

export function useUpdateDeliveryPartnerStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      partnerId,
      status,
      rejectionReason,
    }: {
      partnerId: string;
      status: DeliveryPartnerStatus;
      rejectionReason?: string;
    }) => updateDeliveryPartnerStatus({ partnerId, status, rejectionReason }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: DELIVERY_BOYS_KEY });
      queryClient.invalidateQueries({ queryKey: DELIVERY_APPLICATIONS_KEY });
      queryClient.invalidateQueries({ queryKey: DELIVERY_PARTNER_STATS_KEY });
      queryClient.invalidateQueries({ queryKey: PENDING_APPLICATIONS_COUNT_KEY });

      if (variables.status === 'approved') {
        toast.success('Partner application approved successfully! Rider is now active in fleet.');
      } else if (variables.status === 'rejected') {
        toast.success('Partner application has been rejected.');
      } else if (variables.status === 'suspended') {
        toast.warning('Partner account has been suspended.');
      } else {
        toast.success('Partner application status updated.');
      }
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to update partner application status');
    },
  });
}

export function useToggleDeliveryBoyStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      toggleDeliveryBoyStatus(id, isActive),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: DELIVERY_BOYS_KEY });
      queryClient.invalidateQueries({ queryKey: DELIVERY_APPLICATIONS_KEY });
      toast.success(`Delivery Boy ${data.is_active ? 'activated' : 'deactivated'}`);
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to update delivery boy status');
    },
  });
}

export function useCreateDeliveryBoy() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: Record<string, any>) => createDeliveryBoy(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: DELIVERY_BOYS_KEY });
      queryClient.invalidateQueries({ queryKey: DELIVERY_APPLICATIONS_KEY });
      queryClient.invalidateQueries({ queryKey: DELIVERY_PARTNER_STATS_KEY });
      toast.success('Delivery Boy created successfully');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to create delivery boy');
    },
  });
}
