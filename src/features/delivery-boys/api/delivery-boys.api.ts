import { supabase } from '@/lib/supabase';
import type {
  Profile,
  DeliveryPartner,
  DeliveryPartnerStatus,
  DeliveryPartnerWithProfile,
} from '@/types/database';

export interface DeliveryPartnerFilters {
  page?: number;
  pageSize?: number;
  status?: DeliveryPartnerStatus | 'all';
  search?: string;
}

export interface DeliveryPartnerStats {
  pendingCount: number;
  approvedCount: number;
  rejectedCount: number;
  suspendedCount: number;
  totalApplications: number;
}

export async function fetchDeliveryBoys(page = 1, pageSize = 10, search = '') {
  let query = supabase
    .from('profiles')
    .select(`
      id, full_name, phone, avatar_url, is_active, created_at,
      delivery_partners(id, status, vehicle_type, vehicle_number, driving_license, vehicle_image, driving_license_image, rejection_reason),
      orders:orders!orders_delivery_boy_id_fkey(count)
    `, { count: 'exact' })
    .eq('role', 'delivery');

  if (search) {
    query = query.or(`full_name.ilike.%${search}%,phone.ilike.%${search}%`);
  }

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const { data, count, error } = await query
    .order('full_name', { ascending: true })
    .range(from, to);

  if (error) throw error;
  return { data, count: count ?? 0 };
}

export async function fetchDeliveryBoy(id: string) {
  const { data, error } = await supabase
    .from('profiles')
    .select(`
      *,
      delivery_partners(
        id, status, vehicle_type, vehicle_number, driving_license,
        vehicle_image, driving_license_image, rejection_reason, admin_notes,
        created_at, updated_at
      ),
      orders:orders!orders_delivery_boy_id_fkey(
        id, order_number, total, order_status, created_at, payment_status,
        customer:profiles!orders_customer_id_fkey(full_name, phone)
      )
    `)
    .eq('id', id)
    .single();

  if (error) throw error;

  if (data.orders) {
    data.orders.sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  return data as Profile & {
    orders: any[];
    delivery_partners?: DeliveryPartner | DeliveryPartner[];
  };
}

export async function fetchDeliveryPartnerApplications(filters: DeliveryPartnerFilters = {}) {
  const { page = 1, pageSize = 10, status = 'all', search = '' } = filters;

  let query = supabase
    .from('delivery_partners')
    .select(`
      *,
      profile:profiles!delivery_partners_id_fkey(
        id, full_name, phone, email, avatar_url, role, is_active, created_at
      )
    `, { count: 'exact' });

  if (status && status !== 'all') {
    query = query.eq('status', status);
  }

  if (search.trim()) {
    const s = search.trim();
    query = query.or(`vehicle_number.ilike.%${s}%,driving_license.ilike.%${s}%`);
  }

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const { data, count, error } = await query
    .order('created_at', { ascending: false })
    .range(from, to);

  if (error) {
    console.error('Error fetching partner applications:', error);
    throw error;
  }

  let results = (data || []) as DeliveryPartnerWithProfile[];

  // Fallback in-memory search for applicant name or phone if direct search yielded 0
  if (search.trim() && results.length === 0) {
    const s = search.trim().toLowerCase();
    const { data: allPartners, error: allErr } = await supabase
      .from('delivery_partners')
      .select(`
        *,
        profile:profiles!delivery_partners_id_fkey(
          id, full_name, phone, email, avatar_url, role, is_active, created_at
        )
      `)
      .order('created_at', { ascending: false });

    if (!allErr && allPartners) {
      const filtered = (allPartners as DeliveryPartnerWithProfile[]).filter((p) => {
        const matchesStatus = status === 'all' || p.status === status;
        const matchesName = p.profile?.full_name?.toLowerCase().includes(s);
        const matchesPhone = p.profile?.phone?.toLowerCase().includes(s);
        const matchesVehicle = p.vehicle_number?.toLowerCase().includes(s);
        const matchesLicense = p.driving_license?.toLowerCase().includes(s);
        return matchesStatus && (matchesName || matchesPhone || matchesVehicle || matchesLicense);
      });
      return {
        data: filtered.slice(from, to + 1),
        count: filtered.length,
      };
    }
  }

  return { data: results, count: count ?? 0 };
}

export async function fetchDeliveryPartnerStats(): Promise<DeliveryPartnerStats> {
  const { data, error } = await supabase
    .from('delivery_partners')
    .select('id, status');

  if (error) {
    console.error('Error fetching delivery partner stats:', error);
    throw error;
  }

  const stats: DeliveryPartnerStats = {
    pendingCount: 0,
    approvedCount: 0,
    rejectedCount: 0,
    suspendedCount: 0,
    totalApplications: data?.length || 0,
  };

  for (const item of data || []) {
    if (item.status === 'pending') stats.pendingCount++;
    else if (item.status === 'approved') stats.approvedCount++;
    else if (item.status === 'rejected') stats.rejectedCount++;
    else if (item.status === 'suspended') stats.suspendedCount++;
  }

  return stats;
}

export async function fetchPendingApplicationsCount(): Promise<number> {
  const { count, error } = await supabase
    .from('delivery_partners')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'pending');

  if (error) {
    console.error('Error fetching pending applications count:', error);
    return 0;
  }

  return count ?? 0;
}

export async function updateDeliveryPartnerStatus(params: {
  partnerId: string;
  status: DeliveryPartnerStatus;
  rejectionReason?: string;
}) {
  const { partnerId, status, rejectionReason } = params;

  const { data, error } = await supabase.rpc('set_delivery_partner_status', {
    p_partner_id: partnerId,
    p_status: status,
    p_rejection_reason: rejectionReason || null,
  });

  if (error) {
    console.error('Error updating delivery partner status:', error);
    throw error;
  }

  return data;
}

export async function toggleDeliveryBoyStatus(id: string, isActive: boolean) {
  const { data, error } = await supabase
    .from('profiles')
    .update({ is_active: isActive })
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function createDeliveryBoy(payload: Record<string, any>) {
  const { data, error } = await supabase.functions.invoke('create-delivery-boy', {
    body: payload
  });
  
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return data;
}
