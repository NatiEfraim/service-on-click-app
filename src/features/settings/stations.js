import { routeFor } from '@/features/bookings/route';
import { ROLE_NAME } from '@/lib/labels';
import { hasOwnRoute, routeRoles } from '@/lib/routeTypes';
import { topicHandlerRole } from '@/lib/topicTypes';

const CONTROL_OFFICER_STATUSES = [14, 17, 18];

const STATION_ROLES = {
  control_officer: ['transportation_control_officer'],
  vice_approver: ['vice_approver'],
  approver: ['approver'],
  barber: ['barber'],
};

export function peopleWithRoles(managers, roles) {
  const names = managers.filter((manager) => manager.roles.some((role) => roles.includes(role))).map((manager) => manager.full_name);
  return [...new Set(names)];
}

function peopleAt(stationId, managers) {
  const people = peopleWithRoles(managers, STATION_ROLES[stationId]);
  return people.length || stationId !== 'barber' ? people : peopleWithRoles(managers, STATION_ROLES.approver);
}

export function campCommanders(managers) {
  return peopleWithRoles(managers, ['admin']);
}

export function stationsForType(bookingTypeId, catalog, managers) {
  if (hasOwnRoute(bookingTypeId, catalog)) {
    return routeRoles(bookingTypeId, catalog)
      .filter((role) => role.name !== 'user')
      .map((role) => ({ id: role.name, label: role.label ?? ROLE_NAME[role.name] ?? role.name, people: peopleWithRoles(managers, [role.name]) }));
  }
  const handler = topicHandlerRole(bookingTypeId);
  if (handler) return [{ id: handler, label: ROLE_NAME[handler], people: peopleWithRoles(managers, [handler]) }];

  const reachable = catalog.booking_type_statuses?.[String(bookingTypeId)] ?? [];
  const hasControlOfficer = reachable.some((statusId) => CONTROL_OFFICER_STATUSES.includes(statusId));

  const route = routeFor({ booking_type_id: bookingTypeId, stage: hasControlOfficer ? 'control_officer' : 'vice_approver' }, catalog);

  return route.filter((station) => STATION_ROLES[station.id]).map((station) => ({ id: station.id, label: station.label, people: peopleAt(station.id, managers) }));
}

export function hasEmptyStation(stations) {
  return stations.some((station) => station.people.length === 0);
}
