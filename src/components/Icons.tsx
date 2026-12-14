import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

export function IconIncome(props: IconProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M14 6L6 14" />
      <path d="M13 14H6V7" />
    </svg>
  );
}

export function IconExpense(props: IconProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M6 14L14 6" />
      <path d="M7 6H14V13" />
    </svg>
  );
}

export function IconTransfer(props: IconProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M4 7H15M15 7L12 4M15 7L12 10" />
      <path d="M16 13H5M5 13L8 10M5 13L8 16" />
    </svg>
  );
}

export function IconSun(props: IconProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <circle cx="10" cy="10" r="3.5" />
      <path d="M10 2.5V4M10 16V17.5M2.5 10H4M16 10H17.5M4.7 4.7L5.8 5.8M14.2 14.2L15.3 15.3M15.3 4.7L14.2 5.8M5.8 14.2L4.7 15.3" />
    </svg>
  );
}

export function IconMoon(props: IconProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M15.5 12.2A6 6 0 0 1 7.8 4.5a6 6 0 1 0 7.7 7.7Z" />
    </svg>
  );
}

export function IconTrash(props: IconProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M4 6H16" />
      <path d="M8 6V4.5C8 4.2 8.2 4 8.5 4H11.5C11.8 4 12 4.2 12 4.5V6" />
      <path d="M6 6L6.8 15.5C6.9 16.3 7.5 16.8 8.3 16.8H11.7C12.5 16.8 13.1 16.3 13.2 15.5L14 6" />
    </svg>
  );
}

export function IconPlus(props: IconProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M10 4.5V15.5M4.5 10H15.5" />
    </svg>
  );
}
