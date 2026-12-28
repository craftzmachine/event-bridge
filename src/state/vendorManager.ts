// Vendor Manager checklists on this device (event-bridge.vendor-manager.v1), with JSON export and import like the
// other office apps. Standalone: nothing here reads or writes proposals.
import { isVmSheet } from "../lib/vendorManager";
import { useStoredList } from "./local";

export const VENDOR_MANAGER_KEY = "event-bridge.vendor-manager.v1";
export const VENDOR_MANAGER_FORMAT = "event-bridge.vendor-manager";

export const useVendorSheets = () => useStoredList(VENDOR_MANAGER_KEY, isVmSheet);
