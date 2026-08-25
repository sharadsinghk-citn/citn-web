export const THEME = "#f97316";
export const THEME_DARK = "#ea580c";
export const INK = "#171717";
export const CREAM = "#fafafa";

export type PublicCourse = {
  CourseId: number;
  CourseName: string;
  CourseFees?: number | string;
  DiscountedFee?: number | string;
  CourseDuration?: string;
  CourseDescription?: string;
  CoursePoster?: string | null;
  CourseLevel?: string;
  CourseType?: string;
  CategoryName?: string;
  Tags?: { name: string; slug: string }[];
};

export function coursePosterUrl(poster?: string | null) {
  if (!poster) return "/logo2.png";
  const base = process.env.NEXT_PUBLIC_API_URL || "";
  return `${base}/images/courses/${poster}`;
}

export function formatFee(value?: number | string) {
  const amount = Number(value || 0);
  if (!amount) return "Enquire";
  return `₹${amount.toLocaleString("en-IN")}`;
}
