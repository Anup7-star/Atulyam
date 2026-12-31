package com.atulyam.pg.payment;

import java.time.LocalDate;
import java.time.YearMonth;

/**
 * Pure date calculator implementing FR-15 & FR-16 month-end clamping rules.
 * Example: joined 23 Dec 2026 -> next due date 23 Jan 2027, reminder 22 Jan 2027.
 * Example: joined 31 Jan 2027 -> Feb due date 28 Feb 2027 (or 29 in leap years), reminder 27 Feb 2027.
 */
public final class RentDateCalculator {

    private RentDateCalculator() {}

    public static LocalDate dueDateForMonth(YearMonth month, int dueDay) {
        int clampedDay = Math.min(Math.max(dueDay, 1), month.lengthOfMonth());
        return month.atDay(clampedDay);
    }

    public static LocalDate firstUpcomingDueDate(LocalDate joiningDate) {
        YearMonth nextMonth = YearMonth.from(joiningDate).plusMonths(1);
        return dueDateForMonth(nextMonth, joiningDate.getDayOfMonth());
    }

    public static LocalDate reminderDate(LocalDate dueDate) {
        return dueDate.minusDays(1);
    }
}
