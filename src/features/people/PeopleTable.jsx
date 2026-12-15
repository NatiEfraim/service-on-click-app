"use client";

import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chips";
import { DataTable } from "@/components/ui/DataTable";
import { SmoothSize } from "@/components/ui/SmoothSize";
import { initials } from "@/lib/format";
import { SHOW_DEPARTMENTS } from "@/lib/labels";
import {
  MOBILE_REACH_LABEL,
  MOBILE_REACH_TIP,
  mobileReachGap,
} from "@/lib/mobileSync";
import { useSession } from "@/providers/SessionProvider";
import { grantChip, holdsControlOfficer } from "./permissions";
import { useRoleChipMotion } from "./useRoleChipMotion";

const OFFICER_TIP = 'רמ"ד תו"ב - המחלקה קובעת אילו בקשות הוא רואה';
const OFFICER_MISSING = 'רמ"ד תו"ב חייב להיות משויך למחלקה';
const NO_DEPARTMENT = "טרם שוייך למחלקה";
const NO_UNIT = "ללא שיוך ליחידה";

// the role chips of one row, in the order they show; one chip per role, keyed by role only, so a grant whose
// domains change updates in place (its label re-enters) instead of a leaving chip and a new one sitting side by side
function roleChipsOf(row, typeName) {
  const reachGap = mobileReachGap(row);
  return [
    row.isSuperAdmin
      ? { key: "super", tone: "info", label: "מנהל מערכת" }
      : null,
    ...row.grants.map((grant) => {
      const chip = grantChip(grant, typeName);
      return {
        key: `grant:${grant.role}`,
        tone: grant.role === "admin" ? "hold" : "acc",
        label: chip.label,
        title: chip.title,
      };
    }),
    reachGap
      ? {
          key: `reach:${reachGap}`,
          tone: "warn",
          label: MOBILE_REACH_LABEL,
          title: MOBILE_REACH_TIP[reachGap],
        }
      : null,
  ].filter(Boolean);
}

function PersonDepartment({ department, officer }) {
  const name = department ? (department.name ?? "מחלקה") : null;
  if (!officer)
    return <span className="small muted">{name ?? NO_DEPARTMENT}</span>;
  return name ? (
    <Chip tone="acc" title={OFFICER_TIP}>
      {name}
    </Chip>
  ) : (
    <Chip tone="warn" title={OFFICER_MISSING}>
      {NO_DEPARTMENT}
    </Chip>
  );
}

// tableProps go to DataTable as they are (scroll, scrollRef, footer)
export function PeopleTable({ rows, onOpen, onDetails, ...tableProps }) {
  const { typeName } = useSession();
  const motion = useRoleChipMotion(rows, (row) => roleChipsOf(row, typeName));
  const showAffiliation = rows.some((row) => row.affiliation !== null);
  const showDepartment =
    SHOW_DEPARTMENTS &&
    !showAffiliation &&
    rows.some((row) => row.department !== undefined);

  const labelOf = (row) => row.name ?? `ת״ז ${row.personalId ?? ""}`.trim();
  const columns = [
    {
      id: "user",
      header: "משתמש",
      cell: (row) => (
        <div className="ppl-user">
          <span className="avatar" aria-hidden="true">
            {initials(row.name) || "?"}
          </span>
          <div>
            <b className={row.name ? undefined : "nameless"}>
              {row.name ?? "ללא שם"}
            </b>
            <div className="ppl-ids">
              {row.personalNumber ? (
                <span>
                  מספר אישי <bdi className="serial">{row.personalNumber}</bdi>
                </span>
              ) : null}
              {row.personalId ? (
                <span>
                  ת״ז <bdi className="serial">{row.personalId}</bdi>
                </span>
              ) : null}
            </div>
          </div>
        </div>
      ),
    },
    showAffiliation && {
      id: "affiliation",
      header: SHOW_DEPARTMENTS ? "יחידה ומחלקה" : "יחידה",
      cell: (row) => (
        <>
          {row.affiliation?.unitName ?? NO_UNIT}
          {SHOW_DEPARTMENTS ? (
            <div>
              <PersonDepartment
                department={row.department}
                officer={holdsControlOfficer(row.grants)}
              />
            </div>
          ) : null}
        </>
      ),
    },
    showDepartment && {
      id: "department",
      header: "מחלקה",
      cell: (row) => (
        <PersonDepartment
          department={row.department}
          officer={holdsControlOfficer(row.grants)}
        />
      ),
    },
    {
      id: "roles",
      header: "תפקידים לפי תחום",
      cell: (row) => {
        const chips = motion.chipsFor(row);
        return (
          <SmoothSize>
            <div className="ppl-roles">
              {chips.map((chip) => (
                <span
                  key={chip.key}
                  className={
                    chip.leaving
                      ? "ppl-chip-out"
                      : chip.entering
                        ? "ppl-chip-in"
                        : "ppl-chip"
                  }
                  aria-hidden={chip.leaving || undefined}
                >
                  <Chip tone={chip.tone} title={chip.title}>
                    {chip.label}
                  </Chip>
                </span>
              ))}
              {chips.length === 0 ? (
                <span className="muted small">ללא תפקיד</span>
              ) : null}
            </div>
          </SmoothSize>
        );
      },
    },
    {
      id: "actions",
      header: "פעולות",
      className: "ppl-act",
      cell: (row) => (
        <>
          <Button
            size="sm"
            aria-label={`פרטים של ${labelOf(row)}`}
            onClick={(event) => {
              event.stopPropagation();
              onDetails(row);
            }}
          >
            פרטים
          </Button>
          <Button
            size="sm"
            aria-label={`הרשאות של ${labelOf(row)}`}
            onClick={(event) => {
              event.stopPropagation();
              onOpen(row);
            }}
          >
            הרשאות
          </Button>
        </>
      ),
    },
  ].filter(Boolean);

  return (
    <DataTable
      {...tableProps}
      columns={columns}
      rows={rows}
      rowKey={(row) => row.uuid}
      rowProps={(row) => ({
        className: `clk ${motion.washClass(row)}`.trim(),
        onClick: () => onOpen(row),
      })}
    />
  );
}
