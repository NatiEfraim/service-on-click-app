export function attachmentsSetting(settings) {
  if (typeof settings?.attachments_required !== 'boolean') return null;
  const allowed = settings.allows_attachments !== false;
  return {
    allowed,
    required: allowed && settings.attachments_required,
    canEdit: allowed && settings.can_edit_attachments_required !== false,
    note: Array.isArray(settings.attachments_note) ? settings.attachments_note : [],
  };
}
