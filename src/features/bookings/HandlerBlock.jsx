'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { AnimatedText } from '@/components/ui/AnimatedText';
import { Fade } from '@/components/ui/Fade';
import { FormError, Loading } from '@/components/ui/Feedback';
import { Field } from '@/components/ui/Field';
import { FormDialog } from '@/components/ui/FormDialog';
import { Icon } from '@/components/ui/Icon';
import { Select } from '@/components/ui/Select';
import { bookingsApi } from '@/lib/api/endpoints';
import { invalidateWork, keys } from '@/lib/api/keys';
import { fmtDateTime } from '@/lib/format';
import { ROLE_NAME } from '@/lib/labels';
import { routeOf, routeRoleLabel } from '@/lib/routeTypes';
import { useSaveMutation } from '@/lib/useSaveMutation';
import { useSession } from '@/providers/SessionProvider';

function AssignHandlerDialog({ booking, catalog, busy, error, onAssign, onClose }) {
  const candidates = useQuery({
    queryKey: keys.handlerCandidates(booking.uuid),
    queryFn: ({ signal }) => bookingsApi.handlerCandidates(booking.uuid, signal),
    staleTime: 60_000,
  });
  const current = booking.handler?.uuid ?? '';
  const [chosen, setChosen] = useState(current);
  const [problem, setProblem] = useState('');
  const rows = candidates.data ?? [];

  const submit = () => {
    if (!chosen) {
      setProblem('יש לבחור מטפל');
      return;
    }
    if (chosen === current) {
      setProblem('זהו המטפל הנוכחי של הקריאה');
      return;
    }
    setProblem('');
    onAssign(chosen);
  };

  return (
    <FormDialog title={booking.handler ? 'שינוי מטפל' : 'הקצאת מטפל'} onClose={onClose} busy={busy} dirty={chosen !== current} submitLabel="הקצאה" submitDisabled={!rows.length} onSubmit={submit}>
      <p style={{ margin: 0 }}>
        קריאה <span className="serial">{booking.serial_number}</span> ({booking.booking_type_label}): מי מטפל בה?
      </p>
      {candidates.isPending ? (
        <Loading rows={2} />
      ) : candidates.isError ? (
        <FormError>{candidates.error?.message ?? 'לא ניתן לטעון את רשימת המטפלים.'}</FormError>
      ) : rows.length === 0 ? (
        <p className="muted" style={{ margin: 0 }}>אין ביחידה בעלי תפקיד שניתן להקצות לקריאה זו.</p>
      ) : (
        <Field label="מטפל">
          <Select
            value={chosen}
            aria-invalid={problem ? true : undefined}
            onChange={(event) => {
              setChosen(event.target.value);
              setProblem('');
            }}
          >
            <option value="">בחירה…</option>
            {rows.map((person) => (
              <option key={person.uuid} value={person.uuid}>
                {person.full_name}
                {person.roles?.length ? ` · ${person.roles.map((role) => routeRoleLabel(role, booking.booking_type_id, catalog) ?? ROLE_NAME[role] ?? role).join(', ')}` : ''}
              </option>
            ))}
          </Select>
        </Field>
      )}
      <p className="small muted" style={{ margin: 0 }}>ההקצאה אינה משנה את שלב הקריאה; המטפל נשאר גם אם הקריאה תוחזר לשלב קודם.</p>
      <FormError>{problem || error}</FormError>
    </FormDialog>
  );
}

export function HandlerBlock({ booking }) {
  const client = useQueryClient();
  const { me, catalog } = useSession();
  const [assigning, setAssigning] = useState(false);
  const [error, setError] = useState('');
  const [dialogError, setDialogError] = useState('');
  const route = routeOf(booking.booking_type_id, catalog);
  const { handler } = booking;
  const canClear = Boolean(booking.can_assign_handler && handler && Number(booking.status_id) === Number(route?.initial_status_id ?? 101));

  const mutation = useSaveMutation({
    mutationFn: (handlerUuid) => bookingsApi.setHandler(booking.uuid ?? booking.serial_number, { handler_uuid: handlerUuid, version: booking.version }),
    success: (result) => result?.message || (result?.data?.handler ? 'המטפל הוקצה' : 'הקצאת המטפל בוטלה'),
    reload: () => invalidateWork(client),
    onSaved: () => {
      setError('');
      setDialogError('');
      setAssigning(false);
    },
    onHandled: () => {
      setError('');
      setDialogError('');
      setAssigning(false);
    },
    onFailed: (shown) => (assigning ? setDialogError : setError)(shown.message),
  });
  const assign = (uuid) => mutation.mutate(uuid);

  return (
    <>
      <div className="handler-block">
        <Icon name="user" />
        <span>
          <b>מטפל:</b> <AnimatedText>{handler ? handler.full_name : <span className="muted">טרם הוקצה</span>}</AnimatedText>
        </span>
        <Fade show={Boolean(handler?.assigned_at)} as="span" className="small muted">
          הוקצה <AnimatedText>{handler?.assigned_at ? fmtDateTime(handler.assigned_at) : ''}</AnimatedText>
        </Fade>
        <span className="handler-actions">
          <Fade show={booking.can_take} as="span">
            <Button size="sm" variant="primary" icon="user" loading={mutation.isPending && mutation.variables === me.user.uuid} onClick={() => assign(me.user.uuid)}>
              קח לטיפולי
            </Button>
          </Fade>
          <Fade show={booking.can_assign_handler} as="span">
            <Button size="sm" icon="users" onClick={() => {
              setDialogError('');
              setAssigning(true);
            }}>
              <AnimatedText>{handler ? 'שינוי מטפל' : 'הקצה מטפל'}</AnimatedText>
            </Button>
          </Fade>
          <Fade show={canClear} as="span">
            <Button size="sm" variant="danger" icon="x" loading={mutation.isPending && mutation.variables === null} onClick={() => assign(null)}>
              ביטול הקצאה
            </Button>
          </Fade>
        </span>
        <FormError>{error}</FormError>
      </div>
      {assigning ? <AssignHandlerDialog booking={booking} catalog={catalog} busy={mutation.isPending} error={dialogError} onAssign={assign} onClose={() => setAssigning(false)} /> : null}
    </>
  );
}
