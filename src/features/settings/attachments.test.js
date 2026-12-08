import { describe, expect, it } from 'vitest';
import { attachmentsSetting } from './attachments';

describe('attachmentsSetting (what the settings payload says about the attachment box)', () => {
  it('says nothing until the server sends the flag, so an older server changes no screen', () => {
    expect(attachmentsSetting({ form_fields: [] })).toBeNull();
    expect(attachmentsSetting({ attachments_note: ['קו'], attachments_template_url: '/x' })).toBeNull();
    expect(attachmentsSetting(undefined)).toBeNull();
  });

  it('reads a type whose attachment is optional', () => {
    expect(attachmentsSetting({ attachments_required: false })).toEqual({ allowed: true, required: false, canEdit: true, note: [] });
  });

  it('reads a type whose attachment is required, with its note', () => {
    expect(attachmentsSetting({ attachments_required: true, attachments_note: ['יש לסרוק', 'ולחתום'] })).toEqual({
      allowed: true,
      required: true,
      canEdit: true,
      note: ['יש לסרוק', 'ולחתום'],
    });
  });

  it('never asks for a file on a type that takes none (the תקשוב forms), nor offers the switch', () => {
    expect(attachmentsSetting({ allows_attachments: false, attachments_required: true })).toMatchObject({
      allowed: false,
      required: false,
      canEdit: false,
    });
  });

  it('shows the switch read only when the server refuses this person the change', () => {
    expect(attachmentsSetting({ attachments_required: true, can_edit_attachments_required: false })).toMatchObject({
      allowed: true,
      required: true,
      canEdit: false,
    });
  });
});
