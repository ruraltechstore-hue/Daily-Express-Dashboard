import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { formatDate } from '@/lib/utils';
import type { DeliveryPartnerWithProfile } from '@/types/database';
import { useUpdateDeliveryPartnerStatus } from '@/features/delivery-boys/hooks/use-delivery-boys';

interface ReviewApplicationDialogProps {
  application: DeliveryPartnerWithProfile | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ReviewApplicationDialog({
  application,
  open,
  onOpenChange,
}: ReviewApplicationDialogProps) {
  const [rejectMode, setRejectMode] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');

  const updateStatusMutation = useUpdateDeliveryPartnerStatus();

  if (!application) return null;

  const profile = application.profile;
  const isApproved = application.status === 'approved';
  const isRejected = application.status === 'rejected';

  const handleApprove = () => {
    updateStatusMutation.mutate(
      {
        partnerId: application.id,
        status: 'approved',
      },
      {
        onSuccess: () => {
          onOpenChange(false);
          setRejectMode(false);
          setRejectionReason('');
        },
      }
    );
  };

  const handleReject = () => {
    if (!rejectionReason.trim()) return;

    updateStatusMutation.mutate(
      {
        partnerId: application.id,
        status: 'rejected',
        rejectionReason: rejectionReason.trim(),
      },
      {
        onSuccess: () => {
          onOpenChange(false);
          setRejectMode(false);
          setRejectionReason('');
        },
      }
    );
  };

  const handleResetToPending = () => {
    updateStatusMutation.mutate(
      {
        partnerId: application.id,
        status: 'pending',
      },
      {
        onSuccess: () => {
          onOpenChange(false);
        },
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-6">
        <DialogHeader className="space-y-1">
          <div className="flex items-center justify-between">
            <DialogTitle className="text-xl font-bold">Review Application</DialogTitle>
            <Badge
              variant={
                application.status === 'approved'
                  ? 'success'
                  : application.status === 'rejected'
                  ? 'destructive'
                  : 'outline'
              }
            >
              {application.status.toUpperCase()}
            </Badge>
          </div>
          <p className="text-sm text-text-muted">
            Submitted on {formatDate(application.created_at)}
          </p>
        </DialogHeader>

        {/* Applicant Details */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 p-4 rounded-xl border border-border bg-surface/50 text-sm">
          <div>
            <p className="text-xs text-text-muted">Applicant Name</p>
            <p className="font-medium mt-0.5">{profile?.full_name || 'N/A'}</p>
          </div>
          <div>
            <p className="text-xs text-text-muted">Phone Number</p>
            <p className="font-medium mt-0.5 font-mono">{profile?.phone || 'N/A'}</p>
          </div>
          <div>
            <p className="text-xs text-text-muted">Vehicle Type</p>
            <p className="font-medium mt-0.5 capitalize">{application.vehicle_type || 'N/A'}</p>
          </div>
          <div>
            <p className="text-xs text-text-muted">Vehicle Registration</p>
            <p className="font-medium mt-0.5 font-mono">{application.vehicle_number || 'N/A'}</p>
          </div>
          <div>
            <p className="text-xs text-text-muted">Driving License Number</p>
            <p className="font-medium mt-0.5 font-mono">{application.driving_license || 'N/A'}</p>
          </div>
        </div>

        {/* Previous Rejection Reason */}
        {isRejected && application.rejection_reason && (
          <div className="p-3 rounded-lg border border-border text-sm">
            <p className="text-xs font-medium text-error">Rejection Reason</p>
            <p className="text-text-muted mt-0.5">{application.rejection_reason}</p>
          </div>
        )}

        {/* Documents Section */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Vehicle Image */}
          <div className="space-y-2 border border-border rounded-xl p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium">Vehicle Photo</span>
              {application.vehicle_image && (
                <a
                  href={application.vehicle_image}
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary hover:underline inline-flex items-center gap-1"
                >
                  Open <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
            {application.vehicle_image ? (
              <a
                href={application.vehicle_image}
                target="_blank"
                rel="noreferrer"
                className="block h-48 w-full rounded-lg overflow-hidden border border-border bg-surface"
              >
                <img
                  src={application.vehicle_image}
                  alt="Vehicle"
                  className="h-full w-full object-cover"
                />
              </a>
            ) : (
              <div className="h-48 rounded-lg border border-dashed border-border flex items-center justify-center text-xs text-text-muted">
                No vehicle photo provided
              </div>
            )}
          </div>

          {/* Driving License Image */}
          <div className="space-y-2 border border-border rounded-xl p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium">Driving License</span>
              {application.driving_license_image && (
                <a
                  href={application.driving_license_image}
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary hover:underline inline-flex items-center gap-1"
                >
                  Open <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
            {application.driving_license_image ? (
              <a
                href={application.driving_license_image}
                target="_blank"
                rel="noreferrer"
                className="block h-48 w-full rounded-lg overflow-hidden border border-border bg-surface"
              >
                <img
                  src={application.driving_license_image}
                  alt="Driving License"
                  className="h-full w-full object-cover"
                />
              </a>
            ) : (
              <div className="h-48 rounded-lg border border-dashed border-border flex items-center justify-center text-xs text-text-muted">
                No driving license provided
              </div>
            )}
          </div>
        </div>

        {/* Rejection Input */}
        {rejectMode && (
          <div className="space-y-2 pt-2 border-t border-border">
            <Label htmlFor="reject-reason" className="text-xs">
              Reason for Rejection *
            </Label>
            <Textarea
              id="reject-reason"
              placeholder="Enter reason for rejecting this application..."
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              className="text-sm"
              rows={3}
            />
          </div>
        )}

        {/* Dialog Actions */}
        <div className="flex items-center justify-between pt-4 border-t border-border">
          <div>
            {(isApproved || isRejected) && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleResetToPending}
                disabled={updateStatusMutation.isPending}
              >
                Set to Pending
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {rejectMode ? (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setRejectMode(false)}
                  disabled={updateStatusMutation.isPending}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={handleReject}
                  disabled={!rejectionReason.trim() || updateStatusMutation.isPending}
                >
                  {updateStatusMutation.isPending ? 'Rejecting...' : 'Confirm Reject'}
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onOpenChange(false)}
                >
                  Close
                </Button>

                {!isRejected && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-error hover:bg-error/10"
                    onClick={() => setRejectMode(true)}
                    disabled={updateStatusMutation.isPending}
                  >
                    Reject
                  </Button>
                )}

                {!isApproved && (
                  <Button
                    size="sm"
                    onClick={handleApprove}
                    disabled={updateStatusMutation.isPending}
                  >
                    {updateStatusMutation.isPending ? 'Approving...' : 'Approve'}
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
