export interface TagSuggestion {
  name: string;
  color: string;
}

export const TAG_SUGGESTIONS: TagSuggestion[] = [
  { name: 'New customer', color: '#2563eb' },
  { name: 'New order', color: '#f59e0b' },
  { name: 'Pending payment', color: '#ea580c' },
  { name: 'Paid', color: '#9333ea' },
  { name: 'Order complete', color: '#84cc16' },
  { name: 'Important', color: '#ec4899' },
  { name: 'Follow up', color: '#14b8a6' },
  { name: 'Lead', color: '#c4b5fd' },
];
