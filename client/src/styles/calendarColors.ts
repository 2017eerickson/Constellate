const PARTNER_CALENDAR_COLORS = [
  '#7c4dff', // purple (You / soulmate)
  '#ff6b6b', // warm red
  '#4fc3f7', // blue
  '#81c784', // green
  '#ffb74d', // orange
  '#f06292', // pink
  '#ce93d8', // lavender
  '#4dd0e1', // teal
];

export function getPartnerColor(index: number): string {
  return PARTNER_CALENDAR_COLORS[index % PARTNER_CALENDAR_COLORS.length];
}
