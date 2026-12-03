export const LEAVE_TYPES = [
  "Annual Leave",
  "Sick Leave",
  "Emergency Leave",
  "Unpaid Leave",
  "Maternity Leave",
  "Other",
];

export type InOutRec = {
  id: string;
  name?: string;
  empNo?: string;
  date?: string;
  timeIn?: string;
  timeOut?: string;
  remarks?: string;
};

export type LeaveRec = {
  id: string;
  name?: string;
  empNo?: string;
  department?: string;
  position?: string;
  leaveType?: string;
  fromDate?: string;
  toDate?: string;
  days?: number;
  reason?: string;
};
