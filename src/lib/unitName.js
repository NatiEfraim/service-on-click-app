/**
 * The name a unit is shown by everywhere: its Vatican name, number included, exactly as stored. A unit without one (or
 * an API that does not send it) goes by the site's name. The site's name itself (`unit.name`) is for the organization
 * screen and for picking a unit to assign.
 */
export const unitDisplayName = (unit) => (unit?.vatican_name?.trim() ? unit.vatican_name : unit?.name);
