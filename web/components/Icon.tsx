const PATHS = {
  tree: "M12 22V12M12 12c0-4 3-7 7-8 0 4-3 7-7 8zM12 15c0-3-2.5-5.5-6-6 0 3 2.5 5.5 6 6z",
  plus: "M12 5v14M5 12h14",
  warn: "M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01",
  check: "m5 12 5 5 9-10",
  x: "M6 6l12 12M18 6 6 18",
  info: "M12 8v5M12 16h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z",
  chevron: "m9 6 6 6-6 6",
  back: "m15 6-6 6 6 6",
  factory: "M3 21h18M5 21V10l5 3V10l5 3V6l4 2v13",
  flag: "M4 22V4M4 4h13l-2 4 2 4H4",
  download: "M12 4v11M7 10l5 5 5-5M4 20h16",
  sat: "m13 7 4-4 4 4-4 4zM3 17l4-4 4 4-4 4zM9 15l6-6",
  pin: "M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21zM12 7a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z",
  phone:
    "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z",
  cash: "M2 8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM6 10v4M18 10v4",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 18, stroke = 2.2, color = "currentColor" }: {
  name: IconName; size?: number; stroke?: number; color?: string;
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={stroke}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
