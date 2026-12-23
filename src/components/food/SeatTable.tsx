import { lazy, Suspense, useState } from "react";
import Loading from "../Loading";
import type { Seats, TableDesign } from "../../lib/foodSeating";
import LongTable from "./LongTable";

// three.js loads only when someone opens the 3D view
const Table3D = lazy(() => import("./Table3D"));

export interface SeatTableProps {
  design: TableDesign;
  seats: Seats;
  /** called as a name is typed; leave out for a read-only table */
  onName?: (seatId: string, name: string) => void;
  /** a seat to light up (Find my seat) */
  lit?: string;
  /** the table alone, without names (the designer) */
  plain?: boolean;
  /** 3D: offer Save image (staff only) */
  save?: boolean;
}

/** The long table with its 2D | 3D switch. */
export default function SeatTable(p: SeatTableProps) {
  const [three, setThree] = useState(false);
  return (
    <div className="ft-seat-table">
      <div className="ft-switch" role="group" aria-label="View">
        <button type="button" aria-pressed={!three} onClick={() => setThree(false)}>2D</button>
        <button type="button" aria-pressed={three} onClick={() => setThree(true)}>3D</button>
      </div>
      {three ? (
        <Suspense fallback={<Loading label="Setting the table in 3D…" />}>
          <Table3D {...p} />
        </Suspense>
      ) : (
        <LongTable {...p} />
      )}
    </div>
  );
}
