/**
 * Virtualized Patient List Component
 * Uses @tanstack/react-virtual for efficient rendering of large patient lists
 */

import { useRef, memo } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { PatientCard } from "./patient-card";
import type { Patient } from "@shared/schema";

interface VirtualizedPatientListProps {
    patients: Patient[];
    viewMode: "grid" | "list";
}

// Calculate item height based on view mode
const ITEM_HEIGHT = {
    grid: 320, // Approximate card height in grid mode
    list: 200, // Approximate card height in list mode
};

// Number of columns for grid mode at different breakpoints
function getColumns(): number {
    if (typeof window === "undefined") return 3;
    const width = window.innerWidth;
    if (width < 768) return 1; // md breakpoint
    if (width < 1280) return 2; // xl breakpoint
    return 3;
}

export const VirtualizedPatientList = memo(function VirtualizedPatientList({
    patients,
    viewMode,
}: VirtualizedPatientListProps) {
    const parentRef = useRef<HTMLDivElement>(null);

    const columns = viewMode === "grid" ? getColumns() : 1;
    const rowCount = Math.ceil(patients.length / columns);

    const virtualizer = useVirtualizer({
        count: rowCount,
        getScrollElement: () => parentRef.current,
        estimateSize: () => ITEM_HEIGHT[viewMode],
        overscan: 3, // Render 3 extra rows above/below for smoother scrolling
    });

    const virtualItems = virtualizer.getVirtualItems();

    return (
        <div
            ref={parentRef}
            className="overflow-auto"
            style={{
                height: "calc(100vh - 350px)", // Adjust based on header/controls height
                contain: "strict",
            }}
            role="list"
            aria-label="Patient list"
        >
            <div
                style={{
                    height: `${virtualizer.getTotalSize()}px`,
                    width: "100%",
                    position: "relative",
                }}
            >
                {virtualItems.map((virtualRow) => {
                    const startIndex = virtualRow.index * columns;
                    const rowPatients = patients.slice(startIndex, startIndex + columns);

                    return (
                        <div
                            key={virtualRow.key}
                            style={{
                                position: "absolute",
                                top: 0,
                                left: 0,
                                width: "100%",
                                height: `${virtualRow.size}px`,
                                transform: `translateY(${virtualRow.start}px)`,
                            }}
                        >
                            <div
                                className={
                                    viewMode === "grid"
                                        ? "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4"
                                        : "space-y-4"
                                }
                            >
                                {rowPatients.map((patient) => (
                                    <PatientCard key={patient.id} patient={patient} />
                                ))}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
});

// Hook to determine if virtualization should be used
export function useVirtualization(patientCount: number): boolean {
    // Only use virtualization for >20 patients to avoid overhead for small lists
    return patientCount > 20;
}
