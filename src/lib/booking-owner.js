// Who opened a booking, as every list names them: the name, else the personal number, else the ID number. The API finds the
// requester by the ID number the booking came with and gives their personal number from the user row (owner_personal_number).
export const ownerLabel = (booking) => booking?.owner_name || booking?.owner_personal_number || booking?.owner_personal_id || '';
