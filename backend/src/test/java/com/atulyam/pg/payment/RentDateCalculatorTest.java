package com.atulyam.pg.payment;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.time.YearMonth;

import static org.junit.jupiter.api.Assertions.assertEquals;

class RentDateCalculatorTest {

    @Test
    void joined23Dec_due23Jan_reminder22Jan() {
        LocalDate joined = LocalDate.of(2026, 12, 23);
        LocalDate due = RentDateCalculator.firstUpcomingDueDate(joined);
        assertEquals(LocalDate.of(2027, 1, 23), due);
        assertEquals(LocalDate.of(2027, 1, 22), RentDateCalculator.reminderDate(due));
    }

    @Test
    void joined31Jan_clampsTo28FebInNonLeapYear() {
        LocalDate joined = LocalDate.of(2027, 1, 31);
        LocalDate due = RentDateCalculator.firstUpcomingDueDate(joined);
        assertEquals(LocalDate.of(2027, 2, 28), due);
        assertEquals(LocalDate.of(2027, 2, 27), RentDateCalculator.reminderDate(due));
    }

    @Test
    void joined31Jan_clampsTo29FebInLeapYear() {
        LocalDate due = RentDateCalculator.dueDateForMonth(YearMonth.of(2028, 2), 31);
        assertEquals(LocalDate.of(2028, 2, 29), due);
    }
}
