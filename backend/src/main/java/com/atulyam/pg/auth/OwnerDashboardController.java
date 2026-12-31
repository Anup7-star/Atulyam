package com.atulyam.pg.auth;

import com.atulyam.pg.complaint.Complaint;
import com.atulyam.pg.complaint.ComplaintRepository;
import com.atulyam.pg.document.IdDocument;
import com.atulyam.pg.document.IdDocumentRepository;
import com.atulyam.pg.payment.Payment;
import com.atulyam.pg.payment.PaymentRepository;
import com.atulyam.pg.room.RoomType;
import com.atulyam.pg.room.RoomTypeRepository;
import com.atulyam.pg.visit.VisitRequestRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/owner")
@RequiredArgsConstructor
public class OwnerDashboardController {

    private final UserRepository userRepository;
    private final RoomTypeRepository roomTypeRepository;
    private final IdDocumentRepository idDocumentRepository;
    private final PaymentRepository paymentRepository;
    private final ComplaintRepository complaintRepository;
    private final VisitRequestRepository visitRequestRepository;

    @GetMapping("/overview")
    public Map<String, Object> overview() {
        List<RoomType> rooms = roomTypeRepository.findByActiveTrueOrderByMonthlyPriceAsc();
        int totalBeds = rooms.stream().mapToInt(RoomType::getTotalBeds).sum();
        int availableBeds = rooms.stream().mapToInt(RoomType::getAvailableBeds).sum();

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("pendingApprovals", userRepository.countByStatusAndRole(User.Status.PENDING, User.Role.CUSTOMER));
        result.put("approvedResidents", userRepository.countByStatusAndRole(User.Status.APPROVED, User.Role.CUSTOMER));
        result.put("totalBeds", totalBeds);
        result.put("availableBeds", availableBeds);
        result.put("pendingIdDocs", idDocumentRepository.countByVerificationStatus(IdDocument.VerificationStatus.PENDING));
        result.put("paidPayments", paymentRepository.countByStatus(Payment.Status.PAID));
        result.put("confirmingPayments", paymentRepository.countByStatus(Payment.Status.CONFIRMING));
        result.put("pendingPayments", paymentRepository.countByStatus(Payment.Status.PENDING));
        result.put("overduePayments", paymentRepository.countByStatus(Payment.Status.OVERDUE));
        result.put("openComplaints", complaintRepository.countByStatusIn(List.of(Complaint.Status.OPEN, Complaint.Status.IN_PROGRESS)));
        result.put("visitRequests", visitRequestRepository.count());
        return result;
    }
}
