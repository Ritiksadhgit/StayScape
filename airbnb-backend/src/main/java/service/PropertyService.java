package service;

import java.util.List;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Value;
import org.json.JSONObject;
import org.springframework.stereotype.Service;

import com.razorpay.Utils;

import entity.Property;
import repository.PropertyRepository;

@Service
public class PropertyService {

    private final PropertyRepository propertyRepository;

    public PropertyService(PropertyRepository propertyRepository) {
        this.propertyRepository = propertyRepository;
    }

    // 1. Nayi property add karne ke liye
    public Property addProperty(Property property) {
        return propertyRepository.save(property);
    }

    // 2. Home page par saari properties dikhane ke liye
    public List<Property> getAllProperties() {
        return propertyRepository.findAll();
    }

    // 3. Navbar search bar ke liye (Location ke hisaab se)
    public List<Property> searchProperties(String location) {
        return propertyRepository.findByLocationContainingIgnoreCase(location);
    }

    // Naya Delete Method Admin Panel ke liye
    public void deleteProperty(Long id) {
        propertyRepository.deleteById(id);
    }

    // Property ko ID ke through dhoondhne ke liye
    public Optional<Property> getPropertyById(Long id) {
        return propertyRepository.findById(id);
    }
    
    @Value("${razorpay.key.secret}")
    private String razorpayKeySecret;
    
    public boolean verifyPayment(String orderId, String paymentId, String signature) throws Exception {

        JSONObject options = new JSONObject();

        options.put("razorpay_order_id", orderId);
        options.put("razorpay_payment_id", paymentId);
        options.put("razorpay_signature", signature);

        return Utils.verifyPaymentSignature(
                options,
                razorpayKeySecret
        );
    }
}