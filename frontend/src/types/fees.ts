export interface FeePayment {
  StudentCourseFeesId: number;
  StudentId: number;
  StudentName: string;
  RegistrationNumber: string;
  CourseName: string;
  CourseFees: number;
  Discount: number;
  NetAmount: number;
  ModeofPayment: string;
  ChequeNo?: string;
  RecievedBy: string;
  ReceivedDate: string;
}

export interface FeeStats {
  totalEarnings: number;
  pendingAmount: number;
  paidAmount: number;
  totalStudents: number;
  currentMonth: number;
  lastMonth: number;
  last3Months: number;
  currentYear: number;
}

export interface FeeFilters {
  year: string;
  period: string;
  month: string;
}