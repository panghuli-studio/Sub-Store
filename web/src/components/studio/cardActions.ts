export interface CardAction {
  key: string;
  label: string;
  icon: string;
  run: () => unknown;
  primary?: boolean;
  disabled?: boolean;
  loading?: boolean;
  danger?: boolean;
}
