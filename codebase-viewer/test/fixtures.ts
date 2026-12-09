import { schemaVersion, type PresentationDescriptor } from "../protocol/types.js";

export function descriptor(): PresentationDescriptor {
  return {
    schemaVersion,
    id: "reservation-presentation",
    title: "Reservation codebase",
    workspaceRoot: "/workspace/reservation",
    blocks: [
      {
        id: "reservation-service",
        kind: "class",
        name: "ReservationService",
        role: "Coordinates reservation requests.",
        location: { path: "src/reservation_service.cpp", line: 8, column: 1 }
      },
      {
        id: "reserve",
        kind: "function",
        name: "reserve",
        role: "Accepts one reservation request.",
        parentId: "reservation-service",
        location: { path: "src/reservation_service.cpp", line: 18, column: 1 }
      },
      {
        id: "inventory-ledger",
        kind: "class",
        name: "InventoryLedger",
        role: "Owns available inventory.",
        location: { path: "src/inventory_ledger.cpp", line: 6, column: 1 }
      }
    ],
    scenarios: [
      {
        id: "reserve-available-item",
        title: "Reserve an available item",
        actor: "Reservation caller",
        startingState: "The requested item is available.",
        action: "The caller asks to reserve the item.",
        result: "The item is reserved and its availability is reduced.",
        participants: [
          { blockId: "reservation-service", role: "coordinates the request" },
          { blockId: "reserve", role: "receives the operation" },
          { blockId: "inventory-ledger", role: "records the inventory change" }
        ],
        evidence: [
          {
            kind: "specification",
            label: "Available item specification",
            location: { path: "test/reservation_spec.cpp", line: 12, column: 1 }
          },
          {
            kind: "main",
            label: "Reservation implementation",
            location: { path: "src/reservation_service.cpp", line: 18, column: 1 }
          }
        ]
      }
    ]
  };
}
