
import { InventoryItem, BorrowRecord, SampleStatus } from '../types';

const KEYS = {
  INVENTORY: 'jhv_inventory',
  RECORDS: 'jhv_borrow_records'
};

export const storageService = {
  getInventory: (): InventoryItem[] => {
    const data = localStorage.getItem(KEYS.INVENTORY);
    return data ? JSON.parse(data) : [];
  },

  setInventory: (items: InventoryItem[]) => {
    localStorage.setItem(KEYS.INVENTORY, JSON.stringify(items));
  },

  getRecords: (): BorrowRecord[] => {
    const data = localStorage.getItem(KEYS.RECORDS);
    return data ? JSON.parse(data) : [];
  },

  setRecords: (records: BorrowRecord[]) => {
    localStorage.setItem(KEYS.RECORDS, JSON.stringify(records));
  },

  resetData: () => {
    localStorage.removeItem(KEYS.INVENTORY);
    localStorage.removeItem(KEYS.RECORDS);
  }
};
