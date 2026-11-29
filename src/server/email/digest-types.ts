export interface Insight {
  kind: "success" | "warning" | "info" | "danger";
  title: string;
  detail: string;
  metric?: string;
}