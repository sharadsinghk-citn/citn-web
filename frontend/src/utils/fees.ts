export const calculatePeriodEarnings = (fees: any[], period: string): number => {
  const now = new Date();
  let filteredFees = fees;

  switch (period) {
    case "this_month":
      filteredFees = fees.filter((f: any) => {
        const date = new Date(f.ReceivedDate);
        return date.getMonth() === now.getMonth() && 
               date.getFullYear() === now.getFullYear();
      });
      break;
    case "last_month":
      const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      filteredFees = fees.filter((f: any) => {
        const date = new Date(f.ReceivedDate);
        return date >= lastMonth && date < thisMonth;
      });
      break;
    case "last_3_months":
      const threeMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 3, 1);
      filteredFees = fees.filter((f: any) => {
        const date = new Date(f.ReceivedDate);
        return date >= threeMonthsAgo;
      });
      break;
    case "this_year":
      filteredFees = fees.filter((f: any) => {
        const date = new Date(f.ReceivedDate);
        return date.getFullYear() === now.getFullYear();
      });
      break;
    case "last_year":
      filteredFees = fees.filter((f: any) => {
        const date = new Date(f.ReceivedDate);
        return date.getFullYear() === now.getFullYear() - 1;
      });
      break;
  }

  return filteredFees.reduce((sum: number, f: any) => 
    sum + (f.NetAmount || f.CourseFees - f.Discount), 0);
};

export const formatCurrency = (amount: number): string => {
  return `₹${amount.toLocaleString("en-IN")}`;
};

export const getMonthName = (monthNumber: string): string => {
  const months = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];
  return months[parseInt(monthNumber) - 1] || "";
};