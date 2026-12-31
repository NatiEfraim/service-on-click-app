import { GrantChips } from '@/components/booking/GrantChips';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chips';
import { peopleText } from '@/lib/format';
import { groupGrants, hasOfficer, NO_RIGHTS, peopleIn, ranksText, restOf, SCOPE } from './rankRoles';

const REST_TEXT = {
  [SCOPE.ENTERING]: 'משתמש רגיל, כמו היום.',
  [SCOPE.EVERYBODY]: 'מי שנכנס עכשיו: משתמש רגיל, כמו היום. מי שכבר ביחידה נשאר כמו שהוא.',
};

function Who({ choices, scope, rankIds, children }) {
  return (
    <div className="by-rank-who">
      <b>{children}</b>
      <span>{peopleText(peopleIn(choices.ranks, rankIds, scope))}</span>
    </div>
  );
}

function GroupRow({ choices, scope, group, error, disabled, typeName, onEdit, onRemove }) {
  const name = ranksText(choices, group.rankIds);
  const grants = groupGrants(choices, group);
  const department = hasOfficer(choices, group) ? choices.departments.find((one) => one.id === group.departmentId) : null;
  return (
    <li className="by-rank-row">
      <Who choices={choices} scope={scope} rankIds={group.rankIds}>{name}</Who>
      <div className="by-rank-act">
        <Button size="sm" disabled={disabled} aria-label={`עריכת ההרשאות של ${name}`} onClick={onEdit}>עריכה</Button>
        <Button size="sm" variant="ghost" disabled={disabled} aria-label={`הסרת ההרשאות של ${name}`} onClick={onRemove}>הסרה</Button>
      </div>
      <div className="by-rank-gets">
        {grants.length ? <GrantChips grants={grants} typeName={typeName} /> : <Chip tone="warn">{NO_RIGHTS}</Chip>}
        {department ? <Chip>מחלקת {department.name}</Chip> : null}
      </div>
      {error ? <div className="err" role="alert">{error}</div> : null}
    </li>
  );
}

export function RankGroups({ choices, scope, groups, errors, disabled = false, typeName, onEdit, onRemove }) {
  const rest = restOf(choices, groups);
  return (
    <ul className="by-rank-list">
      {groups.map((group, index) => (
        <GroupRow
          key={group.rankIds.join()}
          choices={choices}
          scope={scope}
          group={group}
          error={errors[index]}
          disabled={disabled}
          typeName={typeName}
          onEdit={() => onEdit(index)}
          onRemove={() => onRemove(index)}
        />
      ))}
      {rest.length ? (
        <li className="by-rank-row rest">
          <Who choices={choices} scope={scope} rankIds={rest}>כל השאר</Who>
          <p className="by-rank-gets small muted">{REST_TEXT[scope]}</p>
        </li>
      ) : null}
    </ul>
  );
}
