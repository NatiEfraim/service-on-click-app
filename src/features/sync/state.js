export function syncProblemCount(health) {
  return health.failed_files + health.blocked_files + health.open_conflicts;
}

export function conflictBooking(conflict) {
  return {
    serial_number: conflict.booking_serial,
    uuid: conflict.booking_uuid,
    status_id: conflict.internal_status_id,
    status_label: conflict.internal_label,
    sync: {
      open_conflict: conflict,
      ext_status_id: conflict.external_status_id,
      ext_status_label: conflict.external_label,
    },
  };
}
